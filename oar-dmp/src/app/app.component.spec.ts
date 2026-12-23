import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';

import { AppComponent } from './app.component';
import { AuthenticationService, StaffDirectoryService } from 'oarng';
import { ResourcesPanelService } from './shared/resources-panel.service';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let component: AppComponent;

  let authServiceMock: {
    getCredentials: jest.Mock;
  };

  let staffDirectoryServiceMock: {
    setAuthToken: jest.Mock;
  };

  beforeEach(async () => {
    authServiceMock = {
      getCredentials: jest.fn()
    };

    staffDirectoryServiceMock = {
      setAuthToken: jest.fn()
    };

    authServiceMock.getCredentials.mockReturnValue(
      of({
        token: 'abc123',
        userId: 'user1',
        userAttributes: { userName: 'Niksa' }
      })
    );

    await TestBed.configureTestingModule({
      declarations: [AppComponent],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: StaffDirectoryService, useValue: staffDirectoryServiceMock }
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have title dmp_ui2', () => {
    expect(component.title).toBe('dmp_ui2');
  });

  // -------------------------------------------------------------------------
  // Header title fields — passed to <app-header> via titleLn1/titleLn2.
  // Without these, oarng's HeaderComponent falls back to its own default
  // ("MIDAS DATA PUBLISHING"), which is wrong for this app.
  // -------------------------------------------------------------------------
  describe('header title fields', () => {
    it('sets appVersion to "1.0"', () => {
      expect(component.appVersion).toBe('1.0');
    });

    it('sets titleLn1 to "MIDAS"', () => {
      expect(component.titleLn1).toBe('MIDAS');
    });

    it('sets titleLn2 to "DATA MANAGEMENT"', () => {
      expect(component.titleLn2).toBe('DATA MANAGEMENT');
    });
  });

  it('should set authenticated user message on init', () => {
    fixture.detectChanges();

    expect(component.readyDisplay).toBe(true);
    expect(component.authMessage).toBe('Welcome, Niksa');
    expect(staffDirectoryServiceMock.setAuthToken).toHaveBeenCalledWith('abc123');
  });

  it('should fall back to userId when userName is missing', () => {
    authServiceMock.getCredentials.mockReturnValue(
      of({
        token: 'abc123',
        userId: 'user1',
        userAttributes: {}
      })
    );

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.authMessage).toBe('Welcome, user1');
  });

  it('should set not logged in message when token is missing', () => {
    authServiceMock.getCredentials.mockReturnValue(
      of({
        token: null,
        userId: 'user1',
        userAttributes: { userName: 'Niksa' }
      })
    );

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.authMessage).toBe('You are not logged in.');
    expect(component.readyDisplay).toBe(true);
  });

  it('should handle 401 auth error', () => {
    authServiceMock.getCredentials.mockReturnValue(
      throwError(() => ({ status: 401, message: 'Unauthorized' }))
    );

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.authMessage).toBe('User Log-in failure');
    expect(component.readyDisplay).toBe(true);
  });

  it('should handle 500 auth error', () => {
    authServiceMock.getCredentials.mockReturnValue(
      throwError(() => ({ status: 500, message: 'Server error' }))
    );

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.authMessage).toBe('Unable to log in; authentication server error');
    expect(component.readyDisplay).toBe(true);
  });

  it('should handle generic auth communication error', () => {
    authServiceMock.getCredentials.mockReturnValue(
      throwError(() => ({ status: 400, message: 'Bad request' }))
    );

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.authMessage).toBe('Unable to log in; authentication server communication error');
    expect(component.readyDisplay).toBe(true);
  });

  // -------------------------------------------------------------------------
  // NIST resources column (DMP-redesign-plan.md, Phase 5). The buttons of the
  // page header are tested in page-header.component.spec.ts.
  // -------------------------------------------------------------------------
  describe('resources column', () => {
    let panel: ResourcesPanelService;

    beforeEach(() => {
      panel = TestBed.inject(ResourcesPanelService);
    });

    it('marks the grid as collapsed only on wide screens', () => {
      fixture.detectChanges();
      const grid: HTMLElement = fixture.nativeElement.querySelector('.editor-grid');

      panel.isDrawerMode.set(false);
      panel.collapse();
      fixture.detectChanges();
      expect(grid.classList).toContain('res-collapsed');

      panel.isDrawerMode.set(true);
      fixture.detectChanges();
      expect(grid.classList).not.toContain('res-collapsed');

      panel.expand();
    });
  });
});
