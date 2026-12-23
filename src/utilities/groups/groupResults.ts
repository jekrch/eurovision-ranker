import { ContestId } from '../../data/Contests';
import { CountryContestant } from '../../data/CountryContestant';
import { parseStoredRanking, storedRankingContest } from '../api/rankingParams';
import { SharedRanking } from '../api/types';
import { getRankingComparison } from '../RankAnalyzer';
import { convertRankingsStrToArray } from '../UrlUtil';

/** What a ballot's 1st to 10th places are worth. */
export const POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

export interface GroupContestYear {
  contest: ContestId;
  year: string;
  /** Members with a ranking for the year. */
  voters: number;
}

/** One member's vote: their newest ranking for the year. */
export interface Ballot {
  userId: string;
  rankingId: string;
  rankingName: string;
  /** Ids of the year's entries, best first. */
  order: string[];
}

export interface Standing {
  entry: CountryContestant;
  points: number;
  twelves: number;
  /** Ballots that ranked the entry at all. */
  voters: number;
  /** Over every ballot; one that left the entry out counts as below its last place. */
  averagePlace: number;
  /** Standard deviation of those places. */
  spread: number;
}

/**
 * The ranking's order, or nothing if it isn't of a single year: a ranking of
 * songs from many years can't vote in one of them.
 */
function rankedIds(r: SharedRanking): string[] {
  const code = parseStoredRanking(r.ranking ?? '').get('r') ?? '';
  return code.startsWith('>') ? [] : convertRankingsStrToArray(code);
}

/** The contest years the group has rankings for, newest first. */
export function groupYears(shared: SharedRanking[]): GroupContestYear[] {
  const voters = new Map<string, Set<string>>();
  for (const r of shared) {
    if (!r.year || !r.user_id || !rankedIds(r).length) continue;
    const key = `${storedRankingContest(r.ranking)}:${r.year}`;
    voters.set(key, (voters.get(key) ?? new Set()).add(r.user_id));
  }
  return [...voters]
    .map(([key, ids]) => {
      const [contest, year] = key.split(':') as [ContestId, string];
      return { contest, year, voters: ids.size };
    })
    .sort((a, b) => Number(b.year) - Number(a.year) || a.contest.localeCompare(b.contest));
}

/** The year to open on: the one most members have ranked, the newest on a tie. */
export function busiestYear(years: GroupContestYear[]): GroupContestYear | undefined {
  return years.reduce<GroupContestYear | undefined>(
    (best, y) => (!best || y.voters > best.voters ? y : best),
    undefined,
  );
}

/** Each member's vote for a year. The ranking they shared last is the one that counts. */
export function groupBallots(
  shared: SharedRanking[],
  { contest, year }: Pick<GroupContestYear, 'contest' | 'year'>,
  entries: CountryContestant[],
): Ballot[] {
  const known = new Set(entries.map((e) => e.id));
  const newest = new Map<string, { ballot: Ballot; at: number }>();
  for (const r of shared) {
    if (!r.user_id || String(r.year) !== year || storedRankingContest(r.ranking) !== contest) {
      continue;
    }
    const order = rankedIds(r).filter((id) => known.has(id));
    if (!order.length) continue;
    const at = new Date(r.shared_at).getTime() || 0;
    const current = newest.get(r.user_id);
    if (current && current.at >= at) continue;
    newest.set(r.user_id, {
      at,
      ballot: { userId: r.user_id, rankingId: r.ranking_id, rankingName: r.name, order },
    });
  }
  return [...newest.values()].map((v) => v.ballot);
}

const byName = (a: Standing, b: Standing) =>
  a.entry.country.name.localeCompare(b.entry.country.name);

