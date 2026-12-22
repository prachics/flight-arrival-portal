import {
  Component,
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
import { NgTemplateOutlet } from '@angular/common';
import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../auth/auth.service';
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
} from './flight-rules';
import { searchAirlines } from './airlines';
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

export const FLIGHT_TITLE = 'Your arrival flight – Flight Arrival Details';
export const REVIEW_TITLE = 'Check your details – Flight Arrival Details';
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
  success: "You're all set – Flight Arrival Details",
  already: 'Already submitted – Flight Arrival Details',
  uncertain: 'Not confirmed – Flight Arrival Details',
  rejected: 'Not accepted – Flight Arrival Details',
  failed: 'Not completed – Flight Arrival Details',
  offline: 'Offline – Flight Arrival Details',
  'no-token': 'Service problem – Flight Arrival Details',
  refused: 'Service problem – Flight Arrival Details',
};
/** Screens without progress steps: success states, and service problems (a system state, not a step). */
const NO_STEPS: Screen[] = ['success', 'already', 'no-token', 'refused'];

const HINTS: Partial<Record<FlightField, string>> = {
  airline: 'airline-hint',
  flightNumber: 'flightNumber-hint',
  arrivalDate: 'arrivalDate-hint',
  arrivalTime: 'arrivalTime-hint',
  numOfGuests: 'numOfGuests-hint',
  comments: 'comments-hint',
};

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
  protected readonly submission = inject(FlightSubmission);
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
  /** Set after a sent attempt without a confirmed success: review then warns about duplicates. */
  protected readonly retryWarning = signal(false);
  protected readonly submittedAt = signal('');
  protected readonly copyStatus = signal('');
  protected readonly canCopy = typeof navigator.clipboard?.writeText === 'function';
  protected readonly sendingText = SENDING_TEXT;
  /** Suggestions under the Airline input. The form control stays the only source of the value. */
  // Opened and closed through the combobox's own model: a two-way binding to a copy can miss a
  // close that follows an open within one change detection, and leave the list open.
  private readonly airlineCombobox = viewChild(Combobox);
  private readonly airlineList = viewChild(Listbox);
  protected readonly airlineSelected = signal<string[]>([]);
  /**
   * Errors on screen. None until the first Continue. After that, a shown error updates or clears
   * as the guest types, and a field that becomes invalid shows its error when the guest leaves it.
   */
  protected readonly errors = signal<FieldMessage[]>([]);
  private attempted = false;
  /** Exactly what will be sent: the review screen shows it and Confirm and send submits it. */
  protected readonly payload = signal<FlightInfoPayload | null>(null);

  private readonly today = localToday();
  protected readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly warnings = computed(() => flightWarnings(this.value(), this.today));
  private readonly mismatch = computed(() => airlineMismatch(this.value()));
  /** Review repeats every warning, the two-field one first (form order). */
  protected readonly reviewWarnings = computed(() =>
    [this.mismatch(), ...this.warnings().map((w) => w.message)].filter((m) => m !== null),
  );
  protected readonly commentsLength = computed(() => this.value().comments.trim().length);
  protected readonly airlineMatches = computed(() => searchAirlines(this.value().airline));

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
    }

    // Nothing to suggest: close, so Enter goes back to submitting the form.
    effect(() => {
      const combobox = this.airlineCombobox();
      if (combobox?.expanded() && !this.airlineMatches().length) combobox.expanded.set(false);
    });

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
      const id = this.airlineList()?.activeDescendant();
      if (id) document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' });
    });

    // Signed out (or another user) at any time, including while sending: leave this guest's page.
    effect(() => {
      if (this.auth.uid() !== this.uid)
        void this.router.navigateByUrl('/sign-in', { replaceUrl: true });
    });
  }

  private readonly summary = viewChild<ElementRef<HTMLElement>>('summary');
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  /** Typing in the Airline input (the combobox reports it); free text is kept as typed. */
  protected onAirlineInput(value: string): void {
    this.form.controls.airline.setValue(value);
  }

  /** A suggestion picked with Enter, a click or a tap: fill in the full name and close. */
  protected commitAirline(): void {
    const name = this.airlineSelected()[0];
    if (!name) return; // e.g. a click on the list's scrollbar
    this.form.controls.airline.setValue(name);
    this.airlineSelected.set([]);
    this.airlineCombobox()?.expanded.set(false);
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
      HINTS[field],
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
    this.errors.set(flightErrors(this.form.getRawValue()).filter((e) => shown.has(e.field)));
    this.title.setTitle(this.errors().length ? `Error: ${FLIGHT_TITLE}` : FLIGHT_TITLE);
  }

  protected continue(): void {
    const value = this.form.getRawValue();
    this.attempted = true;
    this.form.markAllAsTouched();
    this.errors.set(flightErrors(value));

    if (this.errors().length) {
      this.title.setTitle(`Error: ${FLIGHT_TITLE}`);
      this.focusAfterRender(() => this.summary());
      return;
    }
    this.payload.set(toPayload(value));
    this.show('review');
  }

  protected edit(): void {
    this.show('form');
  }

  protected async confirm(): Promise<void> {
    if (this.submission.inFlight()) return; // the button is marked disabled too
    const payload = this.payload();
    // Review only shows a payload built by a valid Continue; after a refresh there is none.
    if (!payload) {
      this.show('form');
      return;
    }
    this.announcement.set(SENDING_TEXT);
    const { outcome } = await this.submission.submit(payload);
    if (outcome === 'busy' || outcome === 'discarded') return;
    // Same rule as the refresh marker: anything sent and not confirmed may have been recorded.
    if (outcome === 'success') this.retryWarning.set(false);
    else if (outcome !== 'offline' && outcome !== 'no-token') this.retryWarning.set(true);
    this.show(outcome);
  }

  /** Offline and uncertain: back to review, so sending again is always a deliberate choice. */
  protected tryAgain(): void {
    this.show(this.payload() ? 'review' : 'form');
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

  protected formatDate(value: string): string {
    return formatArrivalDate(value);
  }

  protected formatTime(value: string): string {
    return formatArrivalTime(value);
  }

  /** Switch screens, set the tab title and move focus to the new heading so it is announced. */
  private show(screen: Screen): void {
    this.setScreen(screen);
    this.copyStatus.set('');
    afterNextRender(
      () => {
        const heading = this.heading()?.nativeElement;
        heading?.focus();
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

  private focusAfterRender(target: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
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
    `People: ${p.numOfGuests}`,
    ...(p.comments ? [`Comments: ${p.comments}`] : []),
  ].join('\n');
}
