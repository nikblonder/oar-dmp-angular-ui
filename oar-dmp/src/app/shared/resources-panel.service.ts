import { Injectable, signal } from '@angular/core';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';

/**
 * Below this width the NIST resources panel is a drawer from the right
 * instead of a column beside the form (DMP-redesign-plan.md, Phase 5).
 * Matches the wireframe's 1280px breakpoint and $min-browser-width in
 * styles.scss, where the dmp-col-* columns stop stacking.
 */
export const RESOURCES_DRAWER_QUERY = '(max-width: 1279.98px)';

/**
 * Shared open/closed state of the NIST resources panel.
 *
 * The panel (ResourceOptionsComponent) and the button that opens it (today
 * in AppComponent's control bar, later in the page header from Phase 2) are
 * unrelated components, so the state lives here instead of in either one.
 *
 *  - Wide screens:   the panel sits beside the form and can be collapsed to a
 *                    narrow tab (`collapsed`).
 *  - Narrow screens: the panel is a drawer (`isDrawerMode`) that the Resources
 *                    button opens (`drawerOpen`).
 *
 * `suggestionCount` is published by ResourceOptionsComponent so the collapsed
 * tab and the Resources button can show how many services are suggested.
 */
@Injectable({
  providedIn: 'root'
})
export class ResourcesPanelService {
  /** Wide screens only: panel folded to a tab. */
  readonly collapsed = signal(false);

  /** Narrow screens only: drawer is open. */
  readonly drawerOpen = signal(false);

  /** True below 1280px, where the panel is a drawer. */
  readonly isDrawerMode = signal(false);

  /** Number of resources suggested for the current plan selections. */
  readonly suggestionCount = signal(0);

  /** Element that opened the drawer, so focus can go back to it on close. */
  private returnFocusTo: HTMLElement | null = null;

  constructor(breakpoints: BreakpointObserver) {
    // Root service: lives as long as the app, so no teardown is needed.
    breakpoints.observe(RESOURCES_DRAWER_QUERY).subscribe((state: BreakpointState) => {
      this.isDrawerMode.set(state.matches);
      if (!state.matches) {
        // Leaving drawer mode (window widened): a drawer left open would
        // otherwise reappear the next time the window narrows.
        this.drawerOpen.set(false);
      }
    });
  }

  // --- Wide screens ---------------------------------------------------------

  collapse(): void {
    this.collapsed.set(true);
  }

  expand(): void {
    this.collapsed.set(false);
  }

  // --- Narrow screens -------------------------------------------------------

  /**
   * @param trigger the button that opened the drawer; it gets focus back
   *                when the drawer closes.
   */
  openDrawer(trigger?: HTMLElement | null): void {
    this.returnFocusTo = trigger ?? null;
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    if (!this.drawerOpen()) {
      return;
    }
    this.drawerOpen.set(false);
    const target = this.returnFocusTo;
    this.returnFocusTo = null;
    target?.focus();
  }

  toggleDrawer(trigger?: HTMLElement | null): void {
    if (this.drawerOpen()) {
      this.closeDrawer();
    } else {
      this.openDrawer(trigger);
    }
  }
}
