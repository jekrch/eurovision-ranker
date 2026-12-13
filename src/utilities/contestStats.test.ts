import {
  computeResults,
  countryCount,
  formatDay,
  formatShowDates,
  ordinal,
  participationChanges,
  StatEntry,
} from './contestStats';
import { ContestInfo } from '../data/ContestInfo';
import { countries } from '../data/Countries';
import { CountryContestant } from '../data/CountryContestant';

const entry = (key: string, fields: Partial<StatEntry> = {}): StatEntry => {
  const country = countries.find((c) => c.key === key)!;
  return {
    item: { id: country.id, country, contestant: null } as CountryContestant,
    ...fields,
  };
};

const keys = (list: { item: CountryContestant }[] | undefined) =>
  list?.map((e) => e.item.country.key);

const info = (year: string, fields: Partial<ContestInfo> = {}): ContestInfo => ({
  year,
  status: 'held',
  semiFinalDates: [],
  presenters: [],
  broadcasters: [],
  notes: [],
  ...fields,
});

describe('computeResults', () => {
  it('names the winner, runner-up and third, with the winning margin', () => {
    const results = computeResults([
      entry('it', { place: 2, points: 472 }),
      entry('nl', { place: 1, points: 498 }),
      entry('ru', { place: 3, points: 370 }),
      entry('gb', { place: 26, points: 11 }),
      entry('de', { place: 25, points: 24 }),
    ])!;
    expect(keys(results.podium)).toEqual(['nl', 'it', 'ru']);
    expect(results.tie).toBe(false);
    expect(results.margin).toBe(26);
    expect(results.last?.item.country.key).toBe('gb');
    expect(results.finalists).toBe(5);
    expect(results.placesFromPoints).toBe(false);
  });

  it('keeps every winner of a tie and names no runner-up (1969)', () => {
    const results = computeResults([
      entry('es', { place: 1, points: 18 }),
      entry('gb', { place: 1, points: 18 }),
      entry('nl', { place: 1, points: 18 }),
      entry('fr', { place: 1, points: 18 }),
      entry('ch', { place: 5, points: 13 }),
      entry('no', { place: 16, points: 1 }),
    ])!;
    expect(keys(results.podium)).toEqual(['es', 'gb', 'nl', 'fr']);
    expect(results.tie).toBe(true);
    expect(results.margin).toBeUndefined();
    expect(results.last?.item.country.key).toBe('no');
  });

  it('skips a place shared by many entries (1956 put everyone else second)', () => {
    const results = computeResults([
      entry('ch', { place: 1 }),
      entry('nl', { place: 2 }),
      entry('be', { place: 2 }),
      entry('de', { place: 2 }),
    ])!;
    expect(keys(results.podium)).toEqual(['ch']);
    expect(results.last).toBeUndefined();
    expect(results.margin).toBeUndefined();
  });

  it('ranks by final points when the data has no placings yet', () => {
    const results = computeResults([
      entry('se', { points: 300 }),
      entry('fi', { points: 420 }),
      entry('no', { points: 300 }),
      entry('dk'),
    ])!;
    expect(results.placesFromPoints).toBe(true);
    expect(results.podium.map((e) => [e.item.country.key, e.place])).toEqual([['fi', 1]]);
    expect(results.finalists).toBe(3);
  });

  it('names the televote and jury winners when they stand alone', () => {
    const results = computeResults([
      entry('nl', { place: 1, points: 498, telePoints: 261, juryPoints: 237 }),
      entry('no', { place: 5, points: 331, telePoints: 291, juryPoints: 40 }),
      entry('mk', { place: 7, points: 305, telePoints: 58, juryPoints: 247 }),
    ])!;
    expect(results.televoteWinner?.entry.item.country.key).toBe('no');
    expect(results.televoteWinner?.points).toBe(291);
    expect(results.juryWinner?.entry.item.country.key).toBe('mk');
  });

  it('has no results without placings or points', () => {
    expect(computeResults([entry('se'), entry('fi')])).toBeUndefined();
    expect(computeResults([])).toBeUndefined();
  });
});

describe('participationChanges', () => {
  const byYear = new Map([
    ['2018', new Set(['se', 'fi', 'ua', 'bg'])],
    ['2019', new Set(['se', 'fi', 'no'])],
    ['2020', new Set(['se', 'fi', 'ua', 'bg', 'no'])],
    ['2021', new Set(['se', 'ua', 'no', 'al'])],
  ]);
  const infoByYear = new Map([['2020', info('2020', { status: 'cancelled' })]]);

  it('measures a year against the last contest that was held', () => {
    const changes = participationChanges('2021', byYear, infoByYear)!;
    expect(changes.previousYear).toBe('2019');
    expect(changes.debuts.map((c) => c.key)).toEqual(['al']);
    expect(changes.returns.map((c) => c.key)).toEqual(['ua']);
    expect(changes.withdrawals.map((c) => c.key)).toEqual(['fi']);
  });

  it('counts a country new to the contest as a debut, not a return', () => {
    const changes = participationChanges('2019', byYear, infoByYear)!;
    expect(changes.debuts.map((c) => c.key)).toEqual(['no']);
    expect(changes.returns).toEqual([]);
    expect(changes.withdrawals.map((c) => c.key)).toEqual(['bg', 'ua']);
  });

  it('has nothing to compare the first contest against', () => {
    expect(participationChanges('2018', byYear, infoByYear)).toBeUndefined();
    expect(participationChanges('1990', byYear, infoByYear)).toBeUndefined();
  });
});

describe('countryCount', () => {
  it('counts a country once however many songs it sent', () => {
    expect(countryCount([entry('ch'), entry('ch'), entry('fr')])).toBe(2);
  });
});

describe('formatting', () => {
  it('formats a day without shifting it across time zones', () => {
    expect(formatDay('2019-05-18')).toBe('18 May');
    expect(formatDay('1956-05-24')).toBe('24 May');
  });

  it('joins semi-final days that share a month', () => {
    expect(
      formatShowDates(
        info('2019', { semiFinalDates: ['2019-05-14', '2019-05-16'], finalDate: '2019-05-18' }),
      ),
    ).toBe('Semis 14 & 16 May · Final 18 May');
  });

  it('names a single semi-final and a final-only year', () => {
    expect(
      formatShowDates(info('2004', { semiFinalDates: ['2004-05-12'], finalDate: '2004-05-15' })),
    ).toBe('Semi 12 May · Final 15 May');
    expect(formatShowDates(info('1969', { finalDate: '1969-03-29' }))).toBe('29 March');
    expect(formatShowDates(info('1969'))).toBeUndefined();
  });

  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 64, 70, 101].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '64th',
      '70th',
      '101st',
    ]);
  });
});
