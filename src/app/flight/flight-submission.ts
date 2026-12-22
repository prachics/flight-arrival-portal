import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { USER_DATA_PREFIX } from '../auth/user-data';
import { CANDIDATE } from './challenge-contract';
import { FlightInfoPayload } from './flight-payload';

export const TIMEOUT_MS = 20_000;
export const MARKER_KEY = `${USER_DATA_PREFIX}submission`;

export interface ChallengeApi {
  url: string;
  token: string;
}
/** Production: the real endpoint and token. Development and uat: a mock URL (see environment files). */
export const CHALLENGE_API = new InjectionToken<ChallengeApi>('ChallengeApi', {
  providedIn: 'root',
  factory: () => environment.api,
});

/** What the API's answer means. Until Issue 8 verifies the contract, only a 2xx `true` is a success. */
export type SentOutcome = 'success' | 'rejected' | 'failed' | 'refused' | 'uncertain';
/** Nothing was sent for these: offline, no token in the build, already sending, or the user changed. */
export type Outcome = SentOutcome | 'offline' | 'no-token' | 'busy' | 'discarded';
export interface SubmitResult {
  outcome: Outcome;
  status?: number;
}

/**
 * Conservative on purpose. A 4xx is not proof that nothing was recorded, so no outcome here ever
 * tells the guest that nothing was saved; only `true` in a 2xx body counts as success.
 */
export function classify(status: number, body: string | null): SentOutcome {
  if (status >= 200 && status < 300) {
    const value = parseJson(body);
    if (value === true) return 'success';
    if (value === false) return 'rejected';
    return 'uncertain';
  }
  if (status === 400 || status === 422) return 'failed';
  if (status === 401 || status === 403) return 'refused';
  return 'uncertain';
}

function parseJson(body: string | null): unknown {
  try {
    return JSON.parse(body ?? '');
  } catch {
    return undefined;
  }
}

/** Saved per tab so a reload shows the earlier result, when storage is available. No flight details. */
export interface SubmissionMarker {
  uid: string;
  /** `in-progress`: a request was sent and no success was confirmed. */
  status: 'in-progress' | 'submitted';
  at: string;
}

/** The marker for this user, or null. Unreadable storage or a malformed value counts as none. */
export function readMarker(
  uid: string,
  storage: Storage = sessionStorage,
): SubmissionMarker | null {
  try {
    const m = JSON.parse(storage.getItem(MARKER_KEY) ?? 'null') as Partial<SubmissionMarker> | null;
    const valid =
      m?.uid === uid &&
      (m.status === 'in-progress' || m.status === 'submitted') &&
      typeof m.at === 'string' &&
      !Number.isNaN(Date.parse(m.at));
    return valid ? (m as SubmissionMarker) : null;
  } catch {
    return null;
  }
}

/** Best effort: if storage is full or blocked, the in-memory state still prevents a second send. */
function writeMarker(marker: SubmissionMarker, storage: Storage = sessionStorage): void {
  try {
    storage.setItem(MARKER_KEY, JSON.stringify(marker));
  } catch {
    // shortcut: refresh protection is lost when storage is blocked, upgrade with server-side idempotency
  }
}

@Injectable({ providedIn: 'root' })
export class FlightSubmission {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly api = inject(CHALLENGE_API);
  private readonly sending = signal(false);

  /** True while a request is in flight. Submit and Sign out are disabled meanwhile. */
  readonly inFlight = this.sending.asReadonly();

  /** One request at a time, never retried automatically. */
  async submit(payload: FlightInfoPayload): Promise<SubmitResult> {
    if (this.sending()) return { outcome: 'busy' };
    if (!this.api.token) return { outcome: 'no-token' };
    if (!navigator.onLine) return { outcome: 'offline' };
    const uid = this.auth.uid();
    if (!uid) return { outcome: 'discarded' };

    this.sending.set(true);
    writeMarker({ uid, status: 'in-progress', at: new Date().toISOString() });
    try {
      const { status, body } = await this.send(payload);
      // Signed out or a different user while waiting: their data was already cleared; show nothing.
      if (this.auth.uid() !== uid) return { outcome: 'discarded' };
      const outcome = classify(status, body);
      // Every other sent outcome keeps `in-progress`: it may have been recorded (see classify).
      if (outcome === 'success')
        writeMarker({ uid, status: 'submitted', at: new Date().toISOString() });
      return { outcome, status };
    } finally {
      this.sending.set(false);
    }
  }

  private async send(payload: FlightInfoPayload): Promise<{ status: number; body: string | null }> {
    try {
      const response = await firstValueFrom(
        this.http
          .post(this.api.url, payload, {
            headers: {
              'Content-Type': 'application/json',
              token: this.api.token,
              candidate: CANDIDATE,
            },
            observe: 'response',
            responseType: 'text',
          })
          .pipe(timeout(TIMEOUT_MS)),
      );
      return { status: response.status, body: response.body };
    } catch (error) {
      // HTTP errors keep their status; a timeout or anything unexpected is status 0 (uncertain).
      return { status: error instanceof HttpErrorResponse ? error.status : 0, body: null };
    }
  }
}
