import { Component, OnInit, OnDestroy, ElementRef, HostListener, ViewChild, effect } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';

// In the child, we need to import the service "ResourcesService" file to be able to use it.
import { ResourcesService } from '../shared/resources.service';
import { LoadResourcesService } from '../shared/load-resources.service';
import { ResourcesPanelService } from '../shared/resources-panel.service';
import { FilterPipe } from './filter.pipe';

/** One link in a resource category, as it comes from the NIST resources JSON. */
export interface ResourceOption {
  text: string;
  link: string;
  /** Which selections suggest this link, e.g. { storageSelection: ['GB', 'TB'] }. See FilterPipe. */
  highlight?: Record<string, string[]>;
}

/** One category in the NIST resources JSON (the RESOURCES array). */
export interface ResourceCategory {
  resource: string;
  /** Optional Material icon name. When absent, categoryIcon() picks one from the name. */
  icon?: string;
  options: ResourceOption[];
}

/** A suggested link together with the name of the category it belongs to. */
export interface SuggestedResource {
  category: string;
  option: ResourceOption;
}

/**
 * Icons for the "Browse all" categories, matched against the category name.
 * The NIST resources JSON has no icon field today; a category can set its own
 * with an "icon" key, which wins over this list. First match wins, so keep
 * the more specific patterns above the general ones.
 */
const CATEGORY_ICONS: { pattern: RegExp; icon: string }[] = [
  { pattern: /\bai\b|artificial intelligence|machine learning/i, icon: 'psychology' },
  { pattern: /storage|backup|archiv/i,                           icon: 'storage' },
  { pattern: /comput|hpc|cluster/i,                              icon: 'memory' },
  { pattern: /data science|analytic/i,                           icon: 'insights' },
  { pattern: /security|policy|privacy/i,                         icon: 'shield' },
  { pattern: /cloud/i,                                           icon: 'cloud' },
  { pattern: /software|tool|code/i,                              icon: 'code' },
  { pattern: /network/i,                                         icon: 'lan' },
];
const DEFAULT_CATEGORY_ICON = 'folder_open';

@Component({
  selector: 'app-resource-options',
  templateUrl: './resource-options.component.html',
  styleUrls: ['./resource-options.component.scss']
})
export class ResourceOptionsComponent implements OnInit, OnDestroy {

  /** Fires once on destroy; every long-lived subscription pipes takeUntil(this). */
  private destroy$ = new Subject<void>();

  // Guards so each stream is wired at most once.
  private storageSubscribed = false;
  private softwareSubscribed = false;

  /** Same matching rule the old grid used in its template (`| filter`). */
  private readonly filter = new FilterPipe();

  /** Close button in drawer mode; receives focus when the drawer opens. */
  // `read: ElementRef` is needed: mat-icon-button is a component, so without it
  // this would be the MatButton instance, which has no nativeElement.
  @ViewChild('closeBtn', { read: ElementRef }) closeBtn?: ElementRef<HTMLButtonElement>;

  // we inject shared service ResourcesService in the constructor.
  constructor(
    private sharedService: ResourcesService,
    private nistResources: LoadResourcesService,
    public panel: ResourcesPanelService
  ) {
    // Move focus into the drawer when it opens, so keyboard and screen-reader
    // users land inside it (cdkTrapFocus then keeps focus there). Closing
    // returns focus to the trigger — see ResourcesPanelService.closeDrawer().
    effect(() => {
      if (this.panel.isDrawerMode() && this.panel.drawerOpen()) {
        // Wait one tick: the close button is rendered by the same change.
        setTimeout(() => this.closeBtn?.nativeElement.focus());
      }
    });
  }

  storageSelection: string = "";
  softwareSelection: string = "";

  availableResources: any = {};

  /** Links suggested for the current selections, in category order. */
  suggestions: SuggestedResource[] = [];

  /** Same links as `suggestions`, for quick lookups in "Browse all". */
  private suggestedOptions = new Set<ResourceOption>();

