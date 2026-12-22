import {
  AIRLINES,
  AIRLINE_SUGGESTIONS,
  airlineForFlightNumber,
  airlineKey,
  findAirline,
  searchAirlines,
} from './airlines';

describe('airline list', () => {
  it('codes are unique two-character IATA designators', () => {
    const codes = AIRLINES.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code, code).toMatch(/^([A-Z]{2}|[A-Z]\d|\d[A-Z])$/);
  });

  it('every name, alias and code finds its own airline: no two airlines share a key', () => {
    for (const airline of AIRLINES)
      for (const name of [airline.code, airline.name, ...(airline.aliases ?? [])])
        expect(findAirline(name)?.code, name).toBe(airline.code);
  });

  it('suggestions are sorted by name and keep every airline', () => {
    const names = AIRLINE_SUGGESTIONS.map((a) => a.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(names.length).toBe(AIRLINES.length);
  });
});

describe('findAirline', () => {
  it('ignores case, spaces, hyphens, accents and a trailing Airlines/Airways/Air', () => {
    for (const typed of ['Delta Air Lines', 'delta airlines', 'DELTA', ' delta ', 'Delta Airline'])
      expect(findAirline(typed)?.code, typed).toBe('DL');
    expect(findAirline('Aeromexico')?.code).toBe('AM');
    expect(findAirline('AEROMÉXICO')?.code).toBe('AM');
    expect(findAirline('jet-blue airways')?.code).toBe('B6');
    expect(findAirline('Allegiant')?.code).toBe('G4');
  });

  it('accepts a typed code, including alphanumeric codes', () => {
    expect(findAirline('aa')?.code).toBe('AA');
    expect(findAirline('b6')?.code).toBe('B6');
  });

  it('unlisted or partial names are unknown, never a guess', () => {
    for (const typed of [
      'Island Hopper Air',
      'American Eagle',
      'Air',
      'Airlines',
      '',
      '  ',
      'Amer',
    ])
      expect(findAirline(typed), typed).toBeUndefined();
  });

  it('airlineKey folds the variants together', () => {
    expect(airlineKey('Delta Air Lines')).toBe('delta');
    expect(airlineKey('Air Canada')).toBe('aircanada'); // only a trailing "Air" is dropped
  });
});

describe('airlineForFlightNumber (normalized input)', () => {
  it('reads two-character designators with optional space or hyphen and leading zeros', () => {
    expect(airlineForFlightNumber('AA1234')?.code).toBe('AA');
    expect(airlineForFlightNumber('AA 0123')?.code).toBe('AA');
    expect(airlineForFlightNumber('DL-12')?.code).toBe('DL');
    expect(airlineForFlightNumber('B6 123')?.code).toBe('B6');
    expect(airlineForFlightNumber('F91')?.code).toBe('F9');
    expect(airlineForFlightNumber('U21234A')?.code).toBe('U2');
  });

  it('three-letter designators, unknown codes and odd formats give no airline', () => {
    for (const flight of ['AAL123', 'DAL 45', 'ZZ123', '1234', 'AA', 'AA12345'])
      expect(airlineForFlightNumber(flight), flight).toBeUndefined();
  });
});

describe('searchAirlines', () => {
  const names = (q: string) => searchAirlines(q).map((a) => a.name);

  it('an exact code comes first and alone when nothing else starts with it', () => {
    expect(names('AA')).toEqual(['American Airlines']);
    expect(names('b6')).toEqual(['JetBlue']);
    expect(names('dl')).toEqual(['Delta Air Lines']);
  });

  it('then names and aliases that start with the text, ignoring case, accents and spaces', () => {
    expect(names('del')).toEqual(['Delta Air Lines']);
    expect(names('aeromex')).toEqual(['Aeroméxico']);
    expect(names('AIR CA')).toEqual(['Air Canada']);
    expect(names('jal')).toEqual(['Japan Airlines']);
    expect(names('air')).toEqual([
      'Air Canada',
      'Air France',
      'Air India',
      'Air New Zealand',
      'Air Transat',
    ]);
  });

  it('then a later word that starts with the text, but never a generic word like "airlines"', () => {
    expect(names('zealand')).toEqual(['Air New Zealand']);
    expect(names('new z')).toEqual(['Air New Zealand']);
    expect(names('atlantic')).toEqual(['Virgin Atlantic']);
    expect(names('airlines')).toEqual([]);
    expect(names('lines')).toEqual([]);
  });

  it('an exact code ranks above name matches', () => {
    const results = names('ai');
    expect(results[0]).toBe('Air India');
    expect(results.slice(1)).toEqual([
      'Air Canada',
      'Air France',
      'Air New Zealand',
      'Air Transat',
    ]);
  });

  it('nothing for empty or unknown text', () => {
    expect(names('')).toEqual([]);
    expect(names('   ')).toEqual([]);
    expect(names('Island Hopper')).toEqual([]);
  });
});
