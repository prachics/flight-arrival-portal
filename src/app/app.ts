import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { AuthService } from './auth/auth.service';
import { FlightSubmission } from './flight/flight-submission';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly submission = inject(FlightSubmission);
  private readonly router = inject(Router);
  /** Empty in production, so the banner text is not even in the production bundle. */
  protected readonly demoBanner = environment.demoBanner;

  protected async signOut(): Promise<void> {
    if (this.submission.inFlight()) return; // the button is disabled too
    await this.auth.signOut();
    // replaceUrl: Back must not return to the protected page.
    await this.router.navigateByUrl('/sign-in', { replaceUrl: true });
  }
}
