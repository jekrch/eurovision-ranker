import Papa from 'papaparse';

import { fetchContestantCsv, fetchContestInfoCsv, fetchVoteCsv } from './CsvCache';
import { ContestInfo, ContestInfoCsvRow, parseContestInfoRow } from '../data/ContestInfo';
import { ContestId, DEFAULT_CONTEST } from '../data/Contests';
import { countries } from '../data/Countries';

const infoCache = new Map<ContestId, Promise<Map<string, ContestInfo>>>();

function parseCsv<T>(csv: string): T[] {
  if (!csv.trim()) return [];
  // papaparse is untyped here (src/modules/papaparse.d.ts)
  return (Papa.parse(csv, { header: true, skipEmptyLines: true }) as { data: T[] }).data;
}

/**
 * Every year's fact sheet for a contest, keyed by year. Empty for a contest
 * without an info file. Loaded once per contest.
 */
export function getContestInfo(
  contest: ContestId = DEFAULT_CONTEST,
): Promise<Map<string, ContestInfo>> {
  let promise = infoCache.get(contest);
  if (!promise) {
    promise = fetchContestInfoCsv(contest).then((csv) => {
      const byYear = new Map<string, ContestInfo>();
      parseCsv<ContestInfoCsvRow>(csv)
        .filter((row) => row.year?.trim())
        .forEach((row) => {
          const info = parseContestInfoRow(row);
          byYear.set(info.year, info);
        });
      return byYear;
    });
    // a failed download shouldn't stick: the next caller tries again
    promise.catch(() => infoCache.delete(contest));
    infoCache.set(contest, promise);
  }
  return promise;
}

/**
 * The country key a contestant row competed for. Most rows carry the alpha-2
 * key; a few carry the country's name instead (see fetchCountryByKey).
 */
function countryKeyOf(raw: string | undefined): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;
  if (/^[a-z]{2}$/i.test(value)) return value.toLowerCase();
  return countries.find((c) => c.name.toLowerCase() === value.toLowerCase())?.key;
}

/** One year's place in the all-contests timeline. */
export interface YearSummary {
  year: string;
  /** Country keys that entered. */
  countries: Set<string>;
  /** More than one on a tie (1969); empty when the data has no result. */
  winners: { countryKey: string; artist: string; song: string }[];
  /** The winners were worked out from final points, the data having no placings. */
  winnersFromPoints: boolean;
}

interface SummaryCsvRow {
  year?: string;
  to_country_id?: string;
  performer?: string;
  song?: string;
  place_final?: string;
  place_contest?: string;
}

const summaryCache = new Map<ContestId, Promise<Map<string, YearSummary>>>();
const loadedSummaries = new Map<ContestId, Map<string, YearSummary>>();

/** The year summaries if they've already loaded, readable during render. */
export function peekYearSummaries(contest: ContestId): Map<string, YearSummary> | undefined {
  return loadedSummaries.get(contest);
}

/**
 * Winners from a year's final votes, for a year whose contestant rows carry no
 * placings yet: the country (or countries, on a tie) with the most points.
 */
async function winnersFromVotes(
  contest: ContestId,
  year: string,
  rows: SummaryCsvRow[],
): Promise<YearSummary['winners']> {
  const csv = await fetchVoteCsv(year, contest);
  const totals = new Map<string, number>();
  parseCsv<{ year?: string; round?: string; to_country_id?: string; total_points?: string }>(
    csv,
  ).forEach((vote) => {
    if (vote.year !== year || vote.round !== 'f') return;
    const key = countryKeyOf(vote.to_country_id);
    const points = parseInt(vote.total_points ?? '', 10);
    if (!key || Number.isNaN(points)) return;
    totals.set(key, (totals.get(key) ?? 0) + points);
  });
  if (!totals.size) return [];

  const best = Math.max(...totals.values());
  return [...totals]
    .filter(([, points]) => points === best)
    .map(([key]) => {
      const row = rows.find((r) => countryKeyOf(r.to_country_id) === key);
      return { countryKey: key, artist: row?.performer ?? '', song: row?.song ?? '' };
    });
}

/**
 * Who entered and who won, for every year of a contest, from one read of the
 * contestant file. Placings follow the contestant repository: a year without
 * any `place_final` uses `place_contest` (see resolveFinalsRank), and a year
 * with neither falls back to its final votes.
 */
export function getYearSummaries(
  contest: ContestId = DEFAULT_CONTEST,
): Promise<Map<string, YearSummary>> {
  let promise = summaryCache.get(contest);
  if (!promise) {
    promise = Promise.all([fetchContestantCsv('', contest), getContestInfo(contest)]).then(
      async ([csv, info]) => {
        const rowsByYear = new Map<string, SummaryCsvRow[]>();
        parseCsv<SummaryCsvRow>(csv).forEach((row) => {
          const year = row.year?.trim();
          if (!year || !countryKeyOf(row.to_country_id)) return;
          const rows = rowsByYear.get(year) ?? [];
          rows.push(row);
          rowsByYear.set(year, rows);
        });

        const summaries = new Map<string, YearSummary>();
        for (const [year, rows] of rowsByYear) {
          const hasFinal = rows.some((r) => r.place_final?.trim());
          const placeOf = (r: SummaryCsvRow) =>
            (hasFinal ? r.place_final : r.place_contest)?.trim();
          let winners = rows
            .filter((r) => placeOf(r) === '1')
            .map((r) => ({
              countryKey: countryKeyOf(r.to_country_id)!,
              artist: r.performer ?? '',
              song: r.song ?? '',
            }));
          let winnersFromPoints = false;

          if (!winners.length && info.get(year)?.status !== 'cancelled') {
            winners = await winnersFromVotes(contest, year, rows);
            winnersFromPoints = winners.length > 0;
          }

          summaries.set(year, {
            year,
            countries: new Set(rows.map((r) => countryKeyOf(r.to_country_id)!)),
            winners,
            winnersFromPoints,
          });
        }
        loadedSummaries.set(contest, summaries);
        return summaries;
      },
    );
    promise.catch(() => summaryCache.delete(contest));
    summaryCache.set(contest, promise);
  }
  return promise;
}

/**
 * The countries that entered each year of a contest, keyed by year, so a fact
 * sheet can tell debuts, returns and withdrawals apart.
 */
export function getParticipationByYear(
  contest: ContestId = DEFAULT_CONTEST,
): Promise<Map<string, Set<string>>> {
  return getYearSummaries(contest).then(
    (summaries) => new Map([...summaries].map(([year, s]) => [year, s.countries])),
  );
}
