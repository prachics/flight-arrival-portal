import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { map } from 'rxjs';
import { FlightInfoPayload, toPayload } from './flight-payload';
import {
  FieldMessage,
  FlightField,
  LIMITS,
  flightErrors,
  flightWarnings,
  formatArrivalDate,
  formatArrivalTime,
  localToday,
} from './flight-rules';

export const FLIGHT_TITLE = 'Your arrival flight – Flight Arrival Details';
export const REVIEW_TITLE = 'Check your details – Flight Arrival Details';

const HINTS: Partial<Record<FlightField, string>> = {
  flightNumber: 'flightNumber-hint',
  arrivalDate: 'arrivalDate-hint',
  arrivalTime: 'arrivalTime-hint',
  numOfGuests: 'numOfGuests-hint',
  comments: 'comments-hint',
};

@Component({
  selector: 'app-flight-page',
  imports: [ReactiveFormsModule, NgTemplateOutlet],
  templateUrl: './flight-page.html',
})
export class FlightPage {
  private readonly title = inject(Title);
  private readonly injector = inject(Injector);

  protected readonly form = new FormGroup({
    airline: new FormControl('', { nonNullable: true }),
    flightNumber: new FormControl('', { nonNullable: true }),
    arrivalDate: new FormControl('', { nonNullable: true }),
    arrivalTime: new FormControl('', { nonNullable: true }),
    numOfGuests: new FormControl('', { nonNullable: true }),
    comments: new FormControl('', { nonNullable: true }),
  });

  protected readonly step = signal<'form' | 'review'>('form');
  /**
   * Errors on screen. None until the first Continue. After that, a shown error updates or clears
   * as the guest types, and a field that becomes invalid shows its error when the guest leaves it.
   */
  protected readonly errors = signal<FieldMessage[]>([]);
  private attempted = false;
  /** Exactly what will be sent. The review screen shows it; Issue 5 submits it. */
  protected readonly payload = signal<FlightInfoPayload | null>(null);

  private readonly today = localToday();
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly warnings = computed(() => flightWarnings(this.value(), this.today));
  protected readonly commentsLength = computed(() => this.value().comments.trim().length);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.recheck());
  }

  private readonly summary = viewChild<ElementRef<HTMLElement>>('summary');
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected errorFor(field: FlightField): string | null {
    return this.errors().find((e) => e.field === field)?.message ?? null;
  }

  /** Shown once the guest has left the field (or pressed Continue), and never over an error. */
  protected warningFor(field: FlightField): string | null {
    if (this.errorFor(field) || !this.form.controls[field].touched) return null;
    return this.warnings().find((w) => w.field === field)?.message ?? null;
  }

  protected describedBy(field: FlightField): string | null {
    const ids = [
      HINTS[field],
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

  protected formatDate(value: string): string {
    return formatArrivalDate(value);
  }

  protected formatTime(value: string): string {
    return formatArrivalTime(value);
  }

  /** Switch screens, set the tab title and move focus to the new heading so it is announced. */
  private show(step: 'form' | 'review'): void {
    this.step.set(step);
    this.title.setTitle(step === 'review' ? REVIEW_TITLE : FLIGHT_TITLE);
    this.focusAfterRender(() => this.heading());
  }

  private focusAfterRender(target: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }
}
