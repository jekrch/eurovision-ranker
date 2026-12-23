import { supportedYears } from '../../data/Contestants';
import { ContestInfo } from '../../data/ContestInfo';
import { CountryContestant } from '../../data/CountryContestant';
import { PoolEntry, PoolRound } from '../api/types';

/** How many countries a prediction names. The API holds predictions to it too. */
export const POOL_PICKS = 10;
const WINNER_BONUS = 10;

/** The first year with two semi-finals. */
const FIRST_TWO_SEMIS_YEAR = 2008;

/** Years a pool can be about: 1956 sent two songs a country, and 2020 wasn't held. */
export const POOL_YEARS = supportedYears.filter((y) => y !== '1956' && y !== '2020');

export const ROUND_LABELS: Record<PoolRound, string> = {
  f: 'Final',
  sf1: 'Semi-final 1',
  sf2: 'Semi-final 2',
};

export function poolRounds(year: string): PoolRound[] {
  return Number(year) >= FIRST_TWO_SEMIS_YEAR ? ['f', 'sf1', 'sf2'] : ['f'];
}

const semiNumber = (round: PoolRound) => (round === 'f' ? undefined : Number(round.slice(2)));

/** The entries to pick from. Until a semi-final's line-up is in the data, that's all of them. */
export function poolCandidates(
  round: PoolRound,
  entries: CountryContestant[],
): CountryContestant[] {
  const semi = semiNumber(round);
  if (!semi || !entries.some((e) => e.contestant?.semiFinal)) return entries;
  return entries.filter((e) => e.contestant?.semiFinal === semi);
}

/** In the final's running order, or placed in it: 2024's Dutch entry qualified but never sang. */
const qualified = (e: CountryContestant) =>
  e.contestant?.finalsRank !== undefined || e.contestant?.runningFinal !== undefined;

/** Whether the data has the results a pool is scored against. */
export function hasPoolResults(round: PoolRound, entries: CountryContestant[]): boolean {
  if (round === 'f') return entries.some((e) => e.contestant?.finalsRank === 1);
  const semi = semiNumber(round);
  return entries.some((e) => e.contestant?.semiFinal === semi && qualified(e));
}

/**
 * Points for each pick, in order. In a final, a pick that made the real top 10
 * earns 10 less the places it's off by, and the right winner 10 more. In a
 * semi-final each qualifier earns one.
 */
export function scorePicks(
  picks: string[],
  round: PoolRound,
  entries: CountryContestant[],
): number[] {
  const byKey = new Map(entries.map((e) => [e.country.key, e]));
  return picks.map((key, i) => {
    const entry = byKey.get(key);
    if (!entry) return 0;
    if (round !== 'f') {
      return entry.contestant?.semiFinal === semiNumber(round) && qualified(entry) ? 1 : 0;
    }
    const place = entry.contestant?.finalsRank;
    if (place === undefined || place > POOL_PICKS) return 0;
    const off = Math.abs(place - (i + 1));
    return POOL_PICKS - off + (i === 0 && place === 1 ? WINNER_BONUS : 0);
  });
}

export const maxPoolScore = (round: PoolRound) =>
  round === 'f' ? POOL_PICKS * POOL_PICKS + WINNER_BONUS : POOL_PICKS;

export interface PoolScore {
  entry: PoolEntry;
  points: number[];
  total: number;
  /** Shared by everyone with the same total. */
  place: number;
}

export function poolLeaderboard(
  predictions: PoolEntry[],
  round: PoolRound,
  entries: CountryContestant[],
): PoolScore[] {
  const scored = predictions
    .map((entry) => {
      const points = scorePicks(entry.picks, round, entries);
      return { entry, points, total: points.reduce((sum, p) => sum + p, 0) };
    })
    .sort((a, b) => b.total - a.total);
  return scored.map((s) => ({ ...s, place: scored.findIndex((o) => o.total === s.total) + 1 }));
}

/** The shows start at 21:00 Central European Summer Time. */
const SHOW_START = 'T19:00:00Z';

/** When a new pool should lock: as its show starts, or in a day if that has passed. */
export function defaultLockTime(
  round: PoolRound,
  info: ContestInfo | undefined,
  now: Date = new Date(),
): Date {
  const semi = semiNumber(round);
  const day = semi ? info?.semiFinalDates[semi - 1] : info?.finalDate;
  const start = day ? new Date(`${day}${SHOW_START}`) : undefined;
  if (start && start > now) return start;
  const tomorrow = new Date(now.getTime() + 24 * 3600_000);
  tomorrow.setMinutes(0, 0, 0);
  return tomorrow;
}

/** A date as a datetime-local input's value, in the viewer's time zone. */
export function toLocalInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
