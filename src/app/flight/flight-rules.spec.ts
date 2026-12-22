import {
  FlightFormValue,
  flightErrors,
  flightWarnings,
  formatArrivalTime,
  isRealDate,
  normalizeFlightNumber,
  normalizeTime,
} from './flight-rules';

const valid: FlightFormValue = {
  airline: 'American Airlines',
  flightNumber: 'AA1234',
  arrivalDate: '2027-01-15',
  arrivalTime: '14:30',
  numOfGuests: '2',
  comments: '',
};
const errorsFor = (patch: Partial<FlightFormValue>) =>
  flightErrors({ ...valid, ...patch }).map((e) => e.message);
const TODAY = '2027-01-10';
const warningsFor = (patch: Partial<FlightFormValue>) =>
  flightWarnings({ ...valid, ...patch }, TODAY).map((w) => w.message);

describe('flightErrors', () => {
  it('accepts a complete form', () => {
    expect(flightErrors(valid)).toEqual([]);
  });

  it('lists one error per empty required field, in form order; comments are optional', () => {
    const empty = { airline: '', flightNumber: '', arrivalDate: '', arrivalTime: '' };
    expect(flightErrors({ ...valid, ...empty, numOfGuests: ' ' })).toEqual([
      { field: 'airline', message: 'Enter the airline' },
      { field: 'flightNumber', message: 'Enter your flight number' },
      { field: 'arrivalDate', message: 'Enter your arrival date' },
      { field: 'arrivalTime', message: 'Enter your arrival time' },
      { field: 'numOfGuests', message: 'Enter the number of people' },
    ]);
  });

  it('airline: whitespace only is empty; 100 characters after trimming is the limit', () => {
    expect(errorsFor({ airline: '   ' })).toEqual(['Enter the airline']);
    expect(errorsFor({ airline: ` ${'a'.repeat(100)} ` })).toEqual([]);
    expect(errorsFor({ airline: 'a'.repeat(101) })).toEqual([
      'Airline must be 100 characters or fewer',
    ]);
  });

  it('flight number: accepts alphanumeric designators, leading zeros, spaces and hyphens', () => {
    for (const flightNumber of ['AA1234', 'u2 2451', '3U8633', 'ba-0012', 'B6 123', 'AAL1234'])
      expect(errorsFor({ flightNumber }), flightNumber).toEqual([]);
  });

  it('flight number: rejects other characters, no digit, and more than 10 characters', () => {
    expect(errorsFor({ flightNumber: 'AA/1234' })).toEqual([
      'Flight number must only include letters, numbers, spaces and hyphens',
    ]);
    expect(errorsFor({ flightNumber: 'AAXX' })).toEqual([
      'Flight number must include at least one number',
    ]);
    expect(errorsFor({ flightNumber: 'AB 1234-56' })).toEqual([]); // 10 characters
    expect(errorsFor({ flightNumber: 'AB 1234-567' })).toEqual([
      'Flight number must be 10 characters or fewer',
    ]);
  });

  it('flight number: the limit counts the normalized value, so extra spaces do not count', () => {
    expect(errorsFor({ flightNumber: '  AB    1234-56  ' })).toEqual([]);
  });

  it('arrival date: must be a real calendar date', () => {
    expect(errorsFor({ arrivalDate: '2028-02-29' })).toEqual([]);
    expect(errorsFor({ arrivalDate: '2027-02-29' })).toEqual(['Arrival date must be a real date']);
    expect(errorsFor({ arrivalDate: '2027-02-30' })).toEqual(['Arrival date must be a real date']);
    expect(errorsFor({ arrivalDate: '2027-13-01' })).toEqual(['Arrival date must be a real date']);
    expect(errorsFor({ arrivalDate: '15/01/2027' })).toEqual(['Arrival date must be a real date']);
  });

  it('arrival time: needs a valid 24-hour time', () => {
    expect(errorsFor({ arrivalTime: '00:00' })).toEqual([]);
    expect(errorsFor({ arrivalTime: '23:59:30' })).toEqual([]);
    expect(errorsFor({ arrivalTime: '24:00' })).toEqual(['Enter your arrival time']);
    expect(errorsFor({ arrivalTime: '2pm' })).toEqual(['Enter your arrival time']);
  });

  it('number of people: whole numbers of 1 or more, with surrounding spaces and leading zeros allowed', () => {
    for (const numOfGuests of ['1', ' 2 ', '02', '250'])
      expect(errorsFor({ numOfGuests }), numOfGuests).toEqual([]);
    expect(errorsFor({ numOfGuests: '0' })).toEqual(['Number of people must be 1 or more']);
    expect(errorsFor({ numOfGuests: '000' })).toEqual(['Number of people must be 1 or more']);
  });

  it('number of people: rejects other numeric formats and unsafe integers', () => {
    const notWhole = 'Number of people must be a whole number, like 2';
    for (const numOfGuests of [
      '1.5',
      '2.0',
      '-1',
      '+2',
      '1e3',
      '0x10',
      '1,000',
      '2 3',
      'two',
      'Infinity',
      '２', // full-width digit
      '9007199254740992', // 2^53: not a safe integer
    ])
      expect(errorsFor({ numOfGuests }), numOfGuests).toEqual([notWhole]);
    expect(errorsFor({ numOfGuests: '9007199254740991' })).toEqual([]); // largest safe integer
  });

  it('comments: 1000 characters after trimming is the limit', () => {
    expect(errorsFor({ comments: ` ${'a'.repeat(1000)}\n` })).toEqual([]);
    expect(errorsFor({ comments: 'a'.repeat(1001) })).toEqual([
      'Comments must be 1,000 characters or fewer',
    ]);
  });
});

