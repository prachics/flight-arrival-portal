// Flight form rules: hard validation (format and type only), soft warnings and display formatting.
// Copy comes from docs/design/README.md. No Date objects are used for the guest's values, so a
// time zone can never shift the arrival date.

import { airlineForFlightNumber, findAirline } from './airlines';

export type FlightField =
  'airline' | 'flightNumber' | 'arrivalDate' | 'arrivalTime' | 'numOfGuests' | 'comments';

/** Raw form values, exactly as the inputs give them. */
export interface FlightFormValue {
  airline: string;
  flightNumber: string;
  arrivalDate: string; // native date input: "YYYY-MM-DD" or ""
  arrivalTime: string; // native time input: "HH:mm" or ""
  numOfGuests: string; // text input with a numeric keypad
  comments: string;
}

export interface FieldMessage {
  field: FlightField;
  message: string;
}

/** Technical limits, not business rules: assessment assumptions, adjustable once the business confirms. */
export const LIMITS = { airline: 100, flightNumber: 10, comments: 1000, counterFrom: 900 };
export const LARGE_GROUP = 10;

/**
 * A label copied from a booking: "Flight", "Flight number" or "Flight no.", then an optional "#" or
 * ":". "NO" counts only with a "." or a following "#" or ":", because NO is also an airline code
 * ("Flight NO 123"). Stripped only when something follows, so "FLIGHT" alone is still refused.
 */
const FLIGHT_LABEL = /^FLIGHT(?: ?(?:NUMBER|NO\.|NO(?= ?[#:])))? ?[#:]? ?(?=\S)/;

/**
 * Trim, upper-case, collapse runs of whitespace and drop a leading "Flight" label. Hyphens, single
 * spaces and leading zeros stay.
 */
export function normalizeFlightNumber(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, ' ').replace(FLIGHT_LABEL, '');
}

/** Some browsers can report seconds ("14:30:00"); the contract value is "HH:mm". */
export function normalizeTime(value: string): string {
  return TIME.test(value) ? value.slice(0, 5) : value;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?$/;
const FLIGHT_CHARS = /^[A-Z0-9 -]+$/;
const WHOLE_NUMBER = /^\d+$/; // ASCII digits only: no sign, decimal point, exponent or hex
// Designator: 2-char IATA (letters, or a letter and a digit either way round) or 3-letter ICAO,
// then an optional space or hyphen, 1-4 digits (leading zeros allowed) and an optional suffix letter.
const TYPICAL_FLIGHT = /^(?:[A-Z]{2,3}|[A-Z]\d|\d[A-Z])[ -]?\d{1,4}[A-Z]?$/;

export function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return year >= 1 && daysInMonth !== undefined && day >= 1 && day <= daysInMonth;
}

/** "2027-01-10" → "2027-01-09". */
function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Hard errors, at most one per field, in form order. An empty list means the form can continue.
 * With `today` (the guest's local date), a date before yesterday is refused: the guest hasn't
 * landed yet. Yesterday is allowed because the destination may be a day behind the guest.
 */
export function flightErrors(v: FlightFormValue, today?: string): FieldMessage[] {
  const errors: FieldMessage[] = [];
  const add = (field: FlightField, message: string) => errors.push({ field, message });

  const airline = v.airline.trim();
  if (!airline) add('airline', 'Enter the airline');
  else if (airline.length > LIMITS.airline)
    add('airline', 'Airline must be 100 characters or fewer');

  const flight = normalizeFlightNumber(v.flightNumber);
  if (!flight) add('flightNumber', 'Enter your flight number');
  else if (!FLIGHT_CHARS.test(flight))
    add('flightNumber', 'Flight number must only include letters, numbers, spaces and hyphens');
  else if (!/\d/.test(flight))
    add('flightNumber', 'Flight number must include at least one number');
  else if (flight.length > LIMITS.flightNumber)
    add('flightNumber', 'Flight number must be 10 characters or fewer');

  if (!v.arrivalDate) add('arrivalDate', 'Enter your arrival date');
  else if (!isRealDate(v.arrivalDate)) add('arrivalDate', 'Arrival date must be a real date');
  else if (today && v.arrivalDate < dayBefore(today))
    add('arrivalDate', "Arrival date can't be in the past");

  if (!TIME.test(v.arrivalTime)) add('arrivalTime', 'Enter your arrival time');

  const guests = v.numOfGuests.trim();
  if (!guests) add('numOfGuests', 'Enter the number of travelers');
  else if (!WHOLE_NUMBER.test(guests) || !Number.isSafeInteger(Number(guests)))
    add('numOfGuests', 'Number of travelers must be a whole number, like 2');
  else if (Number(guests) < 1) add('numOfGuests', 'Number of travelers must be 1 or more');

  if (v.comments.trim().length > LIMITS.comments)
    add('comments', 'Comments must be 1,000 characters or fewer');

  return errors;
}

/**
 * Soft warnings. They never block. Only fields without a hard error are checked.
 * `today` is the guest's local date ("YYYY-MM-DD"). The destination time zone is unknown, so the
 * date checks are advisory only.
 */
export function flightWarnings(v: FlightFormValue, today: string): FieldMessage[] {
  const invalid = new Set(flightErrors(v, today).map((e) => e.field));
  const warnings: FieldMessage[] = [];
  const add = (field: FlightField, message: string) => {
    if (!invalid.has(field)) warnings.push({ field, message });
  };

  if (!TYPICAL_FLIGHT.test(normalizeFlightNumber(v.flightNumber)))
    add(
      'flightNumber',
      "This doesn't look like a typical flight number, like AA1234. Check your booking.",
    );

  // ISO dates compare correctly as strings.
  const yearAhead = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  if (v.arrivalDate < today)
    add('arrivalDate', 'This date is in the past. Check your arrival date.');
  else if (v.arrivalDate > yearAhead)
    add('arrivalDate', 'This date is more than a year away. Check the year.');

  if (Number(v.numOfGuests.trim()) > LARGE_GROUP)
    add('numOfGuests', "That's a large group. Check the number of travelers on this flight.");

  return warnings;
}

/**
 * The one warning about two fields: the flight number's code belongs to a different listed airline.
 * Only when both are valid and recognised, so an unlisted airline or code never warns. Never blocks:
 * partner (codeshare) flights legitimately carry another airline's code.
 */
export function airlineMismatch(v: FlightFormValue): string | null {
  const invalid = new Set(flightErrors(v).map((e) => e.field));
  if (invalid.has('airline') || invalid.has('flightNumber')) return null;
  const usual = airlineForFlightNumber(normalizeFlightNumber(v.flightNumber));
  const entered = findAirline(v.airline);
  if (!usual || !entered || usual === entered) return null;
  return (
    `Check your airline and flight number. ${usual.code} usually belongs to ${usual.name}. ` +
    'If your booking shows both, you can continue.'
  );
}

/** The guest's local calendar date as "YYYY-MM-DD". */
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC', // the value is a calendar date, so format it without any local offset
});

/** "2027-01-15" → "Friday, January 15, 2027". Display only; the payload keeps the string. */
export function formatArrivalDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day); // Date.UTC would map years 0-99 to 1900-1999
  return DATE_FORMAT.format(date);
}

/** "14:30" → "2:30 PM". */
export function formatArrivalTime(value: string): string {
  const [hours, minutes] = value.split(':');
  const h = Number(hours);
  return `${h % 12 || 12}:${minutes} ${h < 12 ? 'AM' : 'PM'}`;
}
