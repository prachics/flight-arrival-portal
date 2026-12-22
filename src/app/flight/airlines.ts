// Airline suggestions and the flight-number prefix check. Suggestions only: any airline name is accepted.
// Provenance and review date: docs/design/README.md, "Airline list".

export interface Airline {
  /** Two-character IATA designator, as printed at the start of a flight number. */
  code: string;
  /** The name a guest sees and the value the field gets when a suggestion is picked. */
  name: string;
  /** Other names guests commonly type, beyond what `airlineKey` already folds together. */
  aliases?: string[];
}

export const AIRLINES: readonly Airline[] = [
  // United States
  { code: 'AA', name: 'American Airlines' },
  { code: 'DL', name: 'Delta Air Lines' },
  { code: 'UA', name: 'United Airlines' },
  { code: 'WN', name: 'Southwest Airlines' },
  { code: 'B6', name: 'JetBlue', aliases: ['Jet Blue'] },
  { code: 'AS', name: 'Alaska Airlines' },
  { code: 'HA', name: 'Hawaiian Airlines' },
  { code: 'NK', name: 'Spirit Airlines' },
  { code: 'F9', name: 'Frontier Airlines' },
  { code: 'G4', name: 'Allegiant Air' },
  { code: 'SY', name: 'Sun Country Airlines' },
  { code: 'MX', name: 'Breeze Airways' },
  { code: 'XP', name: 'Avelo Airlines' },
  // Canada
  { code: 'AC', name: 'Air Canada' },
  { code: 'WS', name: 'WestJet', aliases: ['West Jet'] },
  { code: 'PD', name: 'Porter Airlines' },
  { code: 'TS', name: 'Air Transat' },
  // Mexico, Central and South America, Caribbean
  { code: 'AM', name: 'Aeroméxico' },
  { code: 'Y4', name: 'Volaris' },
  { code: 'VB', name: 'Viva Aerobus' },
  { code: 'CM', name: 'Copa Airlines' },
  { code: 'AV', name: 'Avianca' },
  { code: 'LA', name: 'LATAM Airlines' },
  { code: 'BW', name: 'Caribbean Airlines' },
  // Europe
  { code: 'BA', name: 'British Airways' },
  { code: 'VS', name: 'Virgin Atlantic' },
  { code: 'AF', name: 'Air France' },
  { code: 'KL', name: 'KLM', aliases: ['KLM Royal Dutch Airlines'] },
  { code: 'LH', name: 'Lufthansa' },
  { code: 'IB', name: 'Iberia' },
  { code: 'EI', name: 'Aer Lingus' },
  { code: 'LX', name: 'SWISS', aliases: ['Swiss International Air Lines'] },
  { code: 'TP', name: 'TAP Air Portugal', aliases: ['TAP', 'TAP Portugal'] },
  { code: 'AY', name: 'Finnair' },
  { code: 'SK', name: 'SAS', aliases: ['Scandinavian Airlines'] },
  { code: 'TK', name: 'Turkish Airlines' },
  { code: 'U2', name: 'easyJet' },
  { code: 'FR', name: 'Ryanair' },
  // Middle East, Asia and Pacific
  { code: 'EK', name: 'Emirates' },
  { code: 'QR', name: 'Qatar Airways' },
  { code: 'EY', name: 'Etihad Airways' },
  { code: 'AI', name: 'Air India' },
  { code: 'JL', name: 'Japan Airlines', aliases: ['JAL'] },
  { code: 'NH', name: 'All Nippon Airways', aliases: ['ANA'] },
  { code: 'KE', name: 'Korean Air' },
  { code: 'CX', name: 'Cathay Pacific' },
  { code: 'SQ', name: 'Singapore Airlines' },
  { code: 'QF', name: 'Qantas' },
  { code: 'NZ', name: 'Air New Zealand' },
];

/** Suggestions in alphabetical order, as the datalist shows them. */
export const AIRLINE_SUGGESTIONS = [...AIRLINES].sort((a, b) => a.name.localeCompare(b.name));

/**
 * Folds the ways guests type one airline into one key: case, accents, spaces, hyphens and other
 * punctuation, and a trailing "Airlines", "Airline", "Airways" or "Air" ("Delta Airlines",
 * "delta air lines" and "Delta" all become "delta").
 */
export function airlineKey(value: string): string {
  const folded = value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return folded.replace(/(?<=.)(airlines?|airways|air)$/, '');
}

const BY_KEY = new Map<string, Airline>();
for (const airline of AIRLINES)
  for (const name of [airline.code, airline.name, ...(airline.aliases ?? [])])
    BY_KEY.set(airlineKey(name), airline);
const BY_CODE = new Map(AIRLINES.map((a) => [a.code, a]));

/** The listed airline a guest typed (by name, alias or code), or undefined for anything else. */
export function findAirline(value: string): Airline | undefined {
  const key = airlineKey(value);
  return key ? BY_KEY.get(key) : undefined;
}

// A two-character designator (two letters, or a letter and a digit either way round), an optional
// space or hyphen, then 1-4 digits and an optional letter. Three-letter (ICAO) designators never match.
const IATA_FLIGHT = /^([A-Z]{2}|[A-Z]\d|\d[A-Z])[ -]?\d{1,4}[A-Z]?$/;

/** The listed airline whose code starts this flight number (already normalized), if any. */
export function airlineForFlightNumber(flightNumber: string): Airline | undefined {
  const code = IATA_FLIGHT.exec(flightNumber)?.[1];
  return code ? BY_CODE.get(code) : undefined;
}