  /** Names of the "Browse all" categories the user has opened. */
  private openCategories = new Set<string>();

  ngOnInit(): void {
    this.storageSubscribe();
    this.softwareSubscribe();
    this.availableResources = this.nistResources.getAllResources();
    this.refreshSuggestions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  //subscribe to a particular subject
  storageSubscribe() {
    if (this.storageSubscribed) return;
    this.storageSubscribed = true;

    this.sharedService.storageSubject$
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (message) => {
          this.storageSelection = message;
          this.refreshSuggestions();
        }
      });
  }

  //subscribe to a particular subject
  softwareSubscribe() {
    if (this.softwareSubscribed) return;
    this.softwareSubscribed = true;

    this.sharedService.softwareSubject$
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (message) => {
          this.softwareSelection = message;
          this.refreshSuggestions();
        }
      });
  }

  // ==========================================================================
  // Data helpers
  // ==========================================================================

  /**
   * The categories to show. getAllResources() returns the RESOURCES array
   * from the NIST resources JSON, or an empty fallback if it failed to load
   * (see NistResourcesService.getNistResources), so guard against anything
   * that isn't an array.
   */
  get categories(): ResourceCategory[] {
    return Array.isArray(this.availableResources) ? this.availableResources : [];
  }

  /**
   * Rebuilds the "Suggested for this plan" list from the current selections.
   * A link is suggested when FilterPipe matches its `highlight` against the
   * selections. The same link listed in two categories is suggested once.
   */
  refreshSuggestions(): void {
    const selections = {
      storageSelection: this.storageSelection,
      softwareSelection: this.softwareSelection
    };

    const next: SuggestedResource[] = [];
    const matched = new Set<ResourceOption>();
    const seenLinks = new Set<string>();

    for (const category of this.categories) {
      for (const option of this.optionsOf(category)) {
        if (!this.filter.transform(option.highlight, selections)) {
          continue;
        }
        matched.add(option);
        if (!seenLinks.has(option.link)) {
          seenLinks.add(option.link);
          next.push({ category: category.resource, option });
        }
      }
    }

    this.suggestions = next;
    this.suggestedOptions = matched;
    this.panel.suggestionCount.set(next.length);
  }

  /** A category's links; tolerates a category with no `options` in the JSON. */
  optionsOf(category: ResourceCategory): ResourceOption[] {
    return Array.isArray(category.options) ? category.options : [];
  }

  isSuggested(option: ResourceOption): boolean {
    return this.suggestedOptions.has(option);
  }

  /** Number of suggested links in a category; drives the dot in "Browse all". */
  suggestedCountIn(category: ResourceCategory): number {
    return this.optionsOf(category).filter(o => this.suggestedOptions.has(o)).length;
  }

  categoryIcon(category: ResourceCategory): string {
    if (category.icon) {
      return category.icon;
    }
    const match = CATEGORY_ICONS.find(entry => entry.pattern.test(category.resource ?? ''));
    return match ? match.icon : DEFAULT_CATEGORY_ICON;
  }

  // ==========================================================================
  // "Browse all" open/closed state
  // ==========================================================================

  isOpen(category: ResourceCategory): boolean {
    return this.openCategories.has(category.resource);
  }

  toggleCategory(category: ResourceCategory): void {
    if (this.openCategories.has(category.resource)) {
      this.openCategories.delete(category.resource);
    } else {
      this.openCategories.add(category.resource);
    }
  }

  // ==========================================================================
  // Drawer (narrow screens)
  // ==========================================================================

  /** Escape closes the drawer, as in the wireframe. */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.panel.isDrawerMode() && this.panel.drawerOpen()) {
      this.panel.closeDrawer();
    }
  }

  /** Label for the collapsed tab, e.g. "Expand NIST resources, 3 suggested". */
  get tabLabel(): string {
    const n = this.suggestions.length;
    return n ? `Expand NIST resources, ${n} suggested` : 'Expand NIST resources';
  }
}