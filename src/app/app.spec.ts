import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { FakeAuthBackend } from '../testing/fake-auth-backend';
import { App } from './app';
import { routerFeatures } from './app.config';
import { routes } from './app.routes';
import { AUTH_BACKEND } from './auth/auth-backend';
import { FlightSubmission } from './flight/flight-submission';
import { MOCK_CHALLENGE_URL } from './flight/mock-api.interceptor';

// Acceptance tests for Issue 3: real routes and guards, Firebase replaced by a fake.
describe('App: sign-in and protected route', () => {
  let fake: FakeAuthBackend;
  let fixture: ComponentFixture<App>;
  let router: Router;
  let el: HTMLElement;

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  const open = async (url: string) => {
    void router.navigateByUrl(url);
    await settle();
  };
  const heading = () => el.querySelector('h1')?.textContent?.trim();
  const signOutButton = () =>
    [...el.querySelectorAll<HTMLButtonElement>('header button')].find(
      (b) => b.textContent?.trim() === 'Sign out',
    );

  beforeEach(async () => {
    fake = new FakeAuthBackend();
    TestBed.configureTestingModule({
      providers: [
        { provide: AUTH_BACKEND, useValue: fake },
        provideRouter(routes, ...routerFeatures),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(App);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });
  afterEach(() => sessionStorage.clear());

  it('shows "Checking your sign-in…" and no page until auth is ready', async () => {
    // The navigation stays pending while the guard waits, so render without waiting for it.
    void router.navigateByUrl('/flight');
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(el.querySelector('[role=status]')?.textContent).toContain('Checking your sign-in…');
    expect(heading()).toBeUndefined();

    fake.becomeReady(null);
    await settle();
    expect(el.querySelector('[role=status]')).toBeNull();
    expect(router.url).toBe('/sign-in');
  });

  it('signed out: a direct visit to /flight lands on sign-in', async () => {
    fake.becomeReady(null);
    await open('/flight');
    expect(router.url).toBe('/sign-in');
    expect(heading()).toBe('Share your arrival details');
    expect(signOutButton()).toBeUndefined();
  });

  it('session persistence: after a refresh, the restored session opens /flight without signing in again', async () => {
    fake.becomeReady('uid-1'); // what Firebase reports after reloading a tab that was signed in
    await open('/flight');
    expect(router.url).toBe('/flight');
    expect(heading()).toBe('Your arrival flight');
  });

  it('signed in: visiting /sign-in goes to the form', async () => {
    fake.becomeReady('uid-1');
    await open('/sign-in');
    expect(router.url).toBe('/flight');
  });

  it('sign-out clears the guest data, returns to sign-in and re-protects /flight', async () => {
    fake.becomeReady('uid-1');
    await open('/flight');
    sessionStorage.setItem('fap.submission', '{"uid":"uid-1","status":"submitted"}');
    sessionStorage.setItem('unrelated', 'keep');

    signOutButton()!.click();
    await settle();

    expect(fake.signOutCalls).toBe(1);
    expect(sessionStorage.getItem('fap.submission')).toBeNull();
    expect(sessionStorage.getItem('unrelated')).toBe('keep');
    expect(router.url).toBe('/sign-in');
    expect(signOutButton()).toBeUndefined();
    expect(el.textContent).not.toContain('Your arrival flight');

    await open('/flight');
    expect(router.url).toBe('/sign-in');
  });

  it('after sign-out, pressing Back does not reopen the form', async () => {
    fake.becomeReady('uid-1');
    await open('/flight');
    signOutButton()!.click();
    await settle();

    TestBed.inject(Location).back();
    await settle();

    expect(router.url).toBe('/sign-in');
    expect(heading()).toBe('Share your arrival details');
  });

  it('fresh browser session (no saved sign-in) starts at sign-in', async () => {
    fake.becomeReady(null);
    await open('/');
    expect(router.url).toBe('/sign-in');
  });

  it('full flow: sign in with valid details opens the form', async () => {
    fake.becomeReady(null);
    await open('/sign-in');
    const email = el.querySelector<HTMLInputElement>('#email')!;
    const password = el.querySelector<HTMLInputElement>('#password')!;
    email.value = 'guest@example.com';
    email.dispatchEvent(new Event('input'));
    password.value = 'secret';
    password.dispatchEvent(new Event('input'));
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle();
    await settle();

    expect(router.url).toBe('/flight');
    expect(heading()).toBe('Your arrival flight');
    expect(signOutButton()).toBeDefined();
    expect(el.querySelector('header .who')?.textContent?.trim()).toBe(
      'Signed in as guest@example.com',
    );
  });

  it('the account line shows only while signed in, and goes with sign-out', async () => {
    fake.email = 'restored@example.com';
    fake.becomeReady('uid-1');
    await open('/flight');
    expect(el.querySelector('header .who')?.textContent).toContain('restored@example.com');

    signOutButton()!.click();
    await settle();
    expect(el.querySelector('header .who')).toBeNull();
  });

  it('mock builds show the demo banner (tests run with the development environment)', async () => {
    fake.becomeReady(null);
    await open('/sign-in');
    expect(el.querySelector('.demo-banner')?.textContent?.trim()).toBe(
      'Demo mode: nothing you submit is sent.',
    );
  });

  describe('sign-out with entries on the form', () => {
    const dialog = () => el.querySelector<HTMLDialogElement>('dialog')!;
    const dialogButton = (name: string) =>
      [...dialog().querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!;
    // jsdom has no modal dialogs: stand in for the browser's open and close.
    beforeEach(() => {
      HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        this.open = true;
      };
      HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
        this.open = false;
      };
    });
    const typeAirline = async () => {
      fake.email = 'guest@example.com';
      fake.becomeReady('uid-1');
      await open('/flight');
      const airline = el.querySelector<HTMLInputElement>('#airline')!;
      airline.value = 'Delta';
      airline.dispatchEvent(new Event('input'));
      await settle();
    };

    it('asks first; Stay signed in keeps the guest and their entries', async () => {
      await typeAirline();
      signOutButton()!.click();
      await settle();
      expect(dialog().open).toBe(true);
      expect(dialog().textContent).toContain("You're signed in as guest@example.com.");
      expect(dialog().textContent).toContain('will be cleared');
      expect(dialogButton('Stay signed in').hasAttribute('autofocus')).toBe(true);
      expect(fake.signOutCalls).toBe(0);

      dialogButton('Stay signed in').click();
      await settle();
      expect(dialog().open).toBe(false);
      expect(fake.signOutCalls).toBe(0);
      expect(el.querySelector<HTMLInputElement>('#airline')!.value).toBe('Delta');
    });

    it('Sign out in the dialog signs out and returns to sign-in', async () => {
      await typeAirline();
      signOutButton()!.click();
      await settle();
      dialogButton('Sign out').click();
      await settle();
      expect(dialog().open).toBe(false);
      expect(fake.signOutCalls).toBe(1);
      expect(router.url).toBe('/sign-in');
    });

    it('an empty form signs out at once, without asking', async () => {
      fake.becomeReady('uid-1');
      await open('/flight');
      signOutButton()!.click();
      await settle();
      expect(dialog().open).toBe(false);
      expect(fake.signOutCalls).toBe(1);
    });

    it('signed out elsewhere while it is open: the dialog closes', async () => {
      await typeAirline();
      signOutButton()!.click();
      await settle();
      fake.emit(null);
      await settle();
      expect(dialog().open).toBe(false);
    });
  });

  it('Sign out is disabled while a submission is in flight', async () => {
    fake.becomeReady('uid-1');
    await open('/flight');
    const result = TestBed.inject(FlightSubmission).submit({
      airline: 'A',
      arrivalDate: '2099-01-15',
      arrivalTime: '14:30',
      flightNumber: 'AA1',
      numOfGuests: 1,
    });
    await settle();
    expect(signOutButton()!.disabled).toBe(true);

    TestBed.inject(HttpTestingController).expectOne(MOCK_CHALLENGE_URL).flush('true');
    await result;
    await settle();
    expect(signOutButton()!.disabled).toBe(false);
  });
});
