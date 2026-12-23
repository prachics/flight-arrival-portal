import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Location, NgTemplateOutlet } from '@angular/common';
import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { map, skip } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { FLIGHT_TITLE, pageTitle } from '../page-title';
import { UnsavedEntries } from '../unsaved-entries';
import { FlightInfoPayload, toPayload } from './flight-payload';
import {
  FieldMessage,
  FlightField,
  LIMITS,
  airlineMismatch,
  flightErrors,
  flightWarnings,
  formatArrivalDate,
  formatArrivalTime,
  localToday,
  normalizeFlightNumber,
} from './flight-rules';
import { environment } from '../../environments/environment';
import { airlineByName, searchAirlines } from './airlines';
import { FlightSubmission, readMarker } from './flight-submission';

/**
 * Room for the airline list between the input and the bottom of what the guest can see (above the
 * phone keyboard): at most about 5½ rows, at least 3, in which case the page scrolls to show it.
 */
function fitBelow(list: HTMLElement, input: HTMLElement): void {
  const view = window.visualViewport;
  const visibleBottom = view ? view.offsetTop + view.height : window.innerHeight;
  const room = visibleBottom - input.getBoundingClientRect().bottom - 16;
  list.style.maxHeight = `${Math.round(Math.min(264, Math.max(140, room)))}px`;
}

export const REVIEW_TITLE = pageTitle('Review your flight details');
export const SENDING_TEXT = 'Sending your details. Please keep this page open.';

/** Form and review, then one screen per outcome. "Submitting" is review while a request is in flight. */
export type Screen =
  | 'form'
  | 'review'
  | 'success'
  | 'already'
  | 'uncertain'
  | 'rejected'
  | 'failed'
  | 'offline'
  | 'no-token'
  | 'refused';

const TITLES: Record<Screen, string> = {
  form: FLIGHT_TITLE,
  review: REVIEW_TITLE,
  success: pageTitle('Flight details received'),
  already: pageTitle('Already submitted'),
  uncertain: pageTitle('Not confirmed'),
  rejected: pageTitle('Not accepted'),
  failed: pageTitle('Not completed'),
  offline: pageTitle('Offline'),
  'no-token': pageTitle('Service problem'),
  refused: pageTitle('Service problem'),
};
/** Screens without progress steps: success states, and service problems (a system state, not a step). */
const NO_STEPS: Screen[] = ['success', 'already', 'no-token', 'refused'];
/** Done: browser Back and Forward never bring back a form or review that could send again. */
const FINAL: Screen[] = ['success', 'already'];

