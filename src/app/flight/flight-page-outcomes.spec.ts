import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { FakeAuthBackend } from '../../testing/fake-auth-backend';
import { AUTH_BACKEND } from '../auth/auth-backend';
import { AuthService } from '../auth/auth.service';
import { CHALLENGE_URL } from './challenge-contract';
import { FlightPage, SENDING_TEXT, summaryText } from './flight-page';
import { CHALLENGE_API, MARKER_KEY } from './flight-submission';

// Confirm and send, every outcome screen, and what a refresh shows. No request leaves the test.
describe('FlightPage: submission and outcomes', () => {
  let fixture: ComponentFixture<FlightPage>;
  let el: HTMLElement;
  let http: HttpTestingController;
  let fake: FakeAuthBackend;
  let writeText: ReturnType<typeof vi.fn>;

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  const field = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const type = (id: string, value: string) => {
    field(id).value = value;
    field(id).dispatchEvent(new Event('input'));
  };
  const button = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  const heading = () => el.querySelector('h1')!;
  const headingText = () => heading().textContent!.replace(/\s+/g, ' ').trim();
  const live = () => el.querySelector('[aria-live=polite]')!.textContent!.trim();
  const steps = () => el.querySelector('.steps');
  const rows = () => [...el.querySelectorAll('.sum dt')].map((dt) => dt.textContent!.trim());
  const title = () => TestBed.inject(Title).getTitle();

  const create = async ({
    token = 'test-token',
    marker,
  }: { token?: string; marker?: object } = {}) => {
    fake = new FakeAuthBackend();
    fake.becomeReady('uid-1');
    if (marker) sessionStorage.setItem(MARKER_KEY, JSON.stringify(marker));
    TestBed.configureTestingModule({
      providers: [
        { provide: AUTH_BACKEND, useValue: fake },
        { provide: CHALLENGE_API, useValue: { url: CHALLENGE_URL, token } },
        provideRouter([{ path: 'sign-in', children: [] }]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    await TestBed.inject(AuthService).whenReady();
    // As at app start: the router follows browser Back and Forward (review has its own entry).
    TestBed.inject(Router).initialNavigation();
    await new Promise((resolve) => setTimeout(resolve));
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(FlightPage);
    el = fixture.nativeElement;
    await fixture.whenStable();
  };
  const toReview = async () => {
    type('airline', 'American Airlines');
    type('flightNumber', 'aa1234');
    type('arrivalDate', '2099-01-15');
    type('arrivalTime', '14:30');
    type('numOfGuests', '2');
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle();
  };
  const confirm = async () => {
    button('Confirm and send')!.click();
    await settle();
  };
  const answer = async (body: string, status = 200) => {
    http.expectOne(CHALLENGE_URL).flush(body, { status, statusText: 'x' });
    await settle();
  };

  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });
  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  describe('while sending', () => {
    beforeEach(async () => {
      await create();
      await toReview();
      await confirm();
    });
    afterEach(() => http.match(CHALLENGE_URL).forEach((r) => r.flush('true')));

    it('shows Sending…, keeps focusable, hides Back and the Change buttons, announces sending', () => {
      const busy = el.querySelector<HTMLButtonElement>('.review-actions .btn.primary')!;
      expect(busy.textContent!.trim()).toBe('Sending…');
      expect(busy.getAttribute('aria-disabled')).toBe('true');
      expect(button('Back to flight details')).toBeUndefined();
      expect(el.querySelector('.rows .change')).toBeNull();
      expect(el.querySelector('.sending')!.textContent).toBe(SENDING_TEXT);
      expect(live()).toBe(SENDING_TEXT);
    });

    it('pressing the button again sends nothing more', async () => {
      el.querySelector<HTMLButtonElement>('.review-actions .btn.primary')!.click();
      await settle();
      expect(http.match(CHALLENGE_URL)).toHaveLength(1);
    });

    it('asks the browser to confirm leaving (best effort) only while sending', async () => {
      const leaving = () => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      };
      expect(leaving()).toBe(true);
      await answer('true');
      expect(leaving()).toBe(false);
    });
  });

  describe('success', () => {
    beforeEach(async () => {
      await create();
      await toReview();
      await confirm();
      await answer('true');
    });

    it('focuses "You\'re all set", announces it, hides the steps, shows the four key rows', () => {
      expect(headingText()).toBe('Flight details received');
      expect(document.activeElement).toBe(heading());
      expect(live()).toBe('Flight details received');
      expect(title()).toBe('Flight details received – Flight Arrival Details');
      expect(steps()).toBeNull();
      expect(rows()).toEqual(['Airline', 'Flight number', 'Arrival', 'Travelers']); // no comments given
      expect(el.querySelector('.lead')!.textContent!.trim()).toBe(
        "There's nothing else you need to do. If your plans change, contact your vacation representative.",
      );
      expect(el.textContent).not.toMatch(/transfer|submit another|pickup|all set/i);
      // Unit tests build like development (mock answers): success must say nothing was sent.
      expect(el.querySelector('.hero')!.textContent).toContain(
        'Demo mode: nothing you submit is sent.',
      );
      expect(button('Sign out')).toBeUndefined(); // the header keeps Sign out
    });

    it('Copy flight summary copies the submitted details and confirms', async () => {
      button('Copy flight summary')!.click();
      await settle();
      expect(writeText).toHaveBeenCalledWith(
        [
          'Flight arrival details',
          'Airline: American Airlines',
          'Flight number: AA1234',
          'Arrival: Thursday, January 15, 2099, 2:30 PM local time',
          'Travelers: 2',
        ].join('\n'),
      );
      expect(el.querySelector('.copy-status')!.textContent).toBe('Flight summary copied.');
    });

    it('a failed copy says so and suggests selecting the text', async () => {
      writeText.mockRejectedValue(new Error('denied'));
      button('Copy flight summary')!.click();
      await settle();
      expect(el.querySelector('.copy-status')!.textContent).toContain("Couldn't copy.");
    });
  });

  it('success shows comments in the summary and the copied text when they were entered', async () => {
    await create();
    type('comments', 'Traveling with an infant');
    await toReview();
    await confirm();
    await answer('true');
    expect(rows()).toEqual(['Airline', 'Flight number', 'Arrival', 'Travelers', 'Comments']);
    expect(el.querySelector('.sum')!.textContent).toContain('Traveling with an infant');
    button('Copy flight summary')!.click();
    await settle();
    expect(writeText.mock.calls[0][0]).toContain('Comments: Traveling with an infant');
  });

  it('summary text includes comments only when entered', () => {
    const base = {
      airline: 'A',
      flightNumber: 'B1',
      arrivalDate: '2099-01-15',
      arrivalTime: '09:05',
      numOfGuests: 1,
    };
    expect(summaryText(base)).not.toContain('Comments');
    expect(summaryText({ ...base, comments: 'Infant' })).toContain('Comments: Infant');
  });

  describe('uncertain', () => {
    beforeEach(async () => {
      await create();
      await toReview();
      await confirm();
      await answer('', 503);
    });

    it('says it could not confirm, keeps the details, states the duplicate risk', () => {
      expect(headingText()).toBe("We couldn't confirm that your details were received.");
      expect(document.activeElement).toBe(heading());
      expect(live()).toBe(headingText());
      expect(steps()).not.toBeNull();
      expect(rows()).toEqual(['Airline', 'Flight number', 'Arrival', 'Travelers']);
      expect(el.querySelector('.duplicate-risk')!.textContent).toBe(
        'If you try again, your details may be sent twice.',
      );
      expect(button('Review and try again')!.className).toContain('secondary');
      expect(el.textContent).not.toMatch(/all set|received your/i);
    });

    it('Review and try again returns to review with a duplicate warning and sends nothing until confirmed', async () => {
      button('Review and try again')!.click();
      await settle();
      http.expectNone(CHALLENGE_URL);
      expect(headingText()).toBe('Review your flight details');
      expect(document.activeElement).toBe(heading());
      expect(el.querySelector('.lead')!.textContent).toContain(
        "You've already tried to send your details once.",
      );
      expect(el.querySelector('.alert.warning')!.textContent).toContain(
        'your details may be sent twice',
      );
      expect(el.querySelector('.rows')!.textContent).toContain('American Airlines');

      await confirm();
      await answer('true');
      expect(headingText()).toBe('Flight details received');
    });
  });

  describe('not accepted and failed keep every entry for editing', () => {
    it.each([
      ['2xx false', 'false', 200, 'Your details were not accepted', false],
      ['400', '', 400, "We couldn't complete your submission", true],
      ['422', '', 422, "We couldn't complete your submission", true],
    ])('%s', async (_, body, status, text, mayBeRecorded) => {
      await create();
      await toReview();
      await confirm();
      await answer(body, status);

      expect(headingText()).toBe(text);
      expect(document.activeElement).toBe(heading());
      expect(steps()).not.toBeNull();
      expect(el.textContent).not.toMatch(/\b(400|422)\b|error \d/); // no codes in guest copy
      expect(el.textContent).not.toMatch(/nothing was (sent|saved)/i);

      button('Edit details')!.click();
      await settle();
      expect(headingText()).toBe('Your arrival flight');
      expect(field('airline').value).toBe('American Airlines');
      expect(field('flightNumber').value).toBe('aa1234');

      // A 400/422 may have been recorded, so the retry review acknowledges the earlier attempt.
      // `false` answered "not accepted": review is the normal one.
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await settle();
      const lead = el.querySelector('.lead')!.textContent!;
      const warning = el.querySelector('.alert.warning')?.textContent ?? '';
      if (mayBeRecorded) {
        expect(lead).toContain("You've already tried");
        expect(warning).toContain('may be sent twice');
      } else {
        expect(lead).toContain('Check that these details match your booking.');
        expect(warning).toBe('');
      }
    });
  });

  it('offline: nothing sent, entries kept, Review and try again returns to review without sending', async () => {
    await create();
    await toReview();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await confirm();

    http.expectNone(CHALLENGE_URL);
    expect(headingText()).toBe('You appear to be offline');
    expect(el.textContent).toContain('Nothing was sent.');
    expect(steps()).not.toBeNull();

    button('Review and try again')!.click();
    await settle();
    http.expectNone(CHALLENGE_URL);
    expect(headingText()).toBe('Review your flight details');
    expect(el.querySelector('.alert.warning')).toBeNull(); // nothing was sent, so no duplicate risk
    expect(el.querySelector('.lead')!.textContent).toContain(
      'Check that these details match your booking',
    );
  });

  const NOT_FOR_GUESTS = /isn't something you can fix|set ?up|token|HTTP|error \d|\b(401|403)\b/i;

  it('no token in the build: service problem, nothing sent, no steps, no retry', async () => {
    await create({ token: '' });
    await toReview();
    await confirm();
    http.expectNone(CHALLENGE_URL);
    expect(headingText()).toBe("Submissions aren't available right now");
    expect(el.textContent).toContain('This is a problem on our side');
    expect(el.textContent).not.toMatch(NOT_FOR_GUESTS);
    expect(steps()).toBeNull();
    // Next step: give the representative the details; nothing to retry.
    expect(rows()).toEqual(['Airline', 'Flight number', 'Arrival', 'Travelers']);
    expect([...el.querySelectorAll('button')].map((b) => b.textContent!.trim())).toEqual([
      'Copy flight summary',
    ]);
  });

  it.each([401, 403])(
    '%i: service problem that neither blames the guest nor claims nothing was processed',
    async (status) => {
      await create();
      await toReview();
      await confirm();
      await answer('', status);
      expect(headingText()).toBe("There's a problem with our service");
      expect(el.textContent).toContain("This isn't caused by anything you entered.");
      expect(el.textContent).not.toMatch(/nothing was sent/i);
      expect(el.textContent).not.toMatch(NOT_FOR_GUESTS);
      expect(steps()).toBeNull();
      expect(el.textContent).toContain('share the details below');
      expect(rows()).toEqual(['Airline', 'Flight number', 'Arrival', 'Travelers']);
      expect(button('Copy flight summary')).toBeDefined();
    },
  );

  describe('after a refresh', () => {
    it('submitted: Already submitted with the time and its own Sign out, no form, no copy button', async () => {
      const at = new Date(2026, 11, 22, 14, 41).toISOString();
      await create({ marker: { uid: 'uid-1', status: 'submitted', at } });
      expect(headingText()).toBe('Already submitted');
      expect(el.textContent).toContain('Submitted Tue, Dec 22 at 2:41 PM');
      expect(title()).toBe('Already submitted – Flight Arrival Details');
      expect(el.querySelector('form')).toBeNull();
      expect(button('Copy flight summary')).toBeUndefined();

      button('Sign out')!.click();
      await settle();
      expect(fake.signOutCalls).toBe(1);
      expect(TestBed.inject(Router).url).toBe('/sign-in');
    });

    // A reload is a new page and app: reset TestBed, keep sessionStorage.
    const reload = async () => {
      TestBed.resetTestingModule();
      await create();
    };

    it('full flow: refresh while sending → uncertain → re-enter → review keeps the duplicate warning', async () => {
      await create();
      await toReview();
      await confirm();
      http.expectOne(CHALLENGE_URL); // still waiting when the guest reloads

      await reload();
      expect(headingText()).toBe("We couldn't confirm that your details were received.");
      expect(el.querySelector('.sum')).toBeNull(); // no details survive a reload
      expect(el.querySelector('.duplicate-risk')!.textContent).toContain('may be sent twice');
      expect(button('Review and try again')).toBeUndefined(); // there is nothing to review

      button('Enter your details again')!.click();
      await settle();
      expect(headingText()).toBe('Your arrival flight'); // never an empty review
      expect(field('airline').value).toBe('');
      http.expectNone(CHALLENGE_URL);

      await toReview(); // a complete, valid entry is needed again
      const warning = () => el.querySelector('.alert.warning')?.textContent ?? '';
      expect(warning()).toContain('Your earlier attempt may have been received');
      expect(warning()).toContain('your details may be sent twice');
      expect(el.querySelector('.lead')!.textContent).toContain("You've already tried");

      button('Back to flight details')!.click(); // still there after another trip through the form
      await settle();
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await settle();
      expect(warning()).toContain('may have been received');

      await reload(); // a second reload before sending again: still uncertain, never the form
      expect(headingText()).toBe("We couldn't confirm that your details were received.");
      button('Enter your details again')!.click();
      await settle();
      await toReview();
      expect(warning()).toContain('may have been received');

      await confirm();
      await answer('true');
      expect(headingText()).toBe('Flight details received');
      await reload();
      expect(headingText()).toBe('Already submitted');
    });

    describe('blocked or full sessionStorage: no protection is claimed', () => {
      beforeEach(() => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
          throw new DOMException('blocked', 'SecurityError');
        });
      });

      it('after a success, a reload shows the form, never a false "Already submitted"', async () => {
        await create();
        await toReview();
        await confirm();
        await answer('true');
        expect(headingText()).toBe('Flight details received');

        await reload();
        expect(headingText()).toBe('Your arrival flight');
        expect(el.textContent).not.toMatch(/already submitted|all set/i);
      });

      it('an uncertain outcome still states the duplicate risk before the guest can reload', async () => {
        await create();
        await toReview();
        await confirm();
        await answer('', 503);
        expect(el.querySelector('.duplicate-risk')!.textContent).toContain('may be sent twice');
        button('Review and try again')!.click();
        await settle();
        expect(el.querySelector('.alert.warning')!.textContent).toContain('may be sent twice');
      });
    });

    it("another user's marker is ignored", async () => {
      await create({ marker: { uid: 'uid-2', status: 'submitted', at: new Date().toISOString() } });
      expect(headingText()).toBe('Your arrival flight');
    });

    it('a rejection, then a reload: the empty form, and review has no duplicate warning', async () => {
      await create();
      await toReview();
      await confirm();
      await answer('false');
      expect(headingText()).toBe('Your details were not accepted');

      await reload();
      expect(headingText()).toBe('Your arrival flight');
      expect(field('airline').value).toBe('');
      await toReview();
      expect(el.querySelector('.alert.warning')).toBeNull();
    });

    it('an uncertain attempt, then a rejection: the warning stays, and a reload shows not confirmed', async () => {
      await create();
      await toReview();
      await confirm();
      await answer('', 500);
      button('Review and try again')!.click();
      await settle();
      await confirm();
      await answer('false');
      expect(headingText()).toBe('Your details were not accepted');

      button('Edit details')!.click();
      await settle();
      el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await settle();
      expect(el.querySelector('.alert.warning')!.textContent).toContain(
        'Your earlier attempt may have been received',
      );

      await reload();
      expect(headingText()).toBe("We couldn't confirm that your details were received.");
    });
  });

  it.each([
    ['signs out', null],
    ['changes user', 'uid-2'],
  ])('if auth %s while sending, the page leaves and shows no outcome', async (_, uid) => {
    await create();
    await toReview();
    await confirm();
    fake.emit(uid);
    await answer('true');
    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(el.textContent).not.toContain('Flight details received');
    expect(sessionStorage.getItem(MARKER_KEY)).toBeNull();
  });

  describe('browser Back and Forward around sending', () => {
    const location = () => TestBed.inject(Location);

    it('after success, Back and Forward keep the success screen: nothing to send again', async () => {
      await create();
      await toReview();
      await confirm();
      await answer('true');
      expect(headingText()).toBe('Flight details received');
      location().back();
      await settle();
      expect(headingText()).toBe('Flight details received');
      location().forward();
      await settle();
      expect(headingText()).toBe('Flight details received');
      http.expectNone(CHALLENGE_URL);
    });

    it('Back while sending changes nothing, and only one request is sent', async () => {
      await create();
      await toReview();
      await confirm();
      location().back();
      await settle();
      expect(headingText()).toBe('Review your flight details');
      await answer('false');
      expect(headingText()).toBe('Your details were not accepted');
      http.expectNone(CHALLENGE_URL);
    });

    it('after a rejection, Back shows the form; Forward shows review without the earlier-attempt warning', async () => {
      await create();
      await toReview();
      await confirm();
      await answer('false');
      location().back();
      await settle();
      expect(headingText()).toBe('Your arrival flight');
      expect(field('airline').value).toBe('American Airlines');
      location().forward();
      await settle();
      expect(headingText()).toBe('Review your flight details');
      expect(el.querySelector('.alert.warning')).toBeNull();
      http.expectNone(CHALLENGE_URL);
    });
  });
});