describe('flightWarnings (never errors)', () => {
  it('no warnings for a typical booking', () => {
    expect(warningsFor({})).toEqual([]);
  });

  it('past date: the day before today warns, today does not', () => {
    expect(warningsFor({ arrivalDate: '2027-01-09' })).toEqual([
      'This date is in the past. Check your arrival date.',
    ]);
    expect(warningsFor({ arrivalDate: TODAY })).toEqual([]);
  });

  it('far-future date: exactly 12 months ahead is fine, the day after warns', () => {
    expect(warningsFor({ arrivalDate: '2028-01-10' })).toEqual([]);
    expect(warningsFor({ arrivalDate: '2028-01-11' })).toEqual([
      'This date is more than a year away. Check the year.',
    ]);
  });

  it('far-future date on Feb 29: a year ahead is compared as a date string', () => {
    const w = (arrivalDate: string) =>
      flightWarnings({ ...valid, arrivalDate }, '2028-02-29').map((x) => x.field);
    expect(w('2029-02-28')).toEqual([]);
    expect(w('2029-03-01')).toEqual(['arrivalDate']);
  });

  it('large group: 10 is fine, 11 warns', () => {
    expect(warningsFor({ numOfGuests: '10' })).toEqual([]);
    expect(warningsFor({ numOfGuests: '11' })).toEqual([
      "That's a large group. Check the number of people on this flight.",
    ]);
  });

  it('typical flight numbers do not warn, including digit designators and leading zeros', () => {
    for (const flightNumber of ['AA1', 'U2 2451', '3U8633', 'BA-0012', 'AAL1234', 'DL 123A'])
      expect(warningsFor({ airline: 'Island Hopper Air', flightNumber }), flightNumber).toEqual([]);
  });

  it('unusual flight numbers warn but stay valid', () => {
    for (const flightNumber of ['1234', 'AA12345', 'A1B2C3', 'AA--12']) {
      expect(errorsFor({ flightNumber }), flightNumber).toEqual([]);
      expect(warningsFor({ flightNumber }), flightNumber).toEqual([
        "This doesn't look like a typical flight number, like AA1234. Check your booking.",
      ]);
    }
  });

  describe('airline mismatch', () => {
    const MISMATCH =
      'AA flight numbers are usually American Airlines. Check that both match your booking. ' +
      'If they do, you can continue, as partner airlines sometimes share flights.';

    it('warns when the code belongs to a different listed airline', () => {
      expect(warningsFor({ airline: 'Delta Air Lines' })).toEqual([MISMATCH]);
      expect(warningsFor({ airline: 'Spirit', flightNumber: 'b6 0123' })).toEqual([
        expect.stringContaining('B6 flight numbers are usually JetBlue.'),
      ]);
    });

    it('no warning for the same airline however it is typed, or for the flight number format', () => {
      for (const airline of ['american', 'AMERICAN AIRLINES', ' American  Airlines ', 'AA'])
        expect(warningsFor({ airline }), airline).toEqual([]);
      for (const flightNumber of ['aa 0123', 'AA-12', ' aa1234 '])
        expect(warningsFor({ flightNumber }), flightNumber).toEqual([]);
      expect(warningsFor({ airline: 'jetblue', flightNumber: 'B6123' })).toEqual([]);
    });

    it('no warning for an unlisted airline, an unknown code or a three-letter designator', () => {
      expect(warningsFor({ airline: 'Island Hopper Air' })).toEqual([]);
      expect(warningsFor({ airline: 'Delta Air Lines', flightNumber: 'ZZ123' })).toEqual([]);
      expect(warningsFor({ airline: 'Delta Air Lines', flightNumber: 'AAL123' })).toEqual([]);
    });

    it('an unusual flight number gets only the format warning', () => {
      expect(warningsFor({ airline: 'Delta Air Lines', flightNumber: 'AA12345' })).toEqual([
        "This doesn't look like a typical flight number, like AA1234. Check your booking.",
      ]);
    });
  });

  it('a field with a hard error gets no warning', () => {
    expect(warningsFor({ arrivalDate: '', numOfGuests: '1.5', flightNumber: '' })).toEqual([]);
  });
});

describe('normalizing', () => {
  it('flight number: trims, upper-cases and collapses spaces; keeps hyphens and leading zeros', () => {
    expect(normalizeFlightNumber(' aa  1234 ')).toBe('AA 1234');
    expect(normalizeFlightNumber('ba-0012')).toBe('BA-0012');
    expect(normalizeFlightNumber('u2\t2451')).toBe('U2 2451');
  });

  it('time: drops seconds, leaves other values alone', () => {
    expect(normalizeTime('14:30:15')).toBe('14:30');
    expect(normalizeTime('14:30')).toBe('14:30');
  });

  it('isRealDate handles leap years', () => {
    expect(isRealDate('2000-02-29')).toBe(true);
    expect(isRealDate('1900-02-29')).toBe(false);
  });

  it('formats the time on a 12-hour clock', () => {
    expect(formatArrivalTime('00:05')).toBe('12:05 AM');
    expect(formatArrivalTime('12:00')).toBe('12:00 PM');
    expect(formatArrivalTime('14:30')).toBe('2:30 PM');
  });
});
