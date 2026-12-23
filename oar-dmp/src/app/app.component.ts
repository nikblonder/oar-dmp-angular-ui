import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { Credentials, AuthenticationService, StaffDirectoryService } from 'oarng';
import { ResourcesPanelService } from './shared/resources-panel.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'dmp_ui2';
  readyDisplay: boolean = false;
  creds: Credentials | null = null;

  authMessage: string = "You are not authenticated.";

  // Passed to <app-header>. Without these, oarng's HeaderComponent falls
  // back to its own default title text ("MIDAS DATA PUBLISHING"), which is
  // wrong for this app.
  appVersion: string = "1.0";
  titleLn1: string = "MIDAS";
  titleLn2: string = "DATA MANAGEMENT";

  private destroy$ = new Subject<void>();

  constructor(
    public authService: AuthenticationService,
    private sdsvc: StaffDirectoryService,
    // Open/closed state of the NIST resources panel, shared with
    // ResourceOptionsComponent. Used by the editor grid when the panel is collapsed to a tab.
    public resourcesPanel: ResourcesPanelService
  ) { }

  ngOnInit(): void {
    this.authService.getCredentials()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (info: Credentials) => {
          if (info.token) {
            // Authenticated
            this.creds = info;
            this.authMessage = "Welcome, " + (this.creds.userAttributes.userName || this.creds.userId);
            this.sdsvc.setAuthToken(info.token);
          } else {
            this.authMessage = "You are not logged in.";
          }
          this.readyDisplay = true;
        },
        error: (err: any) => {
          this.readyDisplay = true;
          if (err.status && err.status >= 500) {
            console.error("Auth server failure: " + err.message);
            this.authMessage = "Unable to log in; authentication server error";
          } else if (err.status && err.status === 401) {
            console.error("Auth server reports: user is unauthorized: " + err.message);
            this.authMessage = "User Log-in failure";
          } else {
            console.error("Auth server communication failure: " + err.message);
            this.authMessage = "Unable to log in; authentication server communication error";
          }
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
