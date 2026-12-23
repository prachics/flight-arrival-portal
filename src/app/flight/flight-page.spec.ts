import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Router, provideRouter } from '@angular/router';
import { FakeAuthBackend } from '../../testing/fake-auth-backend';
import { AUTH_BACKEND } from '../auth/auth-backend';
import { AuthService } from '../auth/auth.service';
import { FLIGHT_TITLE } from '../page-title';
import { UnsavedEntries } from '../unsaved-entries';
import { FlightPage, REVIEW_TITLE } from './flight-page';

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
    [...el.querySelectorAll('.rows > div')].map((row) => [
      row.querySelector('dt')!.textContent!.trim(),
      row.querySelector('dd:not(.change)')!.textContent!.replace(/\s+/g, ' ').trim(),
    ]);

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2098, 5, 1, 12) }); // "today" = 2098-06-01
    const fake = new FakeAuthBackend();
    fake.becomeReady('uid-1');
    TestBed.configureTestingModule({
      providers: [
        { provide: AUTH_BACKEND, useValue: fake },
        provideRouter([]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    await TestBed.inject(AuthService).whenReady();
    // As at app start: the router follows browser Back and Forward (review has its own entry).
    TestBed.inject(Router).initialNavigation();
    await new Promise((resolve) => setTimeout(resolve));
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
      'After an overnight flight, this may be the day after you leave.',
    );
    expect(field('numOfGuests').getAttribute('inputmode')).toBe('numeric');
  });

  it('one collapsed help card, above the form on every screen size', () => {
    const help = el.querySelectorAll<HTMLDetailsElement>('details.help-card');
    expect(help).toHaveLength(1);
    expect(help[0].open).toBe(false);
    expect(help[0].querySelector('summary')!.textContent).toContain(
      'Need help finding your flight details?',
    );
    expect(
      help[0].compareDocumentPosition(el.querySelector('form')!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(el.querySelector('aside')).toBeNull();
    // Only where to find the details: each rule is stated once, beside its field
    expect(help[0].textContent).toContain('booking confirmation email or app');
    for (const rule of ['connection', 'overnight', 'local time', 'scheduled', 'AA1234'])
      expect(help[0].textContent, rule).not.toContain(rule);
  });

  it('groups the fields under Flight information and Travelers headings', () => {
    expect([...el.querySelectorAll('form h2')].map((h) => h.textContent!.trim())).toEqual([
      'Flight information',
      'Travelers',
    ]);
    expect(el.querySelector('form .group-intro')!.textContent).toContain('enter the last flight');
  });

  it('starts at the heading: arriving from sign-in, focus is not left on the page body', async () => {
    await settle();
    expect(document.activeElement).toBe(heading());
    expect(heading().textContent).toBe('Your arrival flight');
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
      'The scheduled time, in local time where you land.',
    );
  });

  it('past dates: before yesterday is refused, yesterday only warns (the destination may be a day behind)', async () => {
    expect(field('arrivalDate').hasAttribute('min')).toBe(false); // the message explains, not the picker
    fillValid();
    type('arrivalDate', '2098-05-30'); // "today" is 2098-06-01
    continueButton().click();
    await settle();
    expect(summaryLinks()).toEqual(["Arrival date can't be in the past"]);

    type('arrivalDate', '2098-05-31');
    continueButton().click();
    await settle();
    expect(heading().textContent).toBe('Review your flight details');
    expect(el.querySelector('.rows .wmsg')!.textContent).toContain('in the past');
  });

  it('a listed airline typed loosely is sent, and shown in the form, by its listed name', async () => {
    fillValid();
    type('airline', 'delta airlines');
    continueButton().click();
    await settle();
    expect(summaryRows()[0]).toEqual(['Airline', 'Delta Air Lines']);
    button('Change airline').click();
    await settle();
    expect(field('airline').value).toBe('Delta Air Lines');
  });

  it('a number-only flight with a listed airline offers the code, and changes nothing until chosen', async () => {
    fillValid();
    type('airline', 'Delta Air Lines');
    type('flightNumber', '1234');
    leave('flightNumber');
    await settle();
    expect(field('flightNumber').value).toBe('1234');
    button('Use DL1234').click();
    await settle();
    expect(field('flightNumber').value).toBe('DL1234');
    expect(document.activeElement).toBe(field('flightNumber'));
    expect(el.querySelector('#flightNumber-warning')).toBeNull();

    type('airline', 'am'); // a code, or the start of "American": too ambiguous to offer one
    type('flightNumber', '1234');
    await settle();
    expect(el.querySelector('#flightNumber-warning')!.textContent).not.toContain('Use');

    type('airline', 'Synthetic Charter Air'); // unlisted: the warning, no offer
    type('flightNumber', '1234');
    await settle();
    expect(el.querySelector('#flightNumber-warning')!.textContent).not.toContain('Use');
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
      'Enter the number of travelers',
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
        // The first arrow key highlights the first suggestion, the second moves to the next one
        expect(active.textContent).toContain('Air France'); // second of Canada, France, India…
        expect(scrolled.at(-1)).toBe(active);
      } finally {
        delete proto.scrollIntoView;
      }
    });

    describe('manual selection: nothing is picked unless the guest chooses it', () => {
      const list = () => el.querySelector<HTMLElement>('[role=listbox]')!;
      const activeOption = () =>
        el.querySelector(`#${field('airline').getAttribute('aria-activedescendant')}`);

      it('a typed code still lists its airline first ("am" → Aeroméxico, then American)', async () => {
        type('airline', 'am');
        await settle();
        expect(options().slice(0, 2)).toEqual([
          'Aeroméxico, code AM',
          'American Airlines, code AA',
        ]);
      });

      it('before an arrow key, no suggestion is highlighted or announced', async () => {
        type('airline', 'am');
        await settle();
        expect(field('airline').getAttribute('aria-activedescendant')).toBeNull();
        expect(list().classList).not.toContain('navigated'); // the CSS shows no highlight
      });

      it('Enter before an arrow key keeps the typed text, closes the list and does not submit', async () => {
        let submitted = false;
        el.querySelector('form')!.addEventListener('submit', () => (submitted = true));
        type('airline', 'am');
        await settle();
        const enter = key('Enter');
        await settle();
        expect(enter.defaultPrevented).toBe(true);
        expect(field('airline').value).toBe('am');
        expect(field('airline').getAttribute('aria-expanded')).toBe('false');
        expect(submitted).toBe(false);
        expect(el.querySelector('[aria-labelledby=error-summary-title]')).toBeNull();
      });

      it('the first arrow key highlights and announces the first suggestion; Enter then picks it', async () => {
        type('airline', 'am');
        await settle();
        key('ArrowDown');
        await settle();
        expect(activeOption()?.textContent).toContain('Aeroméxico');
        expect(list().classList).toContain('navigated');
        key('Enter');
        await settle();
        expect(field('airline').value).toBe('Aeroméxico');
      });

      it('typing again hides the highlight until the next arrow key, which starts from the top', async () => {
        type('airline', 'a');
        await settle();
        key('ArrowDown');
        key('ArrowDown');
        await settle();
        type('airline', 'ai');
        await settle();
        expect(field('airline').getAttribute('aria-activedescendant')).toBeNull();
        key('ArrowDown');
        await settle();
        expect(activeOption()?.textContent).toContain(options()[0].split(',')[0]);
      });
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

    it('one source of truth: Back to flight details puts the form value back in the input', async () => {
      fillValid();
      continueButton().click();
      await settle();
      button('Back to flight details').click();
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
    expect(heading().textContent).toBe('Review your flight details');
    expect(el.querySelector('.rows .wmsg')!.textContent).toContain(
      'If your booking shows both, you can continue.',
    );
  });

  it('a warning shows after leaving the field and does not block Continue', async () => {
    fillValid();
    type('arrivalDate', '2098-05-31'); // the day before "today"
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
    expect(heading().textContent).toBe('Review your flight details');
    expect(el.querySelector('.rows .wmsg')!.textContent).toContain('This date is in the past.');
  });

  it('valid Continue: the review shows the normalized values that will be sent and takes focus', async () => {
    fillValid();
    continueButton().click();
    await settle();

    expect(heading().textContent).toBe('Review your flight details');
    expect(document.activeElement).toBe(heading());
    expect(title()).toBe(REVIEW_TITLE);
    expect(summaryRows()).toEqual([
      ['Airline', 'American Airlines'],
      ['Flight number', 'AA 1234'],
      ['Arrival date', 'Thursday, January 15, 2099'],
      ['Arrival time', '2:30 PM local time'],
      ['Travelers', '2 people'],
      ['Comments', 'Not provided'],
    ]);
    expect(el.querySelector('.rows .wmsg')).toBeNull();
  });

  it('Back to flight details returns to the form with every entry kept and focus on the heading', async () => {
    fillValid();
    type('comments', 'Traveling with an infant');
    continueButton().click();
    await settle();
    expect(summaryRows().at(-1)).toEqual(['Comments', 'Traveling with an infant']);

    button('Back to flight details').click();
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
      'Number of travelers must be a whole number, like 2',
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
        'Enter the number of travelers',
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
      continueButton().click(); // only "Enter the number of travelers"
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
      expect(errorText('numOfGuests')).toContain('Number of travelers must be 1 or more');

      type('numOfGuests', '12');
      await settle();
      expect(errorText('numOfGuests')).toBeNull();
      expect(el.querySelector('#numOfGuests-warning')!.textContent).toContain(
        "That's a large group. Check the number of travelers on this flight.",
      );
    });

    it('when every error is fixed: no error is left on screen, the box says what to do next', async () => {
      continueButton().click();
      await settle();
      expect(title()).toBe(`Error: ${FLIGHT_TITLE}`);
      fillValid();
      await settle();
      expect(el.querySelector('[aria-labelledby=error-summary-title]')).toBeNull();
      expect(el.querySelectorAll('.err')).toHaveLength(0);
      expect(el.querySelector('.alert.error')).toBeNull();
      expect(el.querySelector('.alert.ok')!.textContent!.trim()).toBe(
        'Select Review flight details to check them.',
      );
      expect(title()).toBe(FLIGHT_TITLE);
    });

    it('the summary and the form card keep their heights while errors are fixed, so nothing moves', async () => {
      // jsdom has no layout: stand in for the heights measured after Continue
      const height = vi
        .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return this.classList.contains('card') ? 1200 : 180;
        });
      try {
        continueButton().click();
        await settle();
        const box = () => el.querySelector<HTMLElement>('.summary-space')!;
        const card = () => el.querySelector<HTMLElement>('.card')!;
        expect(box().style.minHeight).toBe('180px');
        expect(card().style.minHeight).toBe('1200px');
        type('airline', 'Delta Air Lines');
        await settle();
        expect(summaryLinks()).not.toContain('Enter the airline');
        expect(errorText('airline')).toBeNull();
        expect(box().style.minHeight).toBe('180px');
        expect(card().style.minHeight).toBe('1200px');
      } finally {
        height.mockRestore();
      }
    });

    describe('every error fixed: the held summary space', () => {
      let scrollY: ReturnType<typeof vi.spyOn>;
      let scrollBy: ReturnType<typeof vi.spyOn>;
      beforeEach(async () => {
        // jsdom has no layout: summary 180 px, and the field 126 px higher once the space goes
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(180);
        const space = () => el.querySelector<HTMLElement>('.summary-space');
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
          () => ({ top: space()?.style.minHeight ? 300 : 174 }) as DOMRect,
        );
        scrollY = vi.spyOn(window, 'scrollY', 'get');
        scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
        continueButton().click();
        await settle();
      });
      afterEach(() => vi.restoreAllMocks());
      const space = () => el.querySelector<HTMLElement>('.summary-space')!;
      const fixLast = async () => {
        fillValid();
        field('numOfGuests').focus();
        await settle();
      };

      it('is given back when the page can scroll up by as much, keeping the field in place', async () => {
        scrollY.mockReturnValue(500);
        await fixLast();
        expect(scrollBy).toHaveBeenCalledExactlyOnceWith(0, -126);
        expect(space().style.minHeight).toBe('0px');
        expect(el.querySelector('.alert.ok')).not.toBeNull();
      });

      it('stays, blank, until the next Continue when the page cannot scroll that far', async () => {
        scrollY.mockReturnValue(100);
        await fixLast();
        expect(scrollBy).not.toHaveBeenCalled();
        expect(space().style.minHeight).toBe('180px');
      });

      it('is not touched while any error is left', async () => {
        scrollY.mockReturnValue(500);
        type('airline', 'Delta Air Lines');
        await settle();
        expect(scrollBy).not.toHaveBeenCalled();
        expect(space().style.minHeight).toBe('180px');
      });
    });

    it('the next Continue measures the summary again, and a valid Continue closes it', async () => {
      continueButton().click();
      await settle();
      fillValid();
      continueButton().click();
      await settle();
      expect(heading().textContent).toBe('Review your flight details');
      button('Back to flight details').click();
      await settle();
      expect(el.querySelector('.alert')).toBeNull();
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

  describe('travelers stepper', () => {
    const add = () => el.querySelector<HTMLButtonElement>('[aria-label="Add a traveler"]')!;
    const remove = () => el.querySelector<HTMLButtonElement>('[aria-label="Remove a traveler"]')!;
    const live = () => el.querySelector('[aria-live=polite]')!.textContent!.trim();

    it('empty: + gives 1, − does nothing; the box stays editable', async () => {
      expect(remove().getAttribute('aria-disabled')).toBe('true');
      expect(add().hasAttribute('aria-disabled')).toBe(false);
      remove().click();
      await settle();
      expect(field('numOfGuests').value).toBe('');
      add().click();
      await settle();
      expect(field('numOfGuests').value).toBe('1');
      expect(live()).toBe('1 traveler');
      expect(remove().getAttribute('aria-disabled')).toBe('true'); // never below 1
    });

    it('counts up and down from a typed number, with no maximum', async () => {
      type('numOfGuests', ' 02 ');
      await settle();
      add().click();
      await settle();
      expect(field('numOfGuests').value).toBe('3');
      expect(live()).toBe('3 travelers');
      type('numOfGuests', '99');
      add().click();
      await settle();
      expect(field('numOfGuests').value).toBe('100');
      remove().click();
      await settle();
      expect(field('numOfGuests').value).toBe('99');
    });

    it('leaves text it cannot count alone, so the guest sees and fixes it', async () => {
      type('numOfGuests', 'two');
      await settle();
      add().click();
      remove().click();
      await settle();
      expect(field('numOfGuests').value).toBe('two');
      expect(add().getAttribute('aria-disabled')).toBe('true');
    });

    it('a press marks the field as used, so a large group warns at once', async () => {
      type('numOfGuests', '10');
      add().click();
      await settle();
      expect(el.querySelector('#numOfGuests-warning')?.textContent).toContain('large group');
    });
  });

  it('tells the header when signing out would clear entries: typed values or review', async () => {
    const entries = TestBed.inject(UnsavedEntries);
    expect(entries.present()).toBe(false);
    type('comments', '   ');
    await settle();
    expect(entries.present()).toBe(false); // blank is nothing to lose
    type('airline', 'Delta');
    await settle();
    expect(entries.present()).toBe(true);
    fillValid();
    continueButton().click();
    await settle();
    expect(heading().textContent).toBe('Review your flight details');
    expect(entries.present()).toBe(true);
    fixture.destroy();
    expect(entries.present()).toBe(false);
  });

  describe('review: its own history entry, Change buttons, warnings under their rows', () => {
    const location = () => TestBed.inject(Location);
    const toReview = async () => {
      fillValid();
      continueButton().click();
      await settle();
      expect(heading().textContent).toBe('Review your flight details');
    };

    it('opening review adds ?step=review; browser Back shows the form with every entry kept', async () => {
      await toReview();
      expect(location().path()).toBe('/?step=review');
      location().back();
      await settle();
      expect(heading().textContent).toBe('Your arrival flight');
      expect(document.activeElement).toBe(heading());
      expect(title()).toBe(FLIGHT_TITLE);
      expect(field('flightNumber').value).toBe(' aa  1234 ');
    });

    it('keeps other query parameters (uat ?mock=) on review and after Back', async () => {
      await TestBed.inject(Router).navigateByUrl('/?mock=reject');
      await toReview();
      expect(location().path()).toBe('/?mock=reject&step=review');
      location().back();
      await settle();
      expect(location().path()).toBe('/?mock=reject');
      expect(heading().textContent).toBe('Your arrival flight');
    });

    it('Forward shows review again from the current values', async () => {
      await toReview();
      location().back();
      await settle();
      type('flightNumber', 'AA 99');
      location().forward();
      await settle();
      expect(heading().textContent).toBe('Review your flight details');
      expect(summaryRows()[1]).toEqual(['Flight number', 'AA 99']);
      expect(title()).toBe(REVIEW_TITLE);
    });

    it('Forward after a field became invalid: the form, with its error summary', async () => {
      await toReview();
      location().back();
      await settle();
      type('arrivalTime', '');
      location().forward();
      await settle();
      expect(heading().textContent).toBe('Your arrival flight');
      expect(summaryLinks()).toEqual(['Enter your arrival time']);
    });

    it('Back to flight details goes back through history, so Forward returns to review', async () => {
      await toReview();
      button('Back to flight details').click();
      await settle();
      expect(location().path()).toBe('/');
      expect(heading().textContent).toBe('Your arrival flight');
    });

    it('each Change button names its field and returns to it, with the entries kept', async () => {
      await toReview();
      const changes = [...el.querySelectorAll('.rows .change button')].map((b) =>
        b.textContent!.replace(/\s+/g, ' ').trim(),
      );
      expect(changes).toEqual([
        'Change airline',
        'Change flight number',
        'Change arrival date',
        'Change arrival time',
        'Change travelers',
        'Change comments',
      ]);
      button('Change flight number').click();
      await settle();
      expect(heading().textContent).toBe('Your arrival flight');
      expect(document.activeElement).toBe(field('flightNumber'));
      type('flightNumber', 'AA 77');
      continueButton().click();
      await settle();
      expect(summaryRows()[1]).toEqual(['Flight number', 'AA 77']);
    });

    it('each warning sits under its own row; the airline mismatch under the flight number', async () => {
      fillValid();
      type('airline', 'Delta');
      type('arrivalDate', '2098-05-31');
      type('numOfGuests', '14');
      continueButton().click();
      await settle();
      const warningsIn = (label: string) =>
        [...el.querySelectorAll('.rows > div')]
          .find((row) => row.querySelector('dt')!.textContent!.trim() === label)!
          .querySelectorAll('.wmsg').length;
      expect(warningsIn('Airline')).toBe(0);
      expect(warningsIn('Flight number')).toBe(1);
      expect(warningsIn('Arrival date')).toBe(1);
      expect(warningsIn('Travelers')).toBe(1);
      expect(el.querySelectorAll('.rows .wmsg')).toHaveLength(3); // each once
    });
  });
});
