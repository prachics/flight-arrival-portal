import {
  AIRLINES,
  AIRLINE_SUGGESTIONS,
  airlineForFlightNumber,
  airlineKey,
  findAirline,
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
