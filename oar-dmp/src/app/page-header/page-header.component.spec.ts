import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Subject, BehaviorSubject } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ConfigurationService } from 'oarng';

import { PageHeaderComponent } from './page-header.component';
import { SubmitDmpService, DmpButtonAction } from '../shared/submit-dmp.service';
import { FormChangedService } from '../shared/form-changed.service';
import { ResourcesPanelService } from '../shared/resources-panel.service';

describe('PageHeaderComponent', () => {
  let fixture: ComponentFixture<PageHeaderComponent>;
  let component: PageHeaderComponent;
  let panel: ResourcesPanelService;

  let submitDmpServiceMock: {
    setButtonMessage: jest.Mock;
    buttonSubject$: { next: jest.Mock };
  };
  let formChanged: {
    disableSaveBtn$: Subject<boolean>;
    hasUnsavedChanges$: Subject<boolean>;
    currentDmpId$: BehaviorSubject<string | null>;
    title$: BehaviorSubject<string>;
  };
  let dialogMock: { open: jest.Mock };

  const query = <T extends HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector);

  beforeEach(async () => {
    submitDmpServiceMock = { setButtonMessage: jest.fn(), buttonSubject$: { next: jest.fn() } };
    formChanged = {
      disableSaveBtn$: new Subject<boolean>(),
      hasUnsavedChanges$: new Subject<boolean>(),
      currentDmpId$: new BehaviorSubject<string | null>(null),
      title$: new BehaviorSubject<string>('')
    };
    dialogMock = { open: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [MatMenuModule, MatIconModule, MatTooltipModule, NoopAnimationsModule],
      declarations: [PageHeaderComponent],
      providers: [
        { provide: SubmitDmpService, useValue: submitDmpServiceMock },
        { provide: FormChangedService, useValue: formChanged },
        { provide: MatDialog, useValue: dialogMock },
        {
          provide: ConfigurationService,
          useValue: { getConfig: jest.fn().mockReturnValue({ PDRDMP: 'http://localhost:9091/midas/dmp/mdm1' }) }
        }
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    }).compileComponents();

    panel = TestBed.inject(ResourcesPanelService);
    panel.drawerOpen.set(false);
    panel.suggestionCount.set(0);

    fixture = TestBed.createComponent(PageHeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('title', () => {
    it('shows "Untitled plan" while there is no title', () => {
      expect(query('h1').textContent!.trim()).toBe('Untitled plan');
    });

    it('follows the plan title', () => {
      formChanged.title$.next('Example research project');
      fixture.detectChanges();
      expect(query('h1').textContent!.trim()).toBe('Example research project');
    });
  });

  describe('Save', () => {
    it('dispatches a bare Save action', () => {
      query<HTMLButtonElement>('#btnSave').click();

      const expected: DmpButtonAction = { action: 'Save', format: undefined };
      expect(submitDmpServiceMock.setButtonMessage).toHaveBeenCalledWith(expected);
      expect(submitDmpServiceMock.buttonSubject$.next).toHaveBeenCalledWith(expected);
    });

    it('follows the disabled state of the form', () => {
      formChanged.disableSaveBtn$.next(true);
      fixture.detectChanges();
      expect(query<HTMLButtonElement>('#btnSave').disabled).toBe(true);

      formChanged.disableSaveBtn$.next(false);
      fixture.detectChanges();
      expect(query<HTMLButtonElement>('#btnSave').disabled).toBe(false);
    });
  });

  describe('Export', () => {
    it('is disabled until the record is saved, and again after an edit', () => {
      const button = query<HTMLButtonElement>('#btnExport');
      expect(button.disabled).toBe(true);

      formChanged.currentDmpId$.next('dmp-abc');
      fixture.detectChanges();
      expect(button.disabled).toBe(false);

      formChanged.hasUnsavedChanges$.next(true);
      fixture.detectChanges();
      expect(button.disabled).toBe(true);
    });

    it.each([
      ['#btnDownloadPdf', 'PDF'],
      ['#btnDownloadMarkdown', 'Markdown'],
      ['#btnDownloadJson', 'JSON']
    ])('menu item %s downloads %s', (selector, format) => {
      formChanged.currentDmpId$.next('dmp-abc');
      fixture.detectChanges();
      query<HTMLButtonElement>('#btnExport').click();
      fixture.detectChanges();

      document.querySelector<HTMLButtonElement>(selector)!.click();

      expect(submitDmpServiceMock.buttonSubject$.next).toHaveBeenCalledWith({ action: 'Download', format });
    });
  });

  describe('Share', () => {
    it('is only shown for a saved record', () => {
      expect(query('#btnShare')).toBeNull();

      formChanged.currentDmpId$.next('dmp-abc');
      fixture.detectChanges();
      expect(query('#btnShare')).not.toBeNull();
    });

    it('opens the dialog with the record data', () => {
      formChanged.currentDmpId$.next('dmp-abc');
      component.openShareDialog();

      expect(dialogMock.open).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          data: expect.objectContaining({
            record: { id: 'dmp-abc', apiBase: 'http://localhost:9091/midas/dmp/mdm1' },
            title: 'Share my record'
          }),
          maxWidth: '95vw'
        })
      );
    });

    it('does not open the dialog without a record', () => {
      component.openShareDialog();
      expect(dialogMock.open).not.toHaveBeenCalled();
    });
  });

  describe('Resources button', () => {
    it('opens and closes the drawer and keeps aria-expanded in step', () => {
      const button = query<HTMLButtonElement>('#btnResources');

      button.click();
      fixture.detectChanges();
      expect(panel.drawerOpen()).toBe(true);
      expect(button.getAttribute('aria-expanded')).toBe('true');

      button.click();
      fixture.detectChanges();
      expect(panel.drawerOpen()).toBe(false);
      expect(button.getAttribute('aria-expanded')).toBe('false');
    });

    it('includes the number of suggestions in its accessible name', () => {
      expect(component.resourcesButtonLabel).toBe('NIST resources');

      panel.suggestionCount.set(3);
      expect(component.resourcesButtonLabel).toBe('NIST resources, 3 suggested');
    });
  });

  it('links to the user guide in a new tab', () => {
    const link = query<HTMLAnchorElement>('.ph__help');
    expect(link.href).toBe(component.userGuideUrl);
    expect(link.target).toBe('_blank');
  });

  it('stops reacting to the form after destroy', () => {
    component.ngOnDestroy();
    formChanged.currentDmpId$.next('late');
    formChanged.title$.next('late');

    expect(component.currentDmpId).toBeNull();
    expect(component.title).toBe('');
  });
});
