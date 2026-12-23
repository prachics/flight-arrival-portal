import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment as devEnvironment } from '../../environments/environment.development';
import { environment as uatEnvironment } from '../../environments/environment.uat';
import { FakeAuthBackend } from '../../testing/fake-auth-backend';
import { AUTH_BACKEND } from '../auth/auth-backend';
import { AuthService } from '../auth/auth.service';
import { CANDIDATE, CHALLENGE_URL } from './challenge-contract';
import { FlightInfoPayload } from './flight-payload';
import {
  CHALLENGE_API,
  FlightSubmission,
  MARKER_KEY,
  TIMEOUT_MS,
  classify,
  readMarker,
} from './flight-submission';
import { MOCK_CHALLENGE_URL, mockApiInterceptor } from './mock-api.interceptor';

// HttpTestingController replaces the network: nothing here leaves the test process.
const TOKEN = 'test-token-not-real';
const payload: FlightInfoPayload = {
  airline: 'American Airlines',
  arrivalDate: '2099-01-15',
  arrivalTime: '14:30',
  flightNumber: 'AA 1234',
  numOfGuests: 2,
};

describe('FlightSubmission', () => {
  let fake: FakeAuthBackend;
  let service: FlightSubmission;
  let http: HttpTestingController;

  const setup = async (token = TOKEN) => {
    fake = new FakeAuthBackend();
    fake.becomeReady('uid-1');
    TestBed.configureTestingModule({
      providers: [
        { provide: AUTH_BACKEND, useValue: fake },
        { provide: CHALLENGE_API, useValue: { url: CHALLENGE_URL, token } },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    await TestBed.inject(AuthService).whenReady();
    service = TestBed.inject(FlightSubmission);
    http = TestBed.inject(HttpTestingController);
  };
  const marker = () => JSON.parse(sessionStorage.getItem(MARKER_KEY) ?? 'null');

  beforeEach(() => setup());
  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('request contract', () => {
    it('POSTs the payload to the exact URL with JSON content type and exactly two custom headers', async () => {
      expect(CHALLENGE_URL).toBe(
        'https://us-central1-crm-sdk.cloudfunctions.net/flightInfoChallenge',
      );
      const result = service.submit(payload);
      const req = http.expectOne(CHALLENGE_URL);

      expect(req.request.method).toBe('POST');
      expect(req.request.headers.keys().sort()).toEqual(['Content-Type', 'candidate', 'token']);
      expect(req.request.headers.get('Content-Type')).toBe('application/json');
      expect(req.request.headers.get('token')).toBe(TOKEN);
      expect(req.request.headers.get('candidate')).toBe(CANDIDATE);
      expect(req.request.body).toEqual(payload);
      expect(Object.keys(req.request.body)).toHaveLength(5);
      expect(req.request.serializeBody()).toBe(JSON.stringify(payload));
      expect(req.request.responseType).toBe('text');

      req.flush('true');
      expect(await result).toEqual({ outcome: 'success', status: 200 });
    });

    it('sends comments as a sixth key when entered', async () => {
      const result = service.submit({ ...payload, comments: 'Traveling with an infant' });
      const req = http.expectOne(CHALLENGE_URL);
      expect(Object.keys(req.request.body)).toHaveLength(6);
      expect(req.request.body.comments).toBe('Traveling with an infant');
      req.flush('true');
      await result;
    });
  });

  describe('classify: only a 2xx JSON true is success', () => {
    it.each([
      [200, 'true', 'success'],
      [201, 'true', 'success'],
      [200, ' true\n', 'success'], // JSON allows surrounding whitespace
      [200, 'false', 'rejected'],
      [200, '"true"', 'uncertain'],
      [200, '"false"', 'uncertain'],
      [200, '1', 'uncertain'],
      [200, '{}', 'uncertain'],
      [200, '{"success":true}', 'uncertain'],
      [200, '', 'uncertain'],
      [204, null, 'uncertain'],
      [200, '<!doctype html><p>ok</p>', 'uncertain'],
      [400, '', 'failed'],
      [422, '', 'failed'],
      [401, '', 'refused'],
      [403, '', 'refused'],
      [404, '', 'uncertain'],
      [408, '', 'uncertain'],
      [409, '', 'uncertain'],
      [429, '', 'uncertain'],
      [500, '', 'uncertain'],
      [503, 'true', 'uncertain'],
      [0, null, 'uncertain'],
      [302, 'true', 'uncertain'],
    ] as const)('%i %j → %s', (status, body, expected) => {
      expect(classify(status, body)).toBe(expected);
    });
  });

  describe('outcomes from the HTTP layer', () => {
    it.each([
      [400, 'failed'],
      [422, 'failed'],
      [401, 'refused'],
      [403, 'refused'],
      [500, 'uncertain'],
      [429, 'uncertain'],
    ] as const)('HTTP %i → %s, with the status', async (status, outcome) => {
      const result = service.submit(payload);
      http.expectOne(CHALLENGE_URL).flush('', { status, statusText: 'x' });
      expect(await result).toEqual({ outcome, status });
    });

    it('a network or CORS error (status 0) is uncertain', async () => {
      const result = service.submit(payload);
      http.expectOne(CHALLENGE_URL).error(new ProgressEvent('error'));
      expect((await result).outcome).toBe('uncertain');
    });

    it('no answer within 20 seconds is uncertain, and the request is cancelled', async () => {
      vi.useFakeTimers();
      const result = service.submit(payload);
      const req = http.expectOne(CHALLENGE_URL);
      await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1);
      expect(req.cancelled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(req.cancelled).toBe(true);
      expect((await result).outcome).toBe('uncertain');
    });
  });

  describe('nothing is sent', () => {
    it('when offline', async () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      expect(await service.submit(payload)).toEqual({ outcome: 'offline' });
      http.expectNone(CHALLENGE_URL);
      expect(marker()).toBeNull();
    });

    it('when the build has no token', async () => {
      TestBed.resetTestingModule();
      await setup('');
      expect(await service.submit(payload)).toEqual({ outcome: 'no-token' });
      http.expectNone(CHALLENGE_URL);
      expect(marker()).toBeNull();
    });

    it('a second submit while one is in flight sends nothing; never retried automatically', async () => {
      const first = service.submit(payload);
      expect(service.inFlight()).toBe(true);
      expect(await service.submit(payload)).toEqual({ outcome: 'busy' });
      const req = http.expectOne(CHALLENGE_URL); // exactly one
      req.flush('', { status: 500, statusText: 'x' });
      expect((await first).outcome).toBe('uncertain');
      expect(service.inFlight()).toBe(false);
      http.expectNone(CHALLENGE_URL); // no automatic retry
    });

    it('offline or no-token leaves an earlier unconfirmed attempt marked', async () => {
      sessionStorage.setItem(
        MARKER_KEY,
        JSON.stringify({ uid: 'uid-1', status: 'in-progress', at: '2026-12-22T10:00:00.000Z' }),
      );
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      await service.submit(payload);
      expect(marker().status).toBe('in-progress');
    });
  });

  describe('refresh marker (fap.submission)', () => {
    it('is in-progress while sending and submitted after success, without flight details', async () => {
      const result = service.submit(payload);
      expect(marker()).toEqual({ uid: 'uid-1', status: 'in-progress', at: expect.any(String) });
      http.expectOne(CHALLENGE_URL).flush('true');
      await result;
      expect(marker()).toEqual({ uid: 'uid-1', status: 'submitted', at: expect.any(String) });
      expect(sessionStorage.getItem(MARKER_KEY)).not.toContain('American');
    });

    it.each([
      ['failed', '', 400],
      ['refused', '', 401],
      ['uncertain', '', 500],
    ] as const)(
      'stays in-progress after %s: it may have been recorded',
      async (_, body, status) => {
        const result = service.submit(payload);
        http.expectOne(CHALLENGE_URL).flush(body, { status, statusText: 'x' });
        await result;
        expect(marker().status).toBe('in-progress');
      },
    );

    describe('after a rejection (2xx false)', () => {
      const earlier = { uid: 'uid-1', status: 'in-progress', at: '2026-12-22T10:00:00.000Z' };
      const blocked = (method: 'setItem' | 'removeItem') =>
        vi.spyOn(Storage.prototype, method).mockImplementation(() => {
          throw new DOMException('blocked', 'SecurityError');
        });
      const reject = async () => {
        const result = service.submit(payload);
        http.expectOne(CHALLENGE_URL).flush('false');
        expect((await result).outcome).toBe('rejected');
      };

      it('a first attempt leaves no marker: the answer was "not accepted"', async () => {
        await reject();
        expect(marker()).toBeNull();
      });

      it('an earlier timed-out attempt stays marked', async () => {
        vi.useFakeTimers();
        const first = service.submit(payload);
        http.expectOne(CHALLENGE_URL);
        await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
        expect((await first).outcome).toBe('uncertain');
        const timedOut = marker();

        await reject();
        expect(marker()).toEqual(timedOut); // still in-progress, with the first attempt's time
      });

      it('an unresolved attempt from before a reload stays marked, unchanged', async () => {
        sessionStorage.setItem(MARKER_KEY, JSON.stringify(earlier));
        await reject();
        expect(marker()).toEqual(earlier);
      });

      it('blocked storage: removing the marker fails quietly', async () => {
        blocked('removeItem');
        await reject();
      });

      it('blocked storage: putting back the earlier marker fails quietly', async () => {
        sessionStorage.setItem(MARKER_KEY, JSON.stringify(earlier));
        blocked('setItem');
        await reject();
        expect(marker()).toEqual(earlier);
      });
    });

    it('readMarker ignores other users, malformed values and blocked storage', () => {
      const store = (value: string) => sessionStorage.setItem(MARKER_KEY, value);
      store(JSON.stringify({ uid: 'uid-2', status: 'submitted', at: '2026-12-22T10:00:00Z' }));
      expect(readMarker('uid-1')).toBeNull();
      store('{not json');
      expect(readMarker('uid-1')).toBeNull();
      store(JSON.stringify({ uid: 'uid-1', status: 'done', at: '2026-12-22T10:00:00Z' }));
      expect(readMarker('uid-1')).toBeNull();
      store(JSON.stringify({ uid: 'uid-1', status: 'submitted', at: 'yesterday' }));
      expect(readMarker('uid-1')).toBeNull();
      const blocked = {
        getItem: () => {
          throw new DOMException('blocked', 'SecurityError');
        },
      } as unknown as Storage;
      expect(readMarker('uid-1', blocked)).toBeNull();
      store(JSON.stringify({ uid: 'uid-1', status: 'submitted', at: '2026-12-22T10:00:00Z' }));
      expect(readMarker('uid-1')?.status).toBe('submitted');
    });

    it('still sends when storage refuses writes (full or blocked)', async () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      });
      const result = service.submit(payload);
      http.expectOne(CHALLENGE_URL).flush('true');
      expect((await result).outcome).toBe('success');
    });
  });

  describe('user isolation while a request is in flight', () => {
    it.each([
      ['signed out', null],
      ['a different user', 'uid-2'],
    ])('%s: the result is discarded and nothing is saved', async (_, uid) => {
      const result = service.submit(payload);
      fake.emit(uid); // AuthService clears the previous guest's data
      http.expectOne(CHALLENGE_URL).flush('true');
      expect(await result).toEqual({ outcome: 'discarded' });
      expect(sessionStorage.getItem(MARKER_KEY)).toBeNull();
    });

    it('a rejection after sign-out does not put back the earlier marker', async () => {
      sessionStorage.setItem(
        MARKER_KEY,
        JSON.stringify({ uid: 'uid-1', status: 'in-progress', at: '2026-12-22T10:00:00.000Z' }),
      );
      const result = service.submit(payload);
      fake.emit(null);
      http.expectOne(CHALLENGE_URL).flush('false');
      expect(await result).toEqual({ outcome: 'discarded' });
      expect(sessionStorage.getItem(MARKER_KEY)).toBeNull();
    });
  });
});

describe('mock environments fail closed', () => {
  it.each([
    ['development', devEnvironment],
    ['uat', uatEnvironment],
  ])('%s: same-origin mock URL, placeholder token, mock interceptor, demo banner', (_, env) => {
    expect(env.mockApi).toBe(true);
    expect(env.api.url).toBe(MOCK_CHALLENGE_URL);
    expect(env.api.url.startsWith('/')).toBe(true); // relative: can only reach this site
    expect(env.api.url).not.toContain('cloudfunctions.net');
    expect(env.api.token).toBe('mock-token');
    expect(env.httpInterceptors).toContain(mockApiInterceptor);
    expect(env.demoBanner).toBe('Demo mode: nothing you submit is sent.');
  });
});
