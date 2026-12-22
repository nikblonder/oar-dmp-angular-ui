import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';
import { ConfigurationService, PermissionManagerDialogComponent } from 'oarng';
import { SubmitDmpService } from '../shared/submit-dmp.service';
import { FormChangedService } from '../shared/form-changed.service';
import { DMPConfiguration } from '../shared/config.model';
import { ResourcesPanelService } from '../shared/resources-panel.service';

/** Height of the fixed oarng site header. Keep in step with --site-header-h in the SCSS. */
const SITE_HEADER_HEIGHT = 50;

/**
 * Page header of the plan editor (DMP-redesign-plan.md, task 2.2): plan title,
 * Resources, Export, Share, Save and the user guide. It replaces the control
 * bar that was in AppComponent.
 *
 * Not included yet: the New and View only chips, the save status and Review.
 */
@Component({
  selector: 'app-page-header',
  templateUrl: './page-header.component.html',
  styleUrls: ['./page-header.component.scss']
})
export class PageHeaderComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly userGuideUrl =
    'https://inet.nist.gov/mr/library/midas-user-guides/midas-tools/creating-data-management-plans-dmptool';

  title: string = '';
  disableSaveBtn: boolean = false;
  hasUnsavedChanges: boolean = false;
  currentDmpId: string | null = null;

  private destroy$ = new Subject<void>();
  private sizeObserver?: ResizeObserver;

  constructor(
    private form_buttons: SubmitDmpService,
    private formChangedService: FormChangedService,
    private dialog: MatDialog,
    private configService: ConfigurationService,
    // Open/closed state of the NIST resources panel, shared with
    // ResourceOptionsComponent. Used by the Resources button (below 1280px).
    public resourcesPanel: ResourcesPanelService,
    private host: ElementRef<HTMLElement>
  ) { }

  ngOnInit(): void {
    this.saveButtonSubscribe();

    this.formChangedService.currentDmpId$
      .pipe(takeUntil(this.destroy$))
      .subscribe(id => { this.currentDmpId = id; });

    this.formChangedService.title$
      .pipe(takeUntil(this.destroy$))
      .subscribe(title => { this.title = title; });
  }

  /**
   * The header's height changes with the window width and the title length, so
   * publish where sticky content below it has to stop (--dmp-sticky-top).
   */
  ngAfterViewInit(): void {
    this.sizeObserver = new ResizeObserver(() => {
      const top = SITE_HEADER_HEIGHT + this.host.nativeElement.offsetHeight + 12;
      document.documentElement.style.setProperty('--dmp-sticky-top', `${top}px`);
    });
    this.sizeObserver.observe(this.host.nativeElement);
  }

  ngOnDestroy(): void {
    this.sizeObserver?.disconnect();
    document.documentElement.style.removeProperty('--dmp-sticky-top');
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Export is disabled until the record has been saved at least
   * once (currentDmpId set) AND there are no unsaved edits since. This
   * replaces the old alert-after-click validation in dmp-form's
   * handleDownloadRequest with an upfront, visible disabled state.
   */
  get disableDownloadBtns(): boolean {
    return !this.currentDmpId || this.hasUnsavedChanges;
  }

  /** Accessible name for the Resources button, including the number of suggestions. */
  get resourcesButtonLabel(): string {
    const n = this.resourcesPanel.suggestionCount();
    return n ? `NIST resources, ${n} suggested` : 'NIST resources';
  }

  /**
   * Opens or closes the NIST resources drawer (below 1280px). The clicked
   * button is passed along so focus returns to it when the drawer closes.
   */
  toggleResources(event: Event): void {
    this.resourcesPanel.toggleDrawer(event.currentTarget as HTMLElement | null);
  }

  /**
   * Dispatches the selected action to the DMP form component. `format` is
   * only relevant for 'Download' — each format menu item passes its own format
   * directly, so there's no separate "select a format" step.
   */
  dmpButtonClick(action: string, format?: string): void {
    const payload = { action, format };
    this.form_buttons.setButtonMessage(payload);
    this.form_buttons.buttonSubject$.next(payload);
  }

  openShareDialog(): void {
    if (!this.currentDmpId) return;
    this.dialog.open(PermissionManagerDialogComponent, {
      data: {
        record: {
          id: this.currentDmpId,
          apiBase: this.configService.getConfig<DMPConfiguration>().PDRDMP
        },
        title: 'Share my record'
      },
      maxWidth: '95vw'
    });
  }

  // Subscribe to form-change state. Called once from ngOnInit; teardown via destroy$.
  saveButtonSubscribe(): void {
    this.formChangedService.disableSaveBtn$
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (message) => { this.disableSaveBtn = message; }
      });

    this.formChangedService.hasUnsavedChanges$
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (unsaved) => { this.hasUnsavedChanges = unsaved; }
      });
  }
}
