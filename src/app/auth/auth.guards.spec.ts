import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  GuardResult,
  MaybeAsync,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { FakeAuthBackend } from '../../testing/fake-auth-backend';
import { AUTH_BACKEND } from './auth-backend';
import { authGuard, signedOutGuard } from './auth.guards';

describe('route guards', () => {
  let fake: FakeAuthBackend;

  beforeEach(() => {
    fake = new FakeAuthBackend();
    TestBed.configureTestingModule({
      providers: [{ provide: AUTH_BACKEND, useValue: fake }, provideRouter([])],
    });
  });

  const run = (guard: typeof authGuard) =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Promise<GuardResult>;
  const url = (result: Awaited<MaybeAsync<GuardResult>>) =>
    result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;

  it('does not decide until the auth state is ready', async () => {
    let settled = false;
    const result = run(authGuard).then((r) => ((settled = true), r));
    await new Promise((resolve) => setTimeout(resolve));
    expect(settled).toBe(false);

    fake.becomeReady(null);
    expect(url(await result)).toBe('/sign-in');
  });

  it('authGuard: signed out goes to /sign-in', async () => {
    fake.becomeReady(null);
    expect(url(await run(authGuard))).toBe('/sign-in');
  });

  it('authGuard: a restored session (page refresh) is let through', async () => {
    fake.becomeReady('uid-1');
    expect(await run(authGuard)).toBe(true);
  });

  it('signedOutGuard: signed in goes to /flight', async () => {
    fake.becomeReady('uid-1');
    expect(url(await run(signedOutGuard))).toBe('/flight');
  });

  it('signedOutGuard: signed out stays on sign-in', async () => {
    fake.becomeReady(null);
    expect(await run(signedOutGuard)).toBe(true);
  });
});
