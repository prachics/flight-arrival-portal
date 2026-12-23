import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { NavigationError } from '@angular/router';
import { pageTitle } from './page-title';

/**
 * Set just before the one automatic reload, cleared once the page's code has loaded. While it is
 * set, a failure shows the reload screen instead, so reloading can never loop. Not under `fap.`:
 * sign-out cleanup must not reset it.
 */
export const RELOADED_KEY = 'page-load-reloaded';

export const LOAD_ERROR_TITLE = pageTitle("Page didn't load");

/** The flight page's code: its own file in the build, downloaded when first needed. */
export const loadFlightPage = () =>
  import('./flight/flight-page').then((m) => {
    try {
      sessionStorage.removeItem(RELOADED_KEY);
    } catch {
      // storage blocked: nothing was recorded
    }
    return m.FlightPage;
  });

/**
 * Records the one automatic reload. False if it already happened, or if storage is blocked: an
 * uncounted reload could repeat, so then there is none.
 */
function recordReload(): boolean {
  try {
    if (sessionStorage.getItem(RELOADED_KEY) !== null) return false;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/** A file of the app that could not be downloaded. Chrome, Firefox and Safari word it differently. */
export const isChunkLoadError = (error: unknown): boolean =>
  error instanceof TypeError &&
  /dynamically imported module|importing a module script failed/i.test(error.message);

/**
 * Recovers when a page's code fails to download: offline, a flaky network, or a tab left open
 * across a deploy (the old file no longer exists). Nothing typed is lost: the page never appeared.
 */
@Injectable({ providedIn: 'root' })
export class PageLoad {
  private readonly title = inject(Title);
  /** The address that could not be opened, once the reload screen shows. */
  readonly failedUrl = signal<string | null>(null);

  /** The router's navigation error handler. Other errors are left to the router. */
  handle({ error, url }: NavigationError): void {
    if (!isChunkLoadError(error)) return;
    // Online, and not just reloaded: a fresh page names the current files, so reload once.
    if (navigator.onLine && recordReload()) {
      this.open(url);
      return;
    }
    this.title.setTitle(LOAD_ERROR_TITLE);
    this.failedUrl.set(url);
  }

  /** A full page load, not a router navigation: only a new page can download the file again. */
  open(url: string): void {
    location.assign(url);
  }
}
