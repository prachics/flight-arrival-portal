import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { NEVER, Observable, map, timer } from 'rxjs';

/** Same-origin placeholder used by the development and uat builds instead of the real endpoint. */
export const MOCK_CHALLENGE_URL = '/mock-api/flightInfoChallenge';
export const MOCK_DELAY_MS = 1500; // long enough to see the "Submitting…" state

type Scenario = { status: number; body: string } | 'error' | 'timeout';

/** Pick one with `?mock=<name>` on the flight page URL. No parameter means success. */
export const MOCK_SCENARIOS: Record<string, Scenario> = {
  success: { status: 200, body: 'true' },
  reject: { status: 200, body: 'false' },
  malformed: { status: 200, body: '<!doctype html><p>Unexpected</p>' },
  invalid: { status: 400, body: '' },
  refused: { status: 401, body: '' },
  server: { status: 500, body: '' },
  network: 'error',
  timeout: 'timeout', // never answers, so the real 20-second timeout runs
};

/**
 * Answers every challenge request in the development and uat builds. It never calls `next` for
 * them (fail closed), so a challenge request cannot leave the browser even if a URL is wrong.
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.includes('flightInfoChallenge')) return next(req);
  const name = new URLSearchParams(globalThis.location?.search ?? '').get('mock') ?? 'success';
  // An unknown name is answered as an unexpected body, so a typo never looks like a success.
  return respond(MOCK_SCENARIOS[name] ?? MOCK_SCENARIOS['malformed'], req.url);
};

function respond(scenario: Scenario, url: string): Observable<HttpEvent<unknown>> {
  if (scenario === 'timeout') return NEVER;
  return timer(MOCK_DELAY_MS).pipe(
    map(() => {
      if (scenario === 'error') throw new HttpErrorResponse({ status: 0, url });
      if (scenario.status >= 400)
        throw new HttpErrorResponse({ status: scenario.status, error: scenario.body, url });
      return new HttpResponse({ status: scenario.status, body: scenario.body, url });
    }),
  );
}
