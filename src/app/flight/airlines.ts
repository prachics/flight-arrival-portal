// Airline suggestions and the flight-number prefix check. Suggestions only: any airline name is accepted.
// Every code checked against IATA's public code search on 2026-12-22; sources and flagged codes:
// docs/design/README.md, "Airline list".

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

/** The airlines in alphabetical order, the order suggestions keep within each group. */
export const AIRLINE_SUGGESTIONS = [...AIRLINES].sort((a, b) => a.name.localeCompare(b.name));

/** Lower case without accents ("Aeroméxico" → "aeromexico"). */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** Folded, letters and digits only ("Air  Canada" → "aircanada"). */
const compact = (s: string) => fold(s).replace(/[^a-z0-9]/g, '');

/**
 * Folds the ways guests type one airline into one key: case, accents, spaces, hyphens and other
 * punctuation, and a trailing "Airlines", "Airline", "Airways" or "Air" ("Delta Airlines",
 * "delta air lines" and "Delta" all become "delta").
 */
export function airlineKey(value: string): string {
  return compact(value).replace(/(?<=.)(airlines?|airways|air)$/, '');
}

const BY_KEY = new Map<string, Airline>();
for (const airline of AIRLINES)
  for (const name of [airline.code, airline.name, ...(airline.aliases ?? [])])
    BY_KEY.set(airlineKey(name), airline);
const BY_CODE = new Map(AIRLINES.map((a) => [a.code, a]));
const BY_NAME = new Map<string, Airline>();
for (const airline of AIRLINES)
  for (const name of [airline.name, ...(airline.aliases ?? [])])
    BY_NAME.set(airlineKey(name), airline);

/**
 * The listed name for an airline typed by its name or an alias ("delta", "Delta Airlines" →
 * "Delta Air Lines"), so the API gets one spelling. Never from a code: "am" is more often the start
 * of "American" than Aeroméxico. Anything else is undefined, and is sent as typed.
 */
export function listedAirlineName(value: string): string | undefined {
  return airlineByName(value)?.name;
}

/** The listed airline typed by its name or an alias; a code ("am", "dl") is too ambiguous. */
export function airlineByName(value: string): Airline | undefined {
  const key = airlineKey(value);
  return key ? BY_NAME.get(key) : undefined;
}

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

const GENERIC = new Set(['air', 'airline', 'airlines', 'airways', 'lines']);
const SEARCH = AIRLINE_SUGGESTIONS.map((airline) => {
  const names = [airline.name, ...(airline.aliases ?? [])];
  // "Air New Zealand" can be found from "air n", "new z" or "zealand"; never from a generic word
  // like "airlines", which would match half the list.
  const later = names.flatMap((name) => {
    const words = fold(name)
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
    return words.slice(1).flatMap((w, i) => (GENERIC.has(w) ? [] : [words.slice(i + 1).join('')]));
  });
  return { airline, code: airline.code.toLowerCase(), starts: names.map(compact), later };
});

/**
 * Suggestions for what the guest has typed, best first: the exact two-character code, then names
 * (or aliases) that start with it, then names with a later word that starts with it. Alphabetical
 * within each group. Nothing for an empty query.
 */
export function searchAirlines(query: string): Airline[] {
  const q = compact(query);
  if (!q) return [];
  const rank = (e: (typeof SEARCH)[number]) =>
    e.code === q
      ? 0
      : e.starts.some((s) => s.startsWith(q))
        ? 1
        : e.later.some((s) => s.startsWith(q))
          ? 2
          : 3;
  return SEARCH.map((e) => ({ airline: e.airline, rank: rank(e) }))
    .filter((m) => m.rank < 3)
    .sort((a, b) => a.rank - b.rank) // stable: keeps alphabetical order within a rank
    .map((m) => m.airline);
}
