import { toPayload } from './flight-payload';
import { FlightFormValue, formatArrivalDate, localToday } from './flight-rules';

const form: FlightFormValue = {
  airline: '  American Airlines ',
  flightNumber: ' aa  1234 ',
  arrivalDate: '2027-01-15',
  arrivalTime: '14:30',
  numOfGuests: ' 02 ',
  comments: '',
};

describe('toPayload', () => {
  it('without comments: exactly the five required keys, normalized and typed', () => {
    const payload = toPayload(form);
    expect(Object.keys(payload).sort()).toEqual(
      ['airline', 'arrivalDate', 'arrivalTime', 'flightNumber', 'numOfGuests'].sort(),
    );
    expect(payload).toEqual({
      airline: 'American Airlines',
      arrivalDate: '2027-01-15',
      arrivalTime: '14:30',
      flightNumber: 'AA 1234',
      numOfGuests: 2,
    });
    expect(typeof payload.numOfGuests).toBe('number');
  });

  it('a listed airline typed by name or alias is sent by its listed name; codes and others as typed', () => {
    const airline = (typed: string) => toPayload({ ...form, airline: typed }).airline;
    expect(airline('delta')).toBe('Delta Air Lines');
    expect(airline('Delta Airlines')).toBe('Delta Air Lines');
    expect(airline('jet blue')).toBe('JetBlue');
    expect(airline('AM')).toBe('AM'); // a code: "am" is usually the start of "American"
    expect(airline('dl')).toBe('dl');
    expect(airline(' Southwst ')).toBe('Southwst'); // no guessing at typos
    expect(airline('Synthetic Charter Air')).toBe('Synthetic Charter Air');
  });

  it('blank comments are omitted from the JSON body, not sent as ""', () => {
    expect(JSON.parse(JSON.stringify(toPayload({ ...form, comments: ' \n ' })))).not.toHaveProperty(
      'comments',
    );
  });

  it('with comments: six keys, comments trimmed', () => {
    const payload = toPayload({ ...form, comments: '  Traveling with an infant \n' });
    expect(Object.keys(payload)).toHaveLength(6);
    expect(payload.comments).toBe('Traveling with an infant');
  });

  it('drops seconds from the time', () => {
    expect(toPayload({ ...form, arrivalTime: '14:30:00' }).arrivalTime).toBe('14:30');
  });

  it('contains only strings and a number: no Date objects', () => {
    const payload = toPayload({ ...form, comments: 'x' });
    expect(
      Object.values(payload).every((v) => typeof v === 'string' || typeof v === 'number'),
    ).toBe(true);
  });
});

// Dates must not shift with the browser's time zone. Node applies a TZ change at runtime.
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } })
  .process.env;

describe.each([
  ['UTC', 0],
  ['America/New_York', 300], // UTC-5 in January
  ['Pacific/Kiritimati', -840], // UTC+14
])('dates in time zone %s', (zone, offset) => {
  let previous: string | undefined;
  beforeAll(() => {
    previous = env['TZ'];
    env['TZ'] = zone;
  });
  afterAll(() => {
    if (previous === undefined) delete env['TZ'];
    else env['TZ'] = previous;
  });

  it('the time zone is in effect', () => {
    expect(new Date(2027, 0, 15).getTimezoneOffset()).toBe(offset);
  });

  it('the payload keeps the date string exactly, including year-boundary dates', () => {
    for (const arrivalDate of ['2027-01-01', '2027-12-31', '2028-02-29'])
      expect(toPayload({ ...form, arrivalDate }).arrivalDate).toBe(arrivalDate);
    expect(JSON.stringify(toPayload(form))).toContain('"arrivalDate":"2027-01-15"');
  });

  it('the review shows the same calendar day', () => {
    expect(formatArrivalDate('2027-01-15')).toBe('Friday, January 15, 2027');
    expect(formatArrivalDate('2027-01-01')).toBe('Friday, January 1, 2027');
    expect(formatArrivalDate('2027-12-31')).toBe('Friday, December 31, 2027');
  });

  it('"today" is the local calendar day', () => {
    expect(localToday(new Date(2027, 0, 15, 23, 59))).toBe('2027-01-15');
    expect(localToday(new Date(2027, 0, 15, 0, 1))).toBe('2027-01-15');
  });
});
