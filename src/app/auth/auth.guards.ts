import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

// UX controls only: they decide which screen to show. They do not protect the assessment API.

/** Protected pages: signed-out visitors go to sign-in, decided only after the auth state is known. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.uid() ? true : router.parseUrl('/sign-in');
};

/** Sign-in page: a guest who is already signed in goes straight to the form. */
export const signedOutGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.uid() ? router.parseUrl('/flight') : true;
};
