import { CountryContestant } from '../../data/CountryContestant';
import { SharedRanking } from '../api/types';
import {
  Ballot,
  busiestYear,
  byAveragePlace,
  groupBallots,
  groupStandings,
  groupYears,
  mostDivisive,
  revealBoard,
  revealStepCount,
} from './groupResults';

// real country ids, so stored rankings decode the way they do on the site
const IDS = 'abcdefghijkl'.split('');
const entries = IDS.map(
  (id) =>
    ({
      id,
      country: { id, name: `Country ${id}`, key: id + id, icon: '' },
      contestant: null,
    }) as CountryContestant,
);

const shared = (
  user_id: string,
  ranking: string,
  year = 2026,
  shared_at = '2026-05-01T00:00:00Z',
) =>
  ({
    ranking_id: `${user_id}-${ranking}-${shared_at}`,
    user_id,
    name: `${user_id}'s`,
    year,
    ranking,
    shared_at,
  }) as SharedRanking;

const ballot = (userId: string, order: string): Ballot => ({
  userId,
  rankingId: userId,
  rankingName: '',
  order: order.split(''),
});

const esc2026 = { contest: 'esc', year: '2026' } as const;

describe('group years', () => {
  it('lists each contest year with the number of members who ranked it, newest first', () => {
    const years = groupYears([
      shared('ann', '?r=abc', 2025),
      shared('ann', '?r=cba', 2025),
      shared('ben', '?r=abc', 2025),
      shared('ann', '?r=abc', 2026),
      shared('ann', '?r=abc&ct=asia', 2026),
    ]);
    expect(years.map((y) => [y.contest, y.year, y.voters])).toEqual([
      ['asia', '2026', 1],
      ['esc', '2026', 1],
      ['esc', '2025', 2],
    ]);
    expect(busiestYear(years)?.year).toBe('2025');
  });

  it('leaves out rankings of songs from many years, and empty ones', () => {
    expect(groupYears([shared('ann', '?r=>abcdef'), shared('ann', '?r=')])).toEqual([]);
  });

  it('has no year to open on when nothing is shared', () => {
    expect(busiestYear([])).toBeUndefined();
  });
});

describe('group ballots', () => {
  it('counts one vote per member: the ranking they shared last', () => {
    const older = shared('ann', '?r=abc', 2026, '2026-05-01T00:00:00Z');
    const newer = shared('ann', '?r=cba', 2026, '2026-05-09T00:00:00Z');
    for (const order of [
      [older, newer],
      [newer, older],
    ]) {
      const ballots = groupBallots(order, esc2026, entries);
      expect(ballots.map((b) => b.order.join(''))).toEqual(['cba']);
    }
  });

  it('only takes votes for the chosen contest and year', () => {
    const list = [
      shared('ann', '?r=abc', 2025),
      shared('ben', '?r=abc&ct=asia'),
      shared('cat', '?r=bca'),
    ];
    expect(groupBallots(list, esc2026, entries).map((b) => b.userId)).toEqual(['cat']);
  });

  it('ignores countries that were not in the contest', () => {
    const [vote] = groupBallots([shared('ann', '?r=azb')], esc2026, entries);
    expect(vote!.order).toEqual(['a', 'b']);
  });
});

describe('group standings', () => {
  it('gives each top 10 the Eurovision points and the rest nothing', () => {
    const standings = groupStandings([ballot('ann', IDS.join(''))], entries);
    expect(standings.map((s) => s.points)).toEqual([12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0]);
  });

  it('leaves out entries nobody ranked', () => {
    const standings = groupStandings([ballot('ann', 'ab')], entries);
    expect(standings.map((s) => s.entry.id)).toEqual(['a', 'b']);
  });

  it('breaks a tie on points by the number of twelves', () => {
    // a: 12 + 8, b: 10 + 10
    const standings = groupStandings([ballot('ann', 'abc'), ballot('ben', 'cba')], entries);
    expect(standings.find((s) => s.entry.id === 'a')!.points).toBe(20);
    expect(standings.find((s) => s.entry.id === 'b')!.points).toBe(20);
    expect(standings.map((s) => s.entry.id)).toEqual(['a', 'c', 'b']);
  });

  it('counts an entry someone left out as below the last one they ranked', () => {
    const standings = groupStandings([ballot('ann', 'ab'), ballot('ben', 'a')], entries);
    // ben ranked 1 of 12, so b sits midway through places 2 to 12
    expect(standings.find((s) => s.entry.id === 'b')!.averagePlace).toBe((2 + 7) / 2);
    expect(byAveragePlace(standings)[0]!.entry.id).toBe('a');
  });

  it('finds the entry members place furthest apart', () => {
    const standings = groupStandings([ballot('ann', 'abcd'), ballot('ben', 'bcda')], entries);
    expect(mostDivisive(standings)?.entry.id).toBe('a');
  });

  it('calls nothing divisive when everyone agrees', () => {
    const standings = groupStandings([ballot('ann', 'abc'), ballot('ben', 'abc')], entries);
    expect(mostDivisive(standings)).toBeUndefined();
  });
});

describe('the reveal', () => {
  const ballots = [ballot('ann', 'abc'), ballot('ben', 'cab')];
  const board = (step: number) =>
    revealBoard(ballots, entries, step).map((r) => [r.entry.id, r.points, r.latest]);

  it('starts with every scoring entry on nothing', () => {
    expect(board(0)).toEqual([
      ['a', 0, undefined],
      ['b', 0, undefined],
      ['c', 0, undefined],
    ]);
  });

  it("holds back each member's twelve until the lower points are out", () => {
    expect(board(1)).toEqual([
      ['b', 10, 10],
      ['c', 8, 8],
      ['a', 0, undefined],
    ]);
    expect(board(2)[0]).toEqual(['a', 12, 12]);
  });

  it('ends on the same points as the results', () => {
    const final = revealBoard(ballots, entries, revealStepCount(ballots));
    const results = groupStandings(ballots, entries);
    expect(new Map(final.map((r) => [r.entry.id, r.points]))).toEqual(
      new Map(results.map((s) => [s.entry.id, s.points])),
    );
  });
});
