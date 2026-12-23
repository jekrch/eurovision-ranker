import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Contestant } from '../../data/Contestant';
import { ContestInfo } from '../../data/ContestInfo';
import { CountryContestant } from '../../data/CountryContestant';
import { PoolEntry } from '../api/types';
import { fetchCountryContestantsByYear } from '../ContestantRepository';
import {
  defaultLockTime,
  hasPoolResults,
  maxPoolScore,
  POOL_YEARS,
  poolCandidates,
  poolLeaderboard,
  poolRounds,
  scorePicks,
  toLocalInput,
} from './poolScoring';

const entry = (key: string, contestant: Partial<Contestant>) =>
  ({
    id: key,
    country: { id: key, key, name: key, icon: '' },
    contestant,
  }) as CountryContestant;

/** c1 won, c2 came second, and so on to c26. */
const final = Array.from({ length: 26 }, (_, i) => entry(`c${i + 1}`, { finalsRank: i + 1 }));
const topTen = final.slice(0, 10).map((e) => e.country.key);
const total = (points: number[]) => points.reduce((a, b) => a + b, 0);

const prediction = (user_id: string, picks: string[]): PoolEntry => ({
  user_id,
  picks,
  submitted_at: '',
});

describe('scoring a final', () => {
  it('gives a perfect prediction the maximum', () => {
    expect(total(scorePicks(topTen, 'f', final))).toBe(110);
    expect(maxPoolScore('f')).toBe(110);
  });

  it('takes a point off for each place a pick is out by', () => {
    // c4 predicted 1st is 3 out; c1 predicted 2nd is 1 out and earns no winner's bonus
    expect(scorePicks(['c4', 'c1'], 'f', final)).toEqual([7, 9]);
  });

  it('gives nothing for a pick outside the real top 10', () => {
    expect(scorePicks(['c11', 'c26', 'nowhere'], 'f', final)).toEqual([0, 0, 0]);
  });
});

describe('scoring a semi-final', () => {
  const semis = [
    entry('in', { semiFinal: 1, finalsRank: 5 }),
    entry('withdrawn', { semiFinal: 1, runningFinal: 5 }),
    entry('out', { semiFinal: 1 }),
    entry('other', { semiFinal: 2, finalsRank: 1 }),
  ];

  it('gives a point for each qualifier, in any order', () => {
    const picks = ['out', 'other', 'withdrawn', 'in'];
    expect(scorePicks(picks, 'sf1', semis)).toEqual([0, 0, 1, 1]);
    expect(maxPoolScore('sf1')).toBe(10);
  });

  it('offers the countries competing in it, or all of them until that is known', () => {
    expect(poolCandidates('sf2', semis).map((e) => e.id)).toEqual(['other']);
    expect(poolCandidates('f', semis)).toHaveLength(4);
    expect(poolCandidates('sf1', [entry('x', {}), entry('y', {})])).toHaveLength(2);
  });
});

describe('the leaderboard', () => {
  it('puts the best score first and shares a place between equal ones', () => {
    const board = poolLeaderboard(
      [prediction('low', ['c26']), prediction('top', ['c1']), prediction('also-top', ['c1'])],
      'f',
      final,
    );
    expect(board.map((s) => [s.entry.user_id, s.total, s.place])).toEqual([
      ['top', 20, 1],
      ['also-top', 20, 1],
      ['low', 0, 3],
    ]);
  });

  it('waits for results', () => {
    expect(hasPoolResults('f', [entry('x', {})])).toBe(false);
    expect(hasPoolResults('sf1', [entry('x', { semiFinal: 1 })])).toBe(false);
    expect(hasPoolResults('f', final)).toBe(true);
  });
});

describe('the default lock time', () => {
  const info = {
    semiFinalDates: ['2027-05-11', '2027-05-13'],
    finalDate: '2027-05-15',
  } as ContestInfo;

  it('is the start of the show', () => {
    const now = new Date('2027-05-01T12:00:00Z');
    expect(defaultLockTime('f', info, now).toISOString()).toBe('2027-05-15T19:00:00.000Z');
    expect(defaultLockTime('sf2', info, now).toISOString()).toBe('2027-05-13T19:00:00.000Z');
  });

  it('is a day away when the show is over or has no known date', () => {
    const now = new Date('2027-06-01T12:00:00Z');
    const hours = (d: Date) => (d.getTime() - now.getTime()) / 3600_000;
    expect(hours(defaultLockTime('f', info, now))).toBe(24);
    expect(hours(defaultLockTime('sf1', undefined, now))).toBe(24);
  });

  it('survives the trip through a form field', () => {
    const date = new Date('2027-05-15T19:00:00Z');
    expect(new Date(toLocalInput(date))).toEqual(date);
  });
});

describe('the contest data', () => {
  const root = join(__dirname, '..', '..', '..', 'public');
  beforeAll(() => {
    vi.stubGlobal('fetch', async (url: string) => ({
      ok: true,
      text: async () => readFileSync(join(root, url.split('/').pop()!.split('?')[0]!), 'utf-8'),
    }));
  });
  afterAll(() => vi.unstubAllGlobals());

  it('can score every semi-final and the final that followed', async () => {
    const problems: string[] = [];
    for (const year of POOL_YEARS.filter((y) => poolRounds(y).length > 1)) {
      const entries = await fetchCountryContestantsByYear(year);
      for (const round of poolRounds(year)) {
        if (!hasPoolResults(round, entries)) problems.push(`${year} ${round} has no results`);
        if (round === 'f') continue;
        const keys = poolCandidates(round, entries).map((e) => e.country.key);
        const qualifiers = total(scorePicks(keys, round, entries));
        if (qualifiers !== 10) problems.push(`${year} ${round} has ${qualifiers} qualifiers`);
      }
    }
    expect(problems).toEqual([]);
  }, 20_000);
});
