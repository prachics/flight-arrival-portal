import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  viewChild,
} from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { AuthService } from './auth/auth.service';
import { FlightSubmission } from './flight/flight-submission';
import { PageLoad } from './page-load';
import { UnsavedEntries } from './unsaved-entries';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly submission = inject(FlightSubmission);
  protected readonly pageLoad = inject(PageLoad);
  private readonly router = inject(Router);
  private readonly entries = inject(UnsavedEntries);
  /**
   * Zoneless change detection would first run a frame after a page is inserted. Until then its
   * inputs are on screen but not yet linked to the form, so early typing or autofill is lost.
   */
  protected readonly cdr = inject(ChangeDetectorRef);
  /** Empty in production, so the banner text is not even in the production bundle. */
  protected readonly demoBanner = environment.demoBanner;
  private readonly loadError = viewChild<ElementRef<HTMLElement>>('loadError');
  private readonly signOutDialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('signOutDialog');

  constructor() {
    // Like every other outcome screen, its heading takes focus, so it is read out at once.
    afterRenderEffect(() => this.loadError()?.nativeElement.focus());
    // Signed out some other way (another tab, an expired session): the question no longer applies.
    afterRenderEffect(() => {
      const dialog = this.signOutDialog().nativeElement;
      if (!this.auth.uid() && dialog.open) dialog.close();
    });
  }

  protected async signOut(): Promise<void> {
    if (this.submission.inFlight()) return; // the button is disabled too
    if (this.entries.present()) {
      this.signOutDialog().nativeElement.showModal(); // modal: the page behind is inert, Escape closes
      return;
    }
    await this.leave();
  }

  protected async confirmSignOut(): Promise<void> {
    this.signOutDialog().nativeElement.close();
    await this.leave();
  }

  private async leave(): Promise<void> {
    await this.auth.signOut();
    // replaceUrl: Back must not return to the protected page.
    await this.router.navigateByUrl('/sign-in', { replaceUrl: true });
  }
}
