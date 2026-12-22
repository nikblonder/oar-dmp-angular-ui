import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';

import { ResourceOptionsComponent, ResourceCategory } from './resource-options.component';
import { FilterPipe } from './filter.pipe';
import { ResourcesService } from '../shared/resources.service';
import { LoadResourcesService } from '../shared/load-resources.service';
import { ResourcesPanelService } from '../shared/resources-panel.service';

describe('ResourceOptionsComponent', () => {
  let component: ResourceOptionsComponent;
  let fixture: ComponentFixture<ResourceOptionsComponent>;
  let panel: ResourcesPanelService;

  let resourcesServiceMock: {
    storageSubject$: Subject<string>;
    softwareSubject$: Subject<string>;
  };

  let loadResourcesServiceMock: {
    getAllResources: jest.Mock;
  };

  const sampleResources = [
    { resource: 'Storage', options: [{ text: 'Box', link: 'http://x/box', highlight: { storageSelection: ['GB'] } }] },
    { resource: 'Software', options: [{ text: 'Tool', link: 'http://x/tool', highlight: { softwareSelection: ['internal'] } }] },
  ];

  beforeEach(async () => {
    resourcesServiceMock = {
      storageSubject$: new Subject<string>(),
      softwareSubject$: new Subject<string>(),
    };

    loadResourcesServiceMock = {
      getAllResources: jest.fn().mockReturnValue(sampleResources),
    };

    await TestBed.configureTestingModule({
      // The real button module, so the close button is a MatButton as in the app.
      imports: [MatButtonModule],
      declarations: [ResourceOptionsComponent, FilterPipe],
      providers: [
        { provide: ResourcesService, useValue: resourcesServiceMock },
        { provide: LoadResourcesService, useValue: loadResourcesServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    panel = TestBed.inject(ResourcesPanelService);
    // Start every test on a wide screen with the panel expanded.
    panel.isDrawerMode.set(false);
    panel.collapsed.set(false);
    panel.drawerOpen.set(false);

    fixture = TestBed.createComponent(ResourceOptionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges(); // triggers ngOnInit
  });

  /** Query helper for the rendered template. */
  const q = (selector: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(selector);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // Initial state
  // -------------------------------------------------------------------------
  describe('initial state', () => {
    it('starts with empty storage and software selections', () => {
      // Selections are set on ngOnInit but no subject has emitted yet.
      expect(component.storageSelection).toBe('');
      expect(component.softwareSelection).toBe('');
    });

    it('loads available resources from LoadResourcesService on init', () => {
      expect(loadResourcesServiceMock.getAllResources).toHaveBeenCalled();
      expect(component.availableResources).toEqual(sampleResources);
    });

    it('starts with no suggestions and shows the empty-state text', () => {
      expect(component.suggestions).toEqual([]);
      expect(panel.suggestionCount()).toBe(0);
      expect(q('.res-empty')?.textContent).toContain('matching services show up here');
    });

    it('keeps id="resource_options" on the panel (PageResizeService measures it)', () => {
      expect(q('#resource_options')).not.toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // storageSubject$ subscription
  // -------------------------------------------------------------------------
  describe('storage subscription', () => {
    it('updates storageSelection when storageSubject$ emits', () => {
      resourcesServiceMock.storageSubject$.next('TB');
      expect(component.storageSelection).toBe('TB');
    });

    it('reflects the most recent storage emission', () => {
      resourcesServiceMock.storageSubject$.next('GB');
      resourcesServiceMock.storageSubject$.next('TB');
      expect(component.storageSelection).toBe('TB');
    });
  });

  // -------------------------------------------------------------------------
  // softwareSubject$ subscription
  // -------------------------------------------------------------------------
  describe('software subscription', () => {
    it('updates softwareSelection when softwareSubject$ emits', () => {
      resourcesServiceMock.softwareSubject$.next('internal');
      expect(component.softwareSelection).toBe('internal');
    });

    it('reflects the most recent software emission', () => {
      resourcesServiceMock.softwareSubject$.next('internal');
      resourcesServiceMock.softwareSubject$.next('external');
      expect(component.softwareSelection).toBe('external');
    });
  });

  // -------------------------------------------------------------------------
  // Suggested for this plan
  // -------------------------------------------------------------------------
  describe('suggestions', () => {
    it('suggests a storage link when the storage selection matches its highlight', () => {
      resourcesServiceMock.storageSubject$.next('GB');
      expect(component.suggestions.map(s => s.option.text)).toEqual(['Box']);
      expect(component.suggestions[0].category).toBe('Storage');
    });

    it('suggests a software link when the software selection matches its highlight', () => {
      resourcesServiceMock.softwareSubject$.next('internal');
      expect(component.suggestions.map(s => s.option.text)).toEqual(['Tool']);
    });

    it('combines storage and software suggestions in category order', () => {
      resourcesServiceMock.softwareSubject$.next('internal');
      resourcesServiceMock.storageSubject$.next('GB');
      expect(component.suggestions.map(s => s.option.text)).toEqual(['Box', 'Tool']);
    });

    it('drops a suggestion when the selection no longer matches', () => {
      resourcesServiceMock.storageSubject$.next('GB');
      resourcesServiceMock.storageSubject$.next('');
      expect(component.suggestions).toEqual([]);
    });

    it('publishes the number of suggestions to ResourcesPanelService', () => {
      resourcesServiceMock.storageSubject$.next('GB');
      resourcesServiceMock.softwareSubject$.next('internal');
      expect(panel.suggestionCount()).toBe(2);
    });

    it('renders suggested links as cards that open in a new tab', () => {
      resourcesServiceMock.storageSubject$.next('GB');
      fixture.detectChanges();
      const card = q('.res-sugg__card') as HTMLAnchorElement;
      expect(card.getAttribute('href')).toBe('http://x/box');
      expect(card.getAttribute('target')).toBe('_blank');
      expect(card.getAttribute('rel')).toContain('noopener');
      expect(q('.res-empty')).toBeNull();
    });

    it('lists the same link only once when two categories contain it', () => {
      const shared = { text: 'Shared', link: 'http://x/shared', highlight: { storageSelection: ['GB'] } };
      component.availableResources = [
        { resource: 'A', options: [shared] },
        { resource: 'B', options: [{ ...shared }] },
      ];
      resourcesServiceMock.storageSubject$.next('GB');
      expect(component.suggestions.length).toBe(1);
      expect(component.suggestions[0].category).toBe('A');
    });

    it('marks suggested links in "Browse all" and counts them per category', () => {
      resourcesServiceMock.storageSubject$.next('GB');
      const [storage, software] = component.categories;
      expect(component.isSuggested(storage.options[0])).toBe(true);
      expect(component.isSuggested(software.options[0])).toBe(false);
      expect(component.suggestedCountIn(storage)).toBe(1);
      expect(component.suggestedCountIn(software)).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  // Data helpers
  // -------------------------------------------------------------------------
  describe('data helpers', () => {
    it('treats resources that are not an array as no categories', () => {
      component.availableResources = { RESOURCES: [] };
      expect(component.categories).toEqual([]);
      expect(() => component.refreshSuggestions()).not.toThrow();
    });

    it('tolerates a category without options', () => {
      const bare = { resource: 'Empty' } as unknown as ResourceCategory;
      expect(component.optionsOf(bare)).toEqual([]);
      expect(component.suggestedCountIn(bare)).toBe(0);
    });

    it.each([
      ['AI Resources', 'psychology'],
      ['Central Storage', 'storage'],
      ['Research Compute', 'memory'],
      ['Data Science', 'insights'],
      ['Security and Policy', 'shield'],
      ['Cloud Resources', 'cloud'],
      ['Software Tools', 'code'],
      ['Network Support', 'lan'],
      ['Something Else', 'folder_open'],
    ])('picks an icon for "%s"', (name, icon) => {
      expect(component.categoryIcon({ resource: name, options: [] })).toBe(icon);
    });

    it('uses the icon from the JSON when a category sets one', () => {
      expect(component.categoryIcon({ resource: 'Storage', icon: 'cloud_upload', options: [] })).toBe('cloud_upload');
    });
  });

  // -------------------------------------------------------------------------
  // Browse all: open/closed categories
  // -------------------------------------------------------------------------
  describe('browse all', () => {
    it('starts with every category closed', () => {
      component.categories.forEach(c => expect(component.isOpen(c)).toBe(false));
      const heads = fixture.nativeElement.querySelectorAll('.res-cat__head');
      expect(heads.length).toBe(2);
      heads.forEach((h: HTMLElement) => expect(h.getAttribute('aria-expanded')).toBe('false'));
    });

    it('opens and closes a category from its header button', () => {
      const head = q('.res-cat__head') as HTMLButtonElement;
      head.click();
      fixture.detectChanges();
      expect(head.getAttribute('aria-expanded')).toBe('true');
      expect((q('#res-cat-0') as HTMLElement).hidden).toBe(false);

      head.click();
      fixture.detectChanges();
      expect(head.getAttribute('aria-expanded')).toBe('false');
      expect((q('#res-cat-0') as HTMLElement).hidden).toBe(true);
    });

    it('shows the number of links per category', () => {
      expect(q('.res-cat__count')?.textContent).toContain('1');
    });
  });

  // -------------------------------------------------------------------------
  // Collapse to a tab (wide screens)
  // -------------------------------------------------------------------------
  describe('collapsed tab', () => {
    it('hides the panel and shows the tab when collapsed', () => {
      (q('.res-head__btn') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(panel.collapsed()).toBe(true);
      expect((q('#resource_options') as HTMLElement).hidden).toBe(true);
      expect(q('.res-tab')).not.toBeNull();
    });

    it('shows the number of suggestions on the tab and in its label', () => {
      resourcesServiceMock.storageSubject$.next('GB');
      panel.collapse();
      fixture.detectChanges();
      expect(q('.res-tab__count')?.textContent).toContain('1');
      expect(q('.res-tab')?.getAttribute('aria-label')).toBe('Expand NIST resources, 1 suggested');
    });

    it('expands again from the tab', () => {
      panel.collapse();
      fixture.detectChanges();
      (q('.res-tab') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(panel.collapsed()).toBe(false);
      expect(q('.res-tab')).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // Drawer (below 1280px)
  // -------------------------------------------------------------------------
  describe('drawer mode', () => {
    beforeEach(() => {
      panel.isDrawerMode.set(true);
      fixture.detectChanges();
    });

    it('presents the panel as a dialog and never as a collapsed tab', () => {
      panel.collapsed.set(true); // left over from a wide window
      fixture.detectChanges();
      const aside = q('#resource_options') as HTMLElement;
      expect(aside.getAttribute('role')).toBe('dialog');
      expect(aside.hidden).toBe(false);
      expect(q('.res-tab')).toBeNull();
    });

    it('shows the scrim only while the drawer is open', () => {
      expect(q('.res-scrim')).toBeNull();
      panel.openDrawer();
      fixture.detectChanges();
      expect(q('.res-scrim')).not.toBeNull();
      expect(q('#resource_options')?.getAttribute('aria-modal')).toBe('true');
    });

    it('closes from the close button, the scrim and Escape', () => {
      panel.openDrawer();
      fixture.detectChanges();
      (q('.res-head__btn') as HTMLButtonElement).click();
      expect(panel.drawerOpen()).toBe(false);

      panel.openDrawer();
      fixture.detectChanges();
      (q('.res-scrim') as HTMLElement).click();
      expect(panel.drawerOpen()).toBe(false);

      panel.openDrawer();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(panel.drawerOpen()).toBe(false);
    });

    it('moves focus to the close button when the drawer opens', () => {
      jest.useFakeTimers();
      panel.isDrawerMode.set(true);
      panel.openDrawer();
      fixture.detectChanges();
      TestBed.flushEffects();
      const focusSpy = jest.spyOn(q('[aria-label="Close NIST resources"]')!, 'focus');

      jest.runAllTimers();

      expect(focusSpy).toHaveBeenCalled();
      jest.useRealTimers();
    });

    it('ignores Escape when the drawer is closed', () => {
      const spy = jest.spyOn(panel, 'closeDrawer');
      component.onEscape();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Wire-once guards
  // -------------------------------------------------------------------------
  describe('subscription guards', () => {
    it('wires the storage stream at most once', () => {
      const spy = jest.spyOn(resourcesServiceMock.storageSubject$, 'subscribe');
      // ngOnInit already subscribed; a second call must be a no-op.
      component.storageSubscribe();
      expect(spy).not.toHaveBeenCalled();
    });

    it('wires the software stream at most once', () => {
      const spy = jest.spyOn(resourcesServiceMock.softwareSubject$, 'subscribe');
      component.softwareSubscribe();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Teardown
  // -------------------------------------------------------------------------
  describe('ngOnDestroy', () => {
    it('completes the destroy$ subject', () => {
      const destroy$ = (component as any).destroy$;
      const nextSpy = jest.spyOn(destroy$, 'next');
      const completeSpy = jest.spyOn(destroy$, 'complete');
      component.ngOnDestroy();
      expect(nextSpy).toHaveBeenCalled();
      expect(completeSpy).toHaveBeenCalled();
    });

    it('stops reacting to emissions after destroy', () => {
      component.ngOnDestroy();
      resourcesServiceMock.storageSubject$.next('TB');
      resourcesServiceMock.softwareSubject$.next('internal');
      expect(component.storageSelection).toBe('');
      expect(component.softwareSelection).toBe('');
    });
  });
});