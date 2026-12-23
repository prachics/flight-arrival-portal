import { listedAirlineName } from './airlines';
import { FlightFormValue, normalizeFlightNumber, normalizeTime } from './flight-rules';

/** The request body for the challenge endpoint, exactly as specified. */
export interface FlightInfoPayload {
  airline: string;
  arrivalDate: string;
  arrivalTime: string;
  flightNumber: string;
  numOfGuests: number;
  comments?: string;
}

/**
 * Maps a form value that has passed `flightErrors` to the contract body. `arrivalDate` stays the
 * "YYYY-MM-DD" string from the date input; it is never turned into a Date, so no time zone can
 * shift it. Blank comments are omitted, not sent as "".
 */
export function toPayload(v: FlightFormValue): FlightInfoPayload {
  const payload: FlightInfoPayload = {
    airline: listedAirlineName(v.airline) ?? v.airline.trim(),
    arrivalDate: v.arrivalDate,
    arrivalTime: normalizeTime(v.arrivalTime),
    flightNumber: normalizeFlightNumber(v.flightNumber),
    numOfGuests: Number(v.numOfGuests.trim()),
  };
  const comments = v.comments.trim();
  if (comments) payload.comments = comments;
  return payload;
}
