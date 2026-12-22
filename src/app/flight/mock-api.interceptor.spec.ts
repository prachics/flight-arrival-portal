import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FakeAuthBackend } from '../../testing/fake-auth-backend';
import { AUTH_BACKEND } from '../auth/auth-backend';
import { AuthService } from '../auth/auth.service';
import { CHALLENGE_URL } from './challenge-contract';
import { CHALLENGE_API, FlightSubmission, TIMEOUT_MS } from './flight-submission';
import { MOCK_CHALLENGE_URL, MOCK_DELAY_MS, mockApiInterceptor } from './mock-api.interceptor';

// HttpTestingController records anything the interceptor forwards; verify() fails if it forwarded.
describe('mockApiInterceptor', () => {
  let http: HttpTestingController;
  let service: FlightSubmission;

  const withQuery = (search: string) => history.replaceState(null, '', `/flight${search}`);

  beforeEach(async () => {
    vi.useFakeTimers();
    const fake = new FakeAuthBackend();
    fake.becomeReady('uid-1');
    TestBed.configureTestingModule({
      providers: [
        { provide: AUTH_BACKEND, useValue: fake },
        { provide: CHALLENGE_API, useValue: { url: MOCK_CHALLENGE_URL, token: 'mock-token' } },
        provideHttpClient(withInterceptors([mockApiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    await TestBed.inject(AuthService).whenReady();
    service = TestBed.inject(FlightSubmission);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify(); // nothing reached the backend
    withQuery('');
    sessionStorage.clear();
    vi.useRealTimers();
  });

  const submitWith = async (search: string, wait = MOCK_DELAY_MS) => {
    withQuery(search);
    const result = service.submit({
      airline: 'American Airlines',
      arrivalDate: '2099-01-15',
      arrivalTime: '14:30',
      flightNumber: 'AA1234',
      numOfGuests: 2,
    });
    await vi.advanceTimersByTimeAsync(wait);
    return (await result).outcome;
  };

  it.each([
    ['', 'success'],
    ['?mock=success', 'success'],
    ['?mock=reject', 'rejected'],
    ['?mock=malformed', 'uncertain'],
    ['?mock=invalid', 'failed'],
    ['?mock=refused', 'refused'],
    ['?mock=server', 'uncertain'],
    ['?mock=network', 'uncertain'],
    ['?mock=typo', 'uncertain'], // an unknown name never looks like a success
  ])('%j → %s, through the real submission service', async (search, outcome) => {
    expect(await submitWith(search)).toBe(outcome);
  });

  it('?mock=timeout never answers, so the real 20-second timeout gives uncertain', async () => {
    expect(await submitWith('?mock=timeout', TIMEOUT_MS)).toBe('uncertain');
  });

  it('waits before answering so the Submitting state is visible', async () => {
    withQuery('');
    let done = false;
    TestBed.inject(HttpClient)
      .post(MOCK_CHALLENGE_URL, {}, { responseType: 'text' })
      .subscribe(() => (done = true));
    await vi.advanceTimersByTimeAsync(MOCK_DELAY_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it('also answers a request to the real endpoint URL itself, so it can never be forwarded', async () => {
    let body: string | undefined;
    TestBed.inject(HttpClient)
      .post(CHALLENGE_URL, {}, { responseType: 'text' })
      .subscribe((b) => (body = b));
    await vi.advanceTimersByTimeAsync(MOCK_DELAY_MS);
    expect(body).toBe('true');
    http.expectNone(CHALLENGE_URL);
  });

  it('passes other requests through unchanged', () => {
    TestBed.inject(HttpClient).get('/other').subscribe();
    http.expectOne('/other').flush({});
  });
});
