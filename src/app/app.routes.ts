import { Routes } from '@angular/router';
import { authGuard, signedOutGuard } from './auth/auth.guards';
import { SIGN_IN_TITLE, SignIn } from './auth/sign-in/sign-in';
import { loadFlightPage } from './page-load';
import { FLIGHT_TITLE } from './page-title';

export const routes: Routes = [
  { path: 'sign-in', title: SIGN_IN_TITLE, component: SignIn, canActivate: [signedOutGuard] },
  // Lazy: the form's code is downloaded only for signed-in guests (sign-in starts it early).
  { path: 'flight', title: FLIGHT_TITLE, loadComponent: loadFlightPage, canActivate: [authGuard] },
  { path: '', pathMatch: 'full', redirectTo: 'flight' },
  { path: '**', redirectTo: 'flight' },
];
