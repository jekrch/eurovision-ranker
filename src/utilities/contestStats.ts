import { ContestInfo } from '../data/ContestInfo';
import { countries } from '../data/Countries';
import { Country } from '../data/Country';
import { CountryContestant } from '../data/CountryContestant';

/** One entry of a contest year, with the figures the fact sheet reads. */
export interface StatEntry {
  item: CountryContestant;
  /** Placement in the final; undefined for an entry that didn't reach it. */
  place?: number;
  /** Final points in total, and split into televote and jury where known. */
  points?: number;
  telePoints?: number;
  juryPoints?: number;
}

export interface PlacedEntry extends StatEntry {
  place: number;
}

export interface SplitWinner {
  entry: StatEntry;
  points: number;
}

export interface ContestResults {
  /** Winners first (more than one on a tie), then a sole runner-up and third. */
  podium: PlacedEntry[];
  /** More than one entry placed first (1969). */
  tie: boolean;
  /** Winner's points minus the runner-up's, when both are known and alone. */
  margin?: number;
  /** The sole entry in last place, when it isn't already on the podium. */
  last?: PlacedEntry;
  televoteWinner?: SplitWinner;
  juryWinner?: SplitWinner;
  /** Placings were worked out from final points, the data having none. */
  placesFromPoints: boolean;
  finalists: number;
}

/**
 * Standard competition ranking by points (1, 2, 2, 4): the fallback for years
 * whose contestant data has vote totals but no placings yet.
 */
function placeByPoints(entries: StatEntry[]): PlacedEntry[] {
  const scored = entries
    .filter((e) => e.points !== undefined)
    .sort((a, b) => b.points! - a.points!);
  return scored.map((entry) => ({
    ...entry,
    place: scored.findIndex((e) => e.points === entry.points) + 1,
  }));
}

/** the entry with the most of a split's points, when one stands alone */
function splitWinner(
  entries: StatEntry[],
  points: (e: StatEntry) => number | undefined,
): SplitWinner | undefined {
  const scored = entries.filter((e) => points(e) !== undefined);
  if (!scored.length) return undefined;
  const best = Math.max(...scored.map((e) => points(e)!));
  const top = scored.filter((e) => points(e) === best);
  return top.length === 1 ? { entry: top[0]!, points: best } : undefined;
}

/**
 * The results of a contest year, or undefined when it has none to show (not
 * held, not yet held, or no placings or points in the data).
 */
export function computeResults(entries: StatEntry[]): ContestResults | undefined {
  let placed: PlacedEntry[] = entries
    .filter((e): e is PlacedEntry => e.place !== undefined)
    .sort((a, b) => a.place - b.place);
  let placesFromPoints = false;

  if (!placed.length) {
    placed = placeByPoints(entries);
    placesFromPoints = true;
  }
  if (!placed.length) return undefined;

  const at = (place: number) => placed.filter((e) => e.place === place);
  const winners = at(1);
  if (!winners.length) return undefined;

  const tie = winners.length > 1;
  const podium = [...winners];
  // a place shared by several entries isn't a placing worth naming (1956 put
  // every entry but the winner second)
  if (!tie) {
    for (const place of [2, 3]) {
      const holders = at(place);
      if (holders.length === 1) podium.push(holders[0]!);
    }
  }

  const winner = winners[0]!;
  const runnerUp = podium.find((e) => e.place === 2);
  const margin =
    !tie && runnerUp && winner.points !== undefined && runnerUp.points !== undefined
      ? winner.points - runnerUp.points
      : undefined;

  const lastPlace = placed[placed.length - 1]!.place;
  const lastHolders = at(lastPlace);
  const last = lastPlace > 3 && lastHolders.length === 1 ? lastHolders[0] : undefined;

  return {
    podium,
    tie,
    margin,
    last,
    televoteWinner: splitWinner(placed, (e) => e.telePoints),
    juryWinner: splitWinner(placed, (e) => e.juryPoints),
    placesFromPoints,
    finalists: placed.length,
  };
}

export interface ParticipationChanges {
  debuts: Country[];
  returns: Country[];
  withdrawals: Country[];
  /** The contest these were measured against. */
  previousYear: string;
}

function toCountries(keys: Iterable<string>): Country[] {
  return [...keys]
    .map((key) => countries.find((c) => c.key === key))
    .filter((c): c is Country => !!c)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Who debuted, came back or stayed away in a year, measured against the last
 * contest that was actually held (2021 is measured against 2019, not the
 * cancelled 2020). Undefined for the first contest.
 */
export function participationChanges(
  year: string,
  byYear: Map<string, Set<string>>,
  info: Map<string, ContestInfo>,
): ParticipationChanges | undefined {
  const current = byYear.get(year);
  if (!current) return undefined;

  const held = [...byYear.keys()]
    .filter((y) => y < year && info.get(y)?.status !== 'cancelled')
    .sort();
  const previousYear = held[held.length - 1];
  if (!previousYear) return undefined;

  const previous = byYear.get(previousYear)!;
  const before = new Set(held.flatMap((y) => [...byYear.get(y)!]));

  return {
    debuts: toCountries([...current].filter((k) => !before.has(k))),
    returns: toCountries([...current].filter((k) => before.has(k) && !previous.has(k))),
    withdrawals: toCountries([...previous].filter((k) => !current.has(k))),
    previousYear,
  };
}

/** Distinct countries in a year (1956 sent two songs from each). */
export function countryCount(entries: StatEntry[]): number {
  return new Set(entries.map((e) => e.item.country.key)).size;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** '2019-05-18' as '18 May'. Parsed as UTC so no timezone shifts the day. */
export function formatDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date);
}

/** A year's show dates as one line: 'Semis 14 & 16 May · Final 18 May'. */
export function formatShowDates(info: ContestInfo): string | undefined {
  const final = info.finalDate ? formatDay(info.finalDate) : undefined;
  if (!info.semiFinalDates.length) return final;

  const semis = info.semiFinalDates.map(formatDay);
  // '14 May & 16 May' reads as '14 & 16 May' when the month is shared
  const months = semis.map((d) => d.split(' ').slice(1).join(' '));
  const semiText =
    semis.length > 1 && months.every((m) => m === months[0])
      ? `${semis.map((d) => d.split(' ')[0]).join(' & ')} ${months[0]}`
      : semis.join(' & ');
  const label = semis.length > 1 ? 'Semis' : 'Semi';

  return final ? `${label} ${semiText} · Final ${final}` : `${label} ${semiText}`;
}

/** '1st', '2nd', '64th' */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}
