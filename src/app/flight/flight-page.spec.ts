import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { FakeAuthBackend } from '../../testing/fake-auth-backend';
import { AUTH_BACKEND } from '../auth/auth-backend';
import { AuthService } from '../auth/auth.service';
import { FLIGHT_TITLE, FlightPage, REVIEW_TITLE } from './flight-page';

describe('FlightPage', () => {
  let fixture: ComponentFixture<FlightPage>;
  let el: HTMLElement;

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  const field = (id: string) => el.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)!;
  const type = (id: string, value: string) => {
    field(id).value = value;
    field(id).dispatchEvent(new Event('input'));
  };
  const leave = (id: string) => {
    field(id).dispatchEvent(new Event('blur')); // marks the control touched
    field(id).dispatchEvent(new FocusEvent('focusout', { bubbles: true })); // real browsers fire both
  };
  const summaryLinks = () =>
    [...el.querySelectorAll('[aria-labelledby=error-summary-title] a')].map((a) =>
      a.textContent!.trim(),
    );
  const errorText = (id: string) => el.querySelector(`#${id}-error`)?.textContent?.trim() ?? null;
  const button = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const continueButton = () => el.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const title = () => TestBed.inject(Title).getTitle();
  const heading = () => el.querySelector('h1')!;
  const fillValid = () => {
    type('airline', '  American Airlines ');
    type('flightNumber', ' aa  1234 ');
    type('arrivalDate', '2099-01-15');
    type('arrivalTime', '14:30');
    type('numOfGuests', ' 02 ');
  };
  const summaryRows = () =>
    [...el.querySelectorAll('.sum > div')].map((row) => [
      row.querySelector('dt')!.textContent!.trim(),
      row.querySelector('dd')!.textContent!.replace(/\s+/g, ' ').trim(),
    ]);

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2098, 5, 1, 12) }); // "today" = 2098-06-01
    const fake = new FakeAuthBackend();
    fake.becomeReady('uid-1');
    TestBed.configureTestingModule({
      providers: [
        { provide: AUTH_BACKEND, useValue: fake },
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    await TestBed.inject(AuthService).whenReady();
    fixture = TestBed.createComponent(FlightPage);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });
  afterEach(() => vi.useRealTimers());

  it('shows every field with its hint linked by aria-describedby', () => {
    for (const id of [
      'airline',
      'flightNumber',
      'arrivalDate',
      'arrivalTime',
      'numOfGuests',
      'comments',
    ])
      expect(field(id).getAttribute('aria-describedby'), id).toBe(`${id}-hint`);
    expect(el.querySelector('#arrivalDate-hint')!.textContent).toContain(
      'On an overnight flight, this may be the day after you leave.',
    );
    expect(field('numOfGuests').getAttribute('inputmode')).toBe('numeric');
    expect(el.querySelector('aside')!.textContent).toContain('Where to find this');
  });

  it('narrow screens get the booking guide as a collapsed section before the first field', () => {
    const guide = el.querySelector<HTMLDetailsElement>('details.guide')!;
    expect(guide.open).toBe(false);
    expect(guide.querySelector('summary')!.textContent).toContain('Where to find these details');
    expect(
      guide.compareDocumentPosition(field('airline')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // same content as the wide-screen side panel
    expect(guide.querySelector('ul')!.textContent).toBe(el.querySelector('aside ul')!.textContent);
    expect(guide.textContent).toContain('scheduled arrival time on your booking');
  });

  it('empty date and time controls are marked empty until the form has a value (Safari shows nothing then)', async () => {
    expect(field('arrivalDate').classList).toContain('empty');
    expect(field('arrivalTime').classList).toContain('empty');
    type('arrivalDate', '2099-01-15');
    type('arrivalTime', '14:30');
    await settle();
    expect(field('arrivalDate').classList).not.toContain('empty');
    expect(field('arrivalTime').classList).not.toContain('empty');
    type('arrivalDate', '');
    await settle();
    expect(field('arrivalDate').classList).toContain('empty');
  });

  it('arrival time hint asks for the scheduled time in destination local time', () => {
    expect(el.querySelector('#arrivalTime-hint')!.textContent!.replace(/\s+/g, ' ').trim()).toBe(
      'The scheduled arrival time on your booking, in local time at the airport where you land',
    );
  });

  it('past dates stay selectable: no min or max on the date input, and a past date only warns', async () => {
    expect(field('arrivalDate').hasAttribute('min')).toBe(false);
    expect(field('arrivalDate').hasAttribute('max')).toBe(false);
    fillValid();
    type('arrivalDate', '2000-01-01');
    continueButton().click();
    await settle();
    expect(heading().textContent).toBe('Check your details');
    expect(el.querySelector('.review-warning')!.textContent).toContain('in the past');
  });

  it('empty Continue: lists every error in order, focuses the summary, prefixes the title, stays on the form', async () => {
    continueButton().click();
    await settle();

    const summary = el.querySelector<HTMLElement>('[aria-labelledby=error-summary-title]')!;
    expect([...summary.querySelectorAll('a')].map((a) => a.textContent!.trim())).toEqual([
      'Enter the airline',
      'Enter your flight number',
      'Enter your arrival date',
      'Enter your arrival time',
      'Enter the number of people',
    ]);
    expect(document.activeElement).toBe(summary);
    expect(title()).toBe(`Error: ${FLIGHT_TITLE}`);
    expect(heading().textContent).toBe('Your arrival flight');
    expect(field('flightNumber').getAttribute('aria-invalid')).toBe('true');
    expect(field('flightNumber').getAttribute('aria-describedby')).toBe(
      'flightNumber-hint flightNumber-error',
    );
    expect(el.querySelector('#flightNumber-error')!.textContent).toContain(
      'Enter your flight number',
    );
  });

  it('error summary links move focus to the field without leaving the page', async () => {
    continueButton().click();
    await settle();
    const link = el.querySelector<HTMLAnchorElement>('[aria-labelledby=error-summary-title] a')!;
    const click = new MouseEvent('click', { cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(field('airline'));
  });

  describe('airline suggestions (Angular Aria combobox)', () => {
    const options = () =>
      [...el.querySelectorAll('[role=option]')].map((o) =>
        o.textContent!.replace(/\s+/g, ' ').trim(),
      );
    const key = (k: string) => {
      const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
      field('airline').dispatchEvent(event);
      return event;
    };

    it('is an ARIA combobox that keeps its label, hint and error wiring', async () => {
      const input = field('airline');
      expect(input.getAttribute('role')).toBe('combobox');
      expect(input.getAttribute('aria-describedby')).toBe('airline-hint');
      expect(input.getAttribute('aria-expanded')).toBe('false');
      expect(el.querySelector('label[for=airline]')).not.toBeNull();
      continueButton().click();
      await settle();
      expect(input.getAttribute('aria-describedby')).toBe('airline-hint airline-error');
      expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    it('typing a code lists that airline first, with name and code on one row; nothing unrelated', async () => {
      type('airline', 'aa');
      await settle();
      expect(field('airline').getAttribute('aria-expanded')).toBe('true');
      expect(options()).toEqual(['American Airlines, code AA']);
      type('airline', 'air');
      await settle();
      expect(options()[0]).toBe('Air Canada, code AC');
      expect(options().some((o) => o.startsWith('American'))).toBe(false); // "Airlines" is not searched
    });

    it('arrow keys and Enter pick a suggestion without submitting the form', async () => {
      let submitted = false;
      el.querySelector('form')!.addEventListener('submit', () => (submitted = true));
      type('airline', 'del');
      await settle();
      key('ArrowDown');
      await settle();
      const enter = key('Enter');
      await settle();
      expect(enter.defaultPrevented).toBe(true); // the form's Continue does not run
      expect(field('airline').value).toBe('Delta Air Lines');
      expect(submitted).toBe(false);
      expect(heading().textContent).toBe('Your arrival flight');
      expect(field('airline').getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(field('airline'));
    });

    it('a click or tap on a suggestion fills in the full name', async () => {
      type('airline', 'jet');
      await settle();
      (el.querySelector('[role=option]') as HTMLElement).click();
      await settle();
      expect(field('airline').value).toBe('JetBlue');
      expect(field('airline').getAttribute('aria-expanded')).toBe('false');
    });

    it('Escape closes the list and keeps what was typed', async () => {
      type('airline', 'uni');
      await settle();
      key('Escape');
      await settle();
      expect(field('airline').getAttribute('aria-expanded')).toBe('false');
      expect(field('airline').value).toBe('uni');
    });

    it('the list fits above the phone keyboard and refits when the visible area changes', async () => {
      const view = Object.assign(new EventTarget(), { height: 600, offsetTop: 0 });
      vi.stubGlobal('visualViewport', view);
      vi.spyOn(field('airline'), 'getBoundingClientRect').mockReturnValue({
        bottom: 300,
      } as DOMRect);
      try {
        type('airline', 'air');
        await settle();
        const list = el.querySelector<HTMLElement>('[role=listbox]')!;
        expect(list.style.maxHeight).toBe('264px'); // plenty of room: about 5½ rows
        view.height = 400; // keyboard opens: 400 − 300 − 16 margin
        view.dispatchEvent(new Event('resize'));
        expect(list.style.maxHeight).toBe('140px'); // never under 3 rows; the page scrolls instead
        view.height = 500;
        view.dispatchEvent(new Event('resize'));
        expect(list.style.maxHeight).toBe('184px');
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('the highlighted suggestion is scrolled into view as the arrow keys move', async () => {
      const scrolled: Element[] = [];
      const proto = Element.prototype as Partial<Element>;
      proto.scrollIntoView = function (this: Element) {
        scrolled.push(this);
      };
      try {
        type('airline', 'air');
        await settle();
        key('ArrowDown');
        key('ArrowDown');
        await settle();
        const active = el.querySelector('[role=option][data-active=true]')!;
        expect(active.textContent).toContain('Air India'); // third of Canada, France, India…
        expect(scrolled.at(-1)).toBe(active);
      } finally {
        delete proto.scrollIntoView;
      }
    });

    it('free text: an unlisted airline shows no list, Enter is not blocked, and review shows it exactly', async () => {
      fillValid();
      type('airline', 'Island Hopper Air');
      type('flightNumber', 'IH12');
      await settle();
      expect(options()).toEqual([]);
      expect(key('Enter').defaultPrevented).toBe(false); // Enter can still submit the form
      continueButton().click();
      await settle();
      expect(summaryRows()[0]).toEqual(['Airline', 'Island Hopper Air']);
    });

    it('one source of truth: Edit details puts the form value back in the input', async () => {
      fillValid();
      continueButton().click();
      await settle();
      button('Edit details').click();
      await settle();
      expect(field('airline').value).toBe('  American Airlines ');
    });
  });

  it('airline mismatch: one warning under both fields once both are left, never blocks, repeats on review', async () => {
    fillValid();
    type('airline', 'delta airlines');
    leave('flightNumber');
    await settle();
    expect(el.querySelector('#match-warning')).toBeNull(); // the airline has not been left yet

    leave('airline');
    await settle();
    const warning = el.querySelector('#match-warning')!;
    expect(warning.textContent).toContain('AA usually belongs to American Airlines.');
    expect(warning.closest('.field')).toBeNull(); // below the pair, not inside one field
    expect(el.querySelector('#flightNumber-warning')).toBeNull();
    expect(field('airline').getAttribute('aria-describedby')).toBe('airline-hint match-warning');
    expect(field('flightNumber').getAttribute('aria-describedby')).toBe(
      'flightNumber-hint match-warning',
    );

    type('airline', 'American');
    await settle();
    expect(el.querySelector('#match-warning')).toBeNull(); // recovers as soon as they match
    type('airline', 'Delta');

    continueButton().click();
    await settle();
    expect(heading().textContent).toBe('Check your details');
    expect(el.querySelector('.review-warning')!.textContent).toContain(
      'If your booking shows both, you can continue.',
    );
  });

  it('a warning shows after leaving the field and does not block Continue', async () => {
    fillValid();
    type('arrivalDate', '2098-05-01'); // before "today"
    await settle();
    expect(el.querySelector('#arrivalDate-warning')).toBeNull(); // not while still typing

    leave('arrivalDate');
    await settle();
    expect(el.querySelector('#arrivalDate-warning')!.textContent).toContain(
      'This date is in the past. Check your arrival date.',
    );
    expect(field('arrivalDate').getAttribute('aria-describedby')).toBe(
      'arrivalDate-hint arrivalDate-warning',
    );

    continueButton().click();
    await settle();
    expect(heading().textContent).toBe('Check your details');
    expect(el.querySelector('.review-warning')!.textContent).toContain('This date is in the past.');
  });

  it('valid Continue: the review shows the normalized values that will be sent and takes focus', async () => {
    fillValid();
    continueButton().click();
    await settle();

    expect(heading().textContent).toBe('Check your details');
    expect(document.activeElement).toBe(heading());
    expect(title()).toBe(REVIEW_TITLE);
    expect(summaryRows()).toEqual([
      ['Airline', 'American Airlines'],
      ['Flight number', 'AA 1234'],
      ['Arrival', 'Thursday, January 15, 2099 2:30 PM local time'],
      ['People', '2'],
      ['Comments', 'Not provided'],
    ]);
    expect(el.querySelector('.review-warning')).toBeNull();
  });

  it('Edit details returns to the form with every entry kept and focus on the heading', async () => {
    fillValid();
    type('comments', 'Traveling with an infant');
    continueButton().click();
    await settle();
    expect(summaryRows().at(-1)).toEqual(['Comments', 'Traveling with an infant']);

    button('Edit details').click();
    await settle();
    expect(heading().textContent).toBe('Your arrival flight');
    expect(document.activeElement).toBe(heading());
    expect(title()).toBe(FLIGHT_TITLE);
    expect(field('airline').value).toBe('  American Airlines ');
    expect(field('flightNumber').value).toBe(' aa  1234 ');
    expect(field('arrivalDate').value).toBe('2099-01-15');
    expect(field('arrivalTime').value).toBe('14:30');
    expect(field('numOfGuests').value).toBe(' 02 ');
    expect(field('comments').value).toBe('Traveling with an infant');
  });

  it('an invalid value never reaches the review', async () => {
    fillValid();
    type('numOfGuests', '1.5');
    continueButton().click();
    await settle();
    expect(heading().textContent).toBe('Your arrival flight');
    expect(el.querySelector('.sum')).toBeNull();
    expect(el.querySelector('#numOfGuests-error')!.textContent).toContain(
      'Number of people must be a whole number, like 2',
    );
  });

  describe('errors after the first Continue', () => {
    it('no validation before the first Continue, even after leaving a field with a bad value', async () => {
      type('numOfGuests', '1.5');
      leave('numOfGuests');
      await settle();
      expect(errorText('numOfGuests')).toBeNull();
      expect(el.querySelector('[aria-labelledby=error-summary-title]')).toBeNull();
      expect(field('numOfGuests').getAttribute('aria-invalid')).toBeNull();
    });

    it('a corrected field loses its error at once; the summary keeps only the remaining errors', async () => {
      continueButton().click();
      await settle();
      type('flightNumber', 'AA1234');
      await settle();
      expect(errorText('flightNumber')).toBeNull();
      expect(field('flightNumber').getAttribute('aria-invalid')).toBeNull();
      expect(field('flightNumber').getAttribute('aria-describedby')).toBe('flightNumber-hint');
      expect(summaryLinks()).toEqual([
        'Enter the airline',
        'Enter your arrival date',
        'Enter your arrival time',
        'Enter the number of people',
      ]);
    });

    it('a field still in error shows the message for its current value', async () => {
      continueButton().click();
      await settle();
      type('flightNumber', 'AA');
      await settle();
      expect(errorText('flightNumber')).toContain('Flight number must include at least one number');
    });

    it('a valid field made invalid shows its error only after the guest leaves it', async () => {
      fillValid();
      type('numOfGuests', '');
      continueButton().click(); // only "Enter the number of people"
      await settle();
      type('flightNumber', 'AA/1');
      await settle();
      expect(errorText('flightNumber')).toBeNull(); // not while typing

      leave('flightNumber');
      await settle();
      expect(errorText('flightNumber')).toContain(
        'Flight number must only include letters, numbers, spaces and hyphens',
      );
      expect(summaryLinks()).toContain(
        'Flight number must only include letters, numbers, spaces and hyphens',
      );
    });

    it('fixing an error reveals the soft warning for the new value', async () => {
      fillValid();
      type('numOfGuests', '0');
      continueButton().click();
      await settle();
      expect(errorText('numOfGuests')).toContain('Number of people must be 1 or more');

      type('numOfGuests', '12');
      await settle();
      expect(errorText('numOfGuests')).toBeNull();
      expect(el.querySelector('#numOfGuests-warning')!.textContent).toContain(
        "That's a large group. Check the number of people on this flight.",
      );
    });

    it('when every error is fixed the summary and the "Error:" title prefix go away', async () => {
      continueButton().click();
      await settle();
      expect(title()).toBe(`Error: ${FLIGHT_TITLE}`);
      fillValid();
      await settle();
      expect(el.querySelector('[aria-labelledby=error-summary-title]')).toBeNull();
      expect(el.querySelectorAll('.err')).toHaveLength(0);
      expect(title()).toBe(FLIGHT_TITLE);
    });
  });

  it('the comments counter appears from 900 characters and counts down to "too many"', async () => {
    type('comments', 'a'.repeat(899));
    await settle();
    expect(el.querySelector('#comments-counter')).toBeNull();

    type('comments', 'a'.repeat(952));
    await settle();
    expect(el.querySelector('#comments-counter')!.textContent).toBe('48 characters left');
    expect(field('comments').getAttribute('aria-describedby')).toBe(
      'comments-hint comments-counter',
    );

    type('comments', 'a'.repeat(1001));
    await settle();
    expect(el.querySelector('#comments-counter')!.textContent).toBe('1 character too many');

    type('comments', 'a'.repeat(3000));
    await settle();
    expect(el.querySelector('#comments-counter')!.textContent).toBe('2,000 characters too many');
  });
});
