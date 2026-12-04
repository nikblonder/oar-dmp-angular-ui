import { TestBed } from '@angular/core/testing';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { Subject } from 'rxjs';

import { ResourcesPanelService, RESOURCES_DRAWER_QUERY } from './resources-panel.service';

describe('ResourcesPanelService', () => {
  let service: ResourcesPanelService;
  let breakpoint$: Subject<BreakpointState>;
  let observeSpy: jest.Mock;

  const emit = (matches: boolean) => breakpoint$.next({ matches, breakpoints: {} });

  beforeEach(() => {
    breakpoint$ = new Subject<BreakpointState>();
    observeSpy = jest.fn().mockReturnValue(breakpoint$);

    TestBed.configureTestingModule({
      providers: [{ provide: BreakpointObserver, useValue: { observe: observeSpy } }],
    });
    service = TestBed.inject(ResourcesPanelService);
  });

  it('should be created with the panel expanded and the drawer closed', () => {
    expect(service).toBeTruthy();
    expect(service.collapsed()).toBe(false);
    expect(service.drawerOpen()).toBe(false);
    expect(service.isDrawerMode()).toBe(false);
    expect(service.suggestionCount()).toBe(0);
  });

  it('watches the 1280px drawer breakpoint', () => {
    expect(observeSpy).toHaveBeenCalledWith(RESOURCES_DRAWER_QUERY);
  });

  describe('drawer mode', () => {
    it('follows the breakpoint', () => {
      emit(true);
      expect(service.isDrawerMode()).toBe(true);
      emit(false);
      expect(service.isDrawerMode()).toBe(false);
    });

    it('closes an open drawer when the window widens past the breakpoint', () => {
      emit(true);
      service.openDrawer();
      emit(false);
      expect(service.drawerOpen()).toBe(false);
    });
  });

  describe('collapse / expand', () => {
    it('collapses and expands', () => {
      service.collapse();
      expect(service.collapsed()).toBe(true);
      service.expand();
      expect(service.collapsed()).toBe(false);
    });
  });

  describe('drawer open / close', () => {
    it('opens and closes', () => {
      service.openDrawer();
      expect(service.drawerOpen()).toBe(true);
      service.closeDrawer();
      expect(service.drawerOpen()).toBe(false);
    });

    it('returns focus to the trigger on close', () => {
      const trigger = document.createElement('button');
      document.body.appendChild(trigger);
      const focusSpy = jest.spyOn(trigger, 'focus');

      service.openDrawer(trigger);
      service.closeDrawer();

      expect(focusSpy).toHaveBeenCalled();
      trigger.remove();
    });

    it('does nothing when asked to close a drawer that is already closed', () => {
      const trigger = document.createElement('button');
      const focusSpy = jest.spyOn(trigger, 'focus');
      service.closeDrawer();
      expect(focusSpy).not.toHaveBeenCalled();
    });

    it('toggles', () => {
      service.toggleDrawer();
      expect(service.drawerOpen()).toBe(true);
      service.toggleDrawer();
      expect(service.drawerOpen()).toBe(false);
    });
  });
});
