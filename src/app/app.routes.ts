import { Routes } from '@angular/router';
import { authGuard, signedOutGuard } from './auth/auth.guards';
import { SIGN_IN_TITLE, SignIn } from './auth/sign-in/sign-in';
import { FLIGHT_TITLE, FlightPage } from './flight/flight-page';

export const routes: Routes = [
  { path: 'sign-in', title: SIGN_IN_TITLE, component: SignIn, canActivate: [signedOutGuard] },
  { path: 'flight', title: FLIGHT_TITLE, component: FlightPage, canActivate: [authGuard] },
  { path: '', pathMatch: 'full', redirectTo: 'flight' },
  { path: '**', redirectTo: 'flight' },
];