@Component({
  selector: 'app-flight-page',
  imports: [
    ReactiveFormsModule,
    NgTemplateOutlet,
    Combobox,
    ComboboxPopup,
    ComboboxWidget,
    Listbox,
    Option,
  ],
  templateUrl: './flight-page.html',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class FlightPage {
  private readonly title = inject(Title);
  private readonly injector = inject(Injector);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  protected readonly submission = inject(FlightSubmission);
  /**
   * Review has its own history entry (`?step=review`), so browser Back returns to the form with every
   * entry kept, and Forward goes to review again. True while that entry is this page's own.
   */
  private reviewPushed = false;
  /** The field a Change button asked for, focused once the form is back. */
  private pendingFocus: FlightField | undefined;
  /** The guard only opens this page once signed in; this is the guest the page belongs to. */
  private readonly uid = this.auth.uid();

  protected readonly form = new FormGroup({
    airline: new FormControl('', { nonNullable: true }),
    flightNumber: new FormControl('', { nonNullable: true }),
    arrivalDate: new FormControl('', { nonNullable: true }),
    arrivalTime: new FormControl('', { nonNullable: true }),
    numOfGuests: new FormControl('', { nonNullable: true }),
    comments: new FormControl('', { nonNullable: true }),
  });

  protected readonly step = signal<Screen>('form');
  protected readonly showSteps = computed(() => !NO_STEPS.includes(this.step()));
  /** Read by the polite live region: "Sending…", then the outcome heading. */
  protected readonly announcement = signal('');
  /** Set after a sent attempt that may have been recorded (not success or `false`): review warns. */
  protected readonly retryWarning = signal(false);
  protected readonly submittedAt = signal('');
  protected readonly copyStatus = signal('');
  protected readonly canCopy = typeof navigator.clipboard?.writeText === 'function';
  /** Development and uat answer with the mock, so success repeats "nothing is sent" (empty in production). */
  protected readonly demoBanner = environment.demoBanner;
  protected readonly sendingText = SENDING_TEXT;
  /** Suggestions under the Airline input. The form control stays the only source of the value. */
  // Opened and closed through the combobox's own model: a two-way binding to a copy can miss a
  // close that follows an open within one change detection, and leave the list open.
  private readonly airlineCombobox = viewChild(Combobox);
  private readonly airlineList = viewChild(Listbox);
  protected readonly airlineSelected = signal<string[]>([]);
  /**
   * Manual selection: the listbox always makes its first suggestion active, so until the guest
   * presses an arrow key nothing is highlighted or announced, and Enter only closes the list.
   * Otherwise "am" + Enter would pick Aeroméxico (code AM) without the guest choosing it.
   */
  protected readonly airlineNavigated = signal(false);
  /**
   * Errors on screen. None until the first Continue. After that, a shown error updates or clears
   * as the guest types, and a field that becomes invalid shows its error when the guest leaves it.
   */
  protected readonly errors = signal<FieldMessage[]>([]);
  private attempted = false;
  /** Open from a Continue with errors until the next Continue, even once every error is fixed. */
  protected readonly summaryOpen = signal(false);
  /**
   * Heights after that Continue, kept until the next one. Fixed errors leave the summary and the
   * fields, but neither the summary space nor the form card shrinks, so nothing the guest is looking
   * at moves: not the fields below the summary, and not the page when it is scrolled to the bottom.
   * The summary space alone is given back early, once every error is fixed (see the constructor).
   */
  protected readonly heldHeights = signal<{ summary: number; card: number } | null>(null);
  /** Exactly what will be sent: the review screen shows it and Confirm and send submits it. */
  protected readonly payload = signal<FlightInfoPayload | null>(null);

  private readonly today = localToday();
  protected readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly warnings = computed(() => flightWarnings(this.value(), this.today));
  private readonly mismatch = computed(() => airlineMismatch(this.value()));
  /** Review repeats each warning under its row; the airline mismatch goes under the flight number. */
  protected reviewWarningsFor(field: FlightField): string[] {
    const own = this.warnings()
      .filter((w) => w.field === field)
      .map((w) => w.message);
    const mismatch = this.mismatch();
    return field === 'flightNumber' && mismatch ? [...own, mismatch] : own;
  }
  protected readonly commentsLength = computed(() => this.value().comments.trim().length);
  protected readonly airlineMatches = computed(() => searchAirlines(this.value().airline));
  /** A number-only flight with an airline named on the list: the code it probably starts with. */
  protected readonly prefixed = computed(() => {
    const airline = airlineByName(this.value().airline);
    const number = normalizeFlightNumber(this.value().flightNumber);
    return airline && /^\d{1,4}[A-Z]?$/.test(number) ? airline.code + number : null;
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.recheck());

    // After a reload, an earlier attempt shows its result instead of the form (only if storage works).
    const marker = this.uid ? readMarker(this.uid) : null;
    if (marker?.status === 'submitted') {
      this.submittedAt.set(formatSubmittedAt(marker.at));
      this.setScreen('already');
    } else if (marker) {
      this.retryWarning.set(true);
      this.setScreen('uncertain'); // no details after a refresh: the guest enters them again
    } else {
      this.setScreen('form');
    }

    // A reload (or a link) on ?step=review has no details to review: drop the step from the address.
    if (this.route.snapshot.queryParamMap.has('step'))
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { step: null },
        queryParamsHandling: 'merge', // keeps ?mock= (uat test scenarios)
        replaceUrl: true,
      });
    this.route.queryParamMap
      .pipe(skip(1), takeUntilDestroyed()) // changes only: the current address was handled above
      .subscribe((params) => this.onStepChange(params.get('step')));

    // Nothing to suggest: close, so Enter goes back to submitting the form. A closed list starts
    // again without a highlighted suggestion.
    effect(() => {
      const combobox = this.airlineCombobox();
      if (combobox?.expanded() && !this.airlineMatches().length) combobox.expanded.set(false);
      if (!combobox?.expanded()) this.airlineNavigated.set(false);
    });
    // Capture phase: runs before the combobox handles the key (see airlineNavigated).
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.addEventListener(
      'keydown',
      (event: KeyboardEvent) => this.onAirlineKeydown(event),
      true,
    );

    // Keep the open list inside the visible part of the screen, which shrinks when the phone
    // keyboard opens (visualViewport), and refit when that changes.
    afterRenderEffect((onCleanup) => {
      const list = this.airlineList()?.element;
      if (!list) return;
      const fit = () => fitBelow(list, document.getElementById('airline')!);
      fit();
      list.scrollIntoView?.({ block: 'nearest' }); // if less than three rows fit, bring it into view
      window.visualViewport?.addEventListener('resize', fit);
      onCleanup(() => window.visualViewport?.removeEventListener('resize', fit));
    });

    // The highlight moves with the arrow keys but focus stays in the input, so scroll it into view.
    afterRenderEffect(() => {
      const id = this.airlineNavigated() && this.airlineList()?.activeDescendant();
      if (id) document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' });
    });

    // Every error fixed: give the held summary space back now if the page can scroll up by as much,
    // so the field being fixed stays put on screen (Safari has no scroll anchoring to do it).
    // Otherwise the space waits, blank, for the next Continue.
    afterRenderEffect(() => {
      const held = this.heldHeights();
      const space = this.summary()?.nativeElement.parentElement;
      if (this.errors().length || !held?.summary || !space || scrollY < held.summary) return;
      const field = document.activeElement!;
      const top = field.getBoundingClientRect().top;
      space.style.minHeight = ''; // now, not at the next render, so no frame shows the field moved
      scrollBy(0, field.getBoundingClientRect().top - top);
      this.heldHeights.set({ ...held, summary: 0 });
    });

    // Sign out asks first while there is something to lose: entries on the form, or review.
    const entries = inject(UnsavedEntries);
    effect(() => {
      const step = this.step();
      const typed = Object.values(this.value()).some((v) => v.trim() !== '');
      entries.present.set(step === 'review' || (step === 'form' && typed));
    });
    inject(DestroyRef).onDestroy(() => entries.present.set(false));

    // Signed out (or another user) at any time, including while sending: leave this guest's page.
    effect(() => {
      if (this.auth.uid() !== this.uid)
        void this.router.navigateByUrl('/sign-in', { replaceUrl: true });
    });

    // Arriving from sign-in (or a reload), focus would stay on the page body: start at the heading,
    // as every later step does, so screen readers announce the new page.
    afterNextRender(() => this.heading()?.nativeElement.focus());
  }

  private readonly summary = viewChild<ElementRef<HTMLElement>>('summary');
  private readonly formCard = viewChild<ElementRef<HTMLElement>>('formCard');
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  /** Typing in the Airline input (the combobox reports it); free text is kept as typed. */
  protected onAirlineInput(value: string): void {
    this.form.controls.airline.setValue(value);
    this.airlineNavigated.set(false); // a new list: nothing highlighted until an arrow key
  }

  private onAirlineKeydown(event: KeyboardEvent): void {
    const combobox = this.airlineCombobox();
    if ((event.target as HTMLElement).id !== 'airline' || !combobox?.expanded()) return;
    if (this.airlineNavigated()) return; // the combobox handles every key from here
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      // The first arrow key highlights the first suggestion instead of moving past it.
      event.preventDefault();
      event.stopPropagation();
      this.airlineList()?.gotoFirst();
      this.airlineNavigated.set(true);
    } else if (event.key === 'Enter') {
      event.preventDefault(); // nothing chosen: close the list, keep the typed text, don't submit
      event.stopPropagation();
      combobox.expanded.set(false);
    } else if (['Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) {
      event.stopPropagation(); // they move the text cursor, not a highlight the guest can't see
    }
  }

  /** A suggestion picked with Enter, a click or a tap: fill in the full name and close. */
  protected commitAirline(): void {
    const name = this.airlineSelected()[0];
    if (!name) return; // e.g. a click on the list's scrollbar
    this.form.controls.airline.setValue(name);
    this.airlineSelected.set([]);
    this.airlineCombobox()?.expanded.set(false); // which also clears airlineNavigated
    document.getElementById('airline')?.focus();
  }

  protected errorFor(field: FlightField): string | null {
    return this.errors().find((e) => e.field === field)?.message ?? null;
  }

  /** Shown once the guest has left the field (or pressed Continue), and never over an error. */
  protected warningFor(field: FlightField): string | null {
    if (this.errorFor(field) || !this.form.controls[field].touched) return null;
    return this.warnings().find((w) => w.field === field)?.message ?? null;
  }

  /** Airline and flight number together: shown once the guest has left both, never over an error. */
  protected pairWarning(): string | null {
    const { airline, flightNumber } = this.form.controls;
    if (this.errorFor('airline') || this.errorFor('flightNumber')) return null;
    if (!airline.touched || !flightNumber.touched) return null;
    return this.mismatch();
  }

  protected describedBy(field: FlightField): string | null {
    const ids = [
      `${field}-hint`, // every field has a hint
      (field === 'airline' || field === 'flightNumber') && this.pairWarning() && 'match-warning',
      this.errorFor(field) && `${field}-error`,
      this.warningFor(field) && `${field}-warning`,
      field === 'comments' && this.showCounter() && 'comments-counter',
    ].filter(Boolean);
    return ids.length ? ids.join(' ') : null;
  }

  protected showCounter(): boolean {
    return this.commentsLength() >= LIMITS.counterFrom;
  }

  protected counterText(): string {
    const left = LIMITS.comments - this.commentsLength();
    const n = Math.abs(left);
    const count = n.toLocaleString('en-US');
    return `${count} ${n === 1 ? 'character' : 'characters'} ${left >= 0 ? 'left' : 'too many'}`;
  }

  /** The guest takes the suggested code, so the flight number reads as on the booking. */
  protected usePrefixed(flightNumber: string): void {
    this.form.controls.flightNumber.setValue(flightNumber);
    document.getElementById('flightNumber')?.focus(); // the button goes with the warning
  }

  /** The travelers count after a stepper press, or null when that button does nothing. */
  protected guestStep(delta: 1 | -1): number | null {
    const text = this.value().numOfGuests.trim();
    if (!text) return delta > 0 ? 1 : null;
    if (!/^\d+$/.test(text)) return null; // the guest's own text stays until they fix it
    const next = Number(text) + delta;
    return next >= 1 && Number.isSafeInteger(next) ? next : null;
  }

  protected stepGuests(delta: 1 | -1): void {
    const next = this.guestStep(delta);
    if (next === null) return;
    const control = this.form.controls.numOfGuests;
    control.setValue(String(next));
    control.markAsTouched(); // so a large-group warning shows at once
    // Focus stays on the button, so the page's live region says the new count.
    this.announcement.set(`${next} ${next === 1 ? 'traveler' : 'travelers'}`);
  }

  protected focusField(event: Event, field: FlightField): void {
    event.preventDefault(); // a plain #id link would resolve against <base href> and leave the page
    document.getElementById(field)?.focus();
  }

  /** Bubbling blur from any field: a newly invalid value is reported once the guest leaves it. */
  protected onFocusOut(event: FocusEvent): void {
    const id = (event.target as HTMLElement).id;
    if (id in this.form.controls) this.recheck(id as FlightField);
  }

  /** Re-validate the fields already showing an error, plus `left` if given. Never before Continue. */
  private recheck(left?: FlightField): void {
    if (!this.attempted) return;
    const shown = new Set(this.errors().map((e) => e.field));
    if (left) shown.add(left);
    this.errors.set(
      flightErrors(this.form.getRawValue(), this.today).filter((e) => shown.has(e.field)),
    );
    this.title.setTitle(this.errors().length ? `Error: ${FLIGHT_TITLE}` : FLIGHT_TITLE);
  }

  protected continue(): void {
    const value = this.form.getRawValue();
    this.attempted = true;
    this.form.markAllAsTouched();
    this.errors.set(flightErrors(value, this.today));

    this.summaryOpen.set(this.errors().length > 0);
    if (this.errors().length) {
      this.title.setTitle(`Error: ${FLIGHT_TITLE}`);
      this.heldHeights.set(null); // measure the new errors at their natural height
      afterNextRender(
        () => {
          const summary = this.summary()?.nativeElement;
          const card = this.formCard()?.nativeElement;
          if (summary?.offsetHeight && card?.offsetHeight)
            this.heldHeights.set({ summary: summary.offsetHeight, card: card.offsetHeight });
          summary?.focus();
        },
        { injector: this.injector },
      );
      return;
    }
    const payload = toPayload(value);
    // A listed airline is sent by its listed name; show the same in the form for Back or Change.
    if (payload.airline !== value.airline.trim())
      this.form.controls.airline.setValue(payload.airline);
    this.payload.set(payload);
    this.openReview();
  }

  /** Back to the form, optionally to one field. Through history when review was opened from it. */
  protected edit(field?: FlightField): void {
    if (this.reviewPushed && this.onReviewUrl()) {
      this.pendingFocus = field;
      this.location.back(); // onStepChange then shows the form
    } else this.show('form', field);
  }

  /** Browser Back and Forward (and this page's own navigations) between the form and review. */
  private onStepChange(step: string | null): void {
    // Done, or sending (one request, and its result decides the next screen): stay.
    if (FINAL.includes(this.step()) || this.submission.inFlight()) return;
    if (step === 'review') {
      this.reviewPushed = true;
      // Forward: review again from the current values, or the form with its errors.
      if (this.step() !== 'review') this.continue();
    } else if (this.reviewPushed) {
      this.reviewPushed = false;
      const field = this.pendingFocus;
      this.pendingFocus = undefined;
      if (this.step() !== 'form') this.show('form', field);
    }
  }

  private onReviewUrl(): boolean {
    return this.route.snapshot.queryParamMap.get('step') === 'review';
  }

  /** Shows review, giving it its own history entry unless it already has one (Forward). */
  private openReview(): void {
    this.show('review');
    if (!this.onReviewUrl()) {
      this.reviewPushed = true;
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { step: 'review' },
        queryParamsHandling: 'merge',
      });
    }
  }

  protected async confirm(): Promise<void> {
    if (this.submission.inFlight()) return; // the button is marked disabled too
    const payload = this.payload();
    // Review only shows a payload built by a valid Continue; after a refresh there is none.
    if (!payload) {
      this.edit();
      return;
    }
    this.announcement.set(SENDING_TEXT);
    const { outcome } = await this.submission.submit(payload);
    if (outcome === 'busy' || outcome === 'discarded') return;
    // Same rule as the refresh marker: anything sent and not confirmed may have been recorded. A
    // rejection (2xx `false`) leaves it as it was, so an earlier unresolved attempt still warns.
    if (outcome === 'success') this.retryWarning.set(false);
    else if (outcome !== 'offline' && outcome !== 'no-token' && outcome !== 'rejected')
      this.retryWarning.set(true);
    this.show(outcome);
  }

  /** Offline and uncertain: back to review, so sending again is always a deliberate choice. */
  protected tryAgain(): void {
    if (this.payload()) this.openReview();
    else this.edit();
  }

  protected async copySummary(): Promise<void> {
    const p = this.payload();
    if (!p) return;
    try {
      await navigator.clipboard.writeText(summaryText(p));
      this.copyStatus.set('Flight summary copied.');
    } catch {
      this.copyStatus.set("Couldn't copy. You can select the details above and copy them instead.");
    }
  }

  protected signOut(): void {
    void this.auth.signOut(); // the uid effect then returns to sign-in
  }

  /**
   * Best effort only: browsers may skip this prompt (for example without a prior tap, on some
   * mobile browsers, or when the tab is killed). The refresh marker is the real safeguard.
   */
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.submission.inFlight()) event.preventDefault();
  }

  protected readonly formatDate = formatArrivalDate;
  protected readonly formatTime = formatArrivalTime;

  /**
   * Switch screens, set the tab title and move focus to the new heading so it is announced, or to
   * the field a Change button named.
   */
  private show(screen: Screen, field?: FlightField): void {
    this.setScreen(screen);
    this.copyStatus.set('');
    afterNextRender(
      () => {
        const heading = this.heading()?.nativeElement;
        const target = field ? document.getElementById(field) : null;
        (target ?? heading)?.focus();
        const outcome = screen !== 'form' && screen !== 'review';
        this.announcement.set(outcome ? (heading?.textContent?.trim() ?? '') : '');
      },
      { injector: this.injector },
    );
  }

  private setScreen(screen: Screen): void {
    this.step.set(screen);
    this.title.setTitle(TITLES[screen]);
  }
}

/** "Tue, Dec 22 at 2:41 PM" in the guest's own time zone (it is when they pressed Confirm). */
function formatSubmittedAt(iso: string): string {
  const at = new Date(iso);
  const day = at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} at ${time}`;
}

/** Plain text for the guest's own records. */
export function summaryText(p: FlightInfoPayload): string {
  return [
    'Flight arrival details',
    `Airline: ${p.airline}`,
    `Flight number: ${p.flightNumber}`,
    `Arrival: ${formatArrivalDate(p.arrivalDate)}, ${formatArrivalTime(p.arrivalTime)} local time`,
    `Travelers: ${p.numOfGuests}`,
    ...(p.comments ? [`Comments: ${p.comments}`] : []),
  ].join('\n');
}
