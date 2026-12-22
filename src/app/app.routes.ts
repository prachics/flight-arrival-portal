import { Routes } from '@angular/router';
import { authGuard, signedOutGuard } from './auth/auth.guards';
import { SIGN_IN_TITLE, SignIn } from './auth/sign-in/sign-in';
import { FlightPage } from './flight/flight-page';

export const routes: Routes = [
  { path: 'sign-in', title: SIGN_IN_TITLE, component: SignIn, canActivate: [signedOutGuard] },
  {
    path: 'flight',
    title: 'Your arrival flight – Flight Arrival Details',
    component: FlightPage,
    canActivate: [authGuard],
  },
  { path: '', pathMatch: 'full', redirectTo: 'flight' },
  { path: '**', redirectTo: 'flight' },
];
