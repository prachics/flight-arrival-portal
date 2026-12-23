import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { NavigationError, Router, provideRouter } from '@angular/router';
import { FakeAuthBackend } from '../testing/fake-auth-backend';
import { App } from './app';
import { routerFeatures } from './app.config';
import { AUTH_BACKEND } from './auth/auth-backend';
import {
  LOAD_ERROR_TITLE,
  PageLoad,
  RELOADED_KEY,
  isChunkLoadError,
  loadFlightPage,
} from './page-load';

const CHROME = new TypeError('Failed to fetch dynamically imported module: https://x/chunk-A.js');
const FIREFOX = new TypeError('error loading dynamically imported module: https://x/chunk-A.js');
const SAFARI = new TypeError('Importing a module script failed.');
const failure = (error: unknown) => new NavigationError(1, '/flight', error);

describe('isChunkLoadError', () => {
  it('recognizes a failed download in Chrome, Firefox and Safari', () => {
    expect([CHROME, FIREFOX, SAFARI].map(isChunkLoadError)).toEqual([true, true, true]);
  });

  it('ignores every other error', () => {
    expect(isChunkLoadError(new TypeError('x is not a function'))).toBe(false);
    expect(isChunkLoadError(new Error(SAFARI.message))).toBe(false); // not a TypeError
    expect(isChunkLoadError('Importing a module script failed.')).toBe(false);
  });
});

describe('PageLoad: a page whose code fails to download', () => {
  let pageLoad: PageLoad;
  let open: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    pageLoad = TestBed.inject(PageLoad);
    open = vi.spyOn(pageLoad, 'open').mockImplementation(() => undefined);
  });
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('online: reloads once, to the page that failed, and remembers that it did', () => {
    pageLoad.handle(failure(CHROME));
    expect(open).toHaveBeenCalledExactlyOnceWith('/flight');
    expect(sessionStorage.getItem(RELOADED_KEY)).not.toBeNull();
    expect(pageLoad.failedUrl()).toBeNull();
  });

  it('failing again after that reload: shows the reload screen instead, so it never loops', () => {
    pageLoad.handle(failure(CHROME));
    pageLoad.handle(failure(CHROME));
    pageLoad.handle(failure(CHROME));
    expect(open).toHaveBeenCalledOnce();
    expect(pageLoad.failedUrl()).toBe('/flight');
    expect(TestBed.inject(Title).getTitle()).toBe(LOAD_ERROR_TITLE);
  });

  it('offline: no reload, which could not work; the reload screen shows at once', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    pageLoad.handle(failure(SAFARI));
    expect(open).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(RELOADED_KEY)).toBeNull();
    expect(pageLoad.failedUrl()).toBe('/flight');
  });

  it('storage blocked: no reload, which could not be counted; the reload screen shows', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    pageLoad.handle(failure(CHROME));
    expect(open).not.toHaveBeenCalled();
    expect(pageLoad.failedUrl()).toBe('/flight');
  });

  it('any other navigation error is left to the router', () => {
    pageLoad.handle(failure(new Error('guard failed')));
    expect(open).not.toHaveBeenCalled();
    expect(pageLoad.failedUrl()).toBeNull();
  });

  it('once the page has loaded, the next failure may reload once again', async () => {
    sessionStorage.setItem(RELOADED_KEY, '1');
    await loadFlightPage();
    expect(sessionStorage.getItem(RELOADED_KEY)).toBeNull();
  });
});

@Component({ template: '<h1>Elsewhere</h1>' })
class Elsewhere {}

describe('App: the reload screen', () => {
  // The app's own router settings, with a route whose code cannot be downloaded.
  const setUp = async () => {
    const fake = new FakeAuthBackend();
    TestBed.configureTestingModule({
      providers: [
        { provide: AUTH_BACKEND, useValue: fake },
        provideRouter(
          [
            { path: 'broken', loadComponent: () => Promise.reject(SAFARI) },
            { path: '**', component: Elsewhere },
          ],
          ...routerFeatures,
        ),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const fixture = TestBed.createComponent(App);
    fake.becomeReady('uid-1');
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement, router: TestBed.inject(Router) };
  };
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('after the one reload: the screen replaces the page, its heading focused, with a manual reload', async () => {
    const open = vi.spyOn(PageLoad.prototype, 'open').mockImplementation(() => undefined);
    sessionStorage.setItem(RELOADED_KEY, '1'); // the automatic reload has happened
    const { fixture, el, router } = await setUp();

    // Resolves to false instead of throwing: sign-in never mistakes it for a sign-in error.
    await expect(router.navigateByUrl('/broken')).resolves.toBe(false);
    await fixture.whenStable();

    const heading = el.querySelector('h1')!;
    expect(heading.textContent).toBe("This page didn't finish loading");
    expect(document.activeElement).toBe(heading);
    expect(el.querySelector('router-outlet')).toBeNull();

    [...el.querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Reload page')!
      .click();
    expect(open).toHaveBeenCalledExactlyOnceWith('/broken');
  });

  it('the first failure reloads instead of showing the screen', async () => {
    const open = vi.spyOn(PageLoad.prototype, 'open').mockImplementation(() => undefined);
    const { fixture, el, router } = await setUp();

    await router.navigateByUrl('/broken');
    await fixture.whenStable();

    expect(open).toHaveBeenCalledExactlyOnceWith('/broken');
    expect(el.textContent).not.toContain("This page didn't finish loading");
  });
});