/** Every entry that somebody ranked, by points; ties go to more twelves, then the better average. */
export function groupStandings(ballots: Ballot[], entries: CountryContestant[]): Standing[] {
  return entries
    .map((entry) => {
      const ranks = ballots.map((b) => b.order.indexOf(entry.id));
      // an entry left off a ballot shares the places below it
      const places = ballots.map((b, i) =>
        ranks[i]! >= 0 ? ranks[i]! + 1 : (b.order.length + 1 + entries.length) / 2,
      );
      const averagePlace = places.reduce((sum, p) => sum + p, 0) / (places.length || 1);
      const variance =
        places.reduce((sum, p) => sum + (p - averagePlace) ** 2, 0) / (places.length || 1);
      return {
        entry,
        points: ranks.reduce((sum, rank) => sum + (POINTS[rank] ?? 0), 0),
        twelves: ranks.filter((rank) => rank === 0).length,
        voters: ranks.filter((rank) => rank >= 0).length,
        averagePlace,
        spread: Math.sqrt(variance),
      };
    })
    .filter((s) => s.voters > 0)
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.twelves - a.twelves ||
        a.averagePlace - b.averagePlace ||
        byName(a, b),
    );
}

export function byAveragePlace(standings: Standing[]): Standing[] {
  return [...standings].sort(
    (a, b) => a.averagePlace - b.averagePlace || b.points - a.points || byName(a, b),
  );
}

/** The entry members disagree on most, when at least two of them ranked it. */
export function mostDivisive(standings: Standing[]): Standing | undefined {
  return standings
    .filter((s) => s.voters > 1 && s.spread > 0)
    .reduce<Standing | undefined>((top, s) => (!top || s.spread > top.spread ? s : top), undefined);
}

export interface Agreement {
  a: string;
  b: string;
  /** 0 to 100, scored as in the Analyze tab. */
  percent: number;
}

/** How alike each pair of members voted, most alike first. */
export async function groupAgreement(ballots: Ballot[], year: string): Promise<Agreement[]> {
  const pairs = ballots.flatMap((a, i) => ballots.slice(i + 1).map((b) => [a, b] as const));
  const scored = await Promise.all(
    pairs.map(async ([a, b]) => ({
      a: a.userId,
      b: b.userId,
      percent: (await getRankingComparison(year, a.order.join(''), b.order.join('')))
        .percentSimilarity,
    })),
  );
  return scored.filter((s) => Number.isFinite(s.percent)).sort((x, y) => y.percent - x.percent);
}

/**
 * The reveal goes ballot by ballot in two steps, as on the night: 1 to 10
 * points together, then the twelve.
 */
export const revealStepCount = (ballots: Ballot[]) => ballots.length * 2;

export interface RevealedBallot {
  ballot: Ballot;
  /** The twelve is out too, not just 1 to 10. */
  complete: boolean;
}

export function revealedBallots(ballots: Ballot[], step: number): RevealedBallot[] {
  return ballots
    .slice(0, Math.ceil(step / 2))
    .map((ballot, i) => ({ ballot, complete: step >= (i + 1) * 2 }));
}

export interface RevealRow {
  entry: CountryContestant;
  points: number;
  /** What the ballot being read out has just given it. */
  latest?: number;
}

/** The scoreboard after a number of reveal steps, over the entries that end up with points. */
export function revealBoard(
  ballots: Ballot[],
  entries: CountryContestant[],
  step: number,
): RevealRow[] {
  const revealed = revealedBallots(ballots, step);
  const current = revealed[revealed.length - 1];
  const pointsFrom = ({ ballot, complete }: RevealedBallot, id: string) => {
    const rank = ballot.order.indexOf(id);
    return rank === 0 && !complete ? 0 : (POINTS[rank] ?? 0);
  };
  return entries
    .filter((e) => ballots.some((b) => b.order.slice(0, POINTS.length).includes(e.id)))
    .map((entry) => ({
      entry,
      points: revealed.reduce((sum, r) => sum + pointsFrom(r, entry.id), 0),
      latest: (current && pointsFrom(current, entry.id)) || undefined,
    }))
    .sort(
      (a, b) => b.points - a.points || a.entry.country.name.localeCompare(b.entry.country.name),
    );
}
