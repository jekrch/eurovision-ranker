import Papa from 'papaparse';

import { Contestant, ContestantData } from '../data/Contestant';
import { ContestId, DEFAULT_CONTEST, sanitizeYear } from '../data/Contests';
import { countries } from '../data/Countries';
import { CountryContestant } from '../data/CountryContestant';
import { SongDetails } from '../data/SongDetails';
import { fetchContestantCsv, fetchLyricsCsv } from './CsvCache';
import { logger } from './logger';
import { getUrlParam } from './UrlUtil';
import { assignVotesByContestants } from './VoteProcessor';

/** Shape of a row parsed from the contestants CSV (all cells are strings). */
/** Minimal structural view of a PapaParse result (only `data` is consumed). */
interface CsvParseResult<T> {
  data: T[];
}

interface ContestantCsvRow {
  id: string;
  year: string;
  to_country_id: string;
  performer: string;
  song: string;
  youtube_url: string;
  place_contest: string;
  place_final: string;
  place_sf: string;
  points_final: string;
  points_tele_final: string;
  points_jury_final: string;
  yearCountry?: string;
  [key: string]: string | undefined;
}

/** CSV cells are strings; parse a numeric column into a number (or undefined when blank/NaN). */
function parseOptionalInt(value: string | undefined): number | undefined {
  if (value === undefined || value === '') return undefined;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? undefined : parsed;
}

export async function fetchCountryContestantsByYear(
  year: string,
  voteCode: string = '',
  contest: ContestId = DEFAULT_CONTEST,
): Promise<CountryContestant[]> {
  // // if we're requesting the cached year and there's no source country in
  // // the vote code, return an already parsed json array (for performance)
  // if (
  //   sanitizeYear(year) === cachedYear &&
  //   !voteCodeHasSourceCountry(voteCode)
  // ) {
  //   return clone(initialCountryContestantCache);
  // }

  return await fetchAndProcessCountryContestants(year, voteCode, contest);
}

export async function fetchAndProcessCountryContestants(
  year: string,
  voteCode: string,
  contest: ContestId = DEFAULT_CONTEST,
) {
  const contestants: Contestant[] = await getContestantsByYear(year, contest);

  return await mapContestantsWithVotes(contestants, voteCode);
}

async function mapContestantsWithVotes(contestants: Contestant[], voteCode?: string) {
  const countryContestants: CountryContestant[] = contestants
    .map((contestant) => {
      // special handling for 1956 where two contestants were sent for each participating nation
      const secondaryContestant =
        sanitizeYear(contestant.year!) === '1956' && contestant.countryKey.endsWith('2');

      let contestantCountryKey = contestant.countryKey;

      if (secondaryContestant) {
        // I appended '2' to the end of each secondary contestant's country key (e.g. fr and fr2)
        contestantCountryKey = contestantCountryKey.slice(0, -2);
      }

      const country = fetchCountryByKey(contestantCountryKey, contestant);

      if (!country) {
        throw new Error(
          `No matching country found for contestant with countryKey: ${contestant.countryKey}`,
        );
      }

      if (secondaryContestant) {
        // if this is a secondary contestant reflect this in the country name
        // to better distinguish them
        const countryB = { ...country };
        countryB.name += ' (2)';
        return {
          id: '_' + country.id,
          uid: contestant?.id,
          country: countryB,
          contestant: contestant,
        };
      } else {
        return {
          id: country.id,
          uid: contestant?.id,
          country: country,
          contestant: contestant,
        };
      }
    })
    .sort((a, b) => a.country.name.localeCompare(b.country.name));

  // add votes if requested
  // countryContestants = await assignVotesByCode(
  //   countryContestants, voteCode ?? ''
  // );

  const newCountryContestants = await assignVotesByContestants(countryContestants, voteCode ?? '');

  return newCountryContestants;
}

function fetchCountryByKey(contestantCountryKey: string, contestant: Contestant) {
  let country = countries.find((country) => country.key === contestantCountryKey);

  // some countries in the dataset have their name used as their two character
  // country code. if we couldn't find the country using the code, try using
  // the name, and fix the field assignment
  if (!country) {
    // consolidate cz on Czechia
    if (contestant.countryKey?.toLowerCase() === 'czech republic') {
      contestant.countryKey = 'Czechia';
    }

    country = countries.find((country) => country.name === contestant.countryKey);

    if (country) {
      contestant.countryKey = country.key;
    }
  }

  return country;
}

async function getContestantsByYear(year: string, contest: ContestId): Promise<Contestant[]> {
  year = sanitizeYear(year, contest);
  return await getContestantsForYear(year, contest);
}

// shared cache for contestants, keyed by `${contest}:${year}`
const contestantCache: { [contestYear: string]: Contestant[] } = {};
const individualContestantCache: { [id: string]: Contestant } = {};

/**
 * parses CSV data and processes contestants
 *
 * @param results - parsed CSV data
 * @param filterFn - function to filter relevant rows
 * @returns processed contestants
 */
function processContestants(
  results: CsvParseResult<ContestantCsvRow>,
  filterFn: (row: ContestantCsvRow) => boolean,
  contest: ContestId = DEFAULT_CONTEST,
): Contestant[] {
  const tempStorage = new Map<string, Contestant>();
  // scan every row, not just the filtered ones: whether a year carries finals
  // placements is a property of the year, and callers may filter down to a
  // single country or a handful of ids.
  const yearsWithFinalsPlacements = collectYearsWithFinalsPlacements(results.data);

  results.data.filter(filterFn).forEach((row: ContestantCsvRow) => {
    const year = row.year;
    const countryKey = row.to_country_id;
    const id = `${year}-${countryKey}`;
    row.yearCountry = id;
    if (!tempStorage.has(id)) {
      // create a new entry
      tempStorage.set(id, createContestant(row, yearsWithFinalsPlacements, contest));
    } else {
      handleDuplicateEntry(tempStorage, id, row, yearsWithFinalsPlacements, contest);
    }
  });

  return Array.from(tempStorage.values());
}

/**
 * Years whose rows populate `place_final`. Some years supply only
 * `place_contest`, and for those it holds the finals placement (blank for
 * eliminated entries) rather than a whole-contest ordering, so it stands in as
 * the finals placement. See `resolveFinalsRank`.
 */
function collectYearsWithFinalsPlacements(rows: ContestantCsvRow[]): Set<string> {
  const years = new Set<string>();
  rows.forEach((row) => {
    if (row.place_final?.length) {
      years.add(row.year);
    }
  });
  return years;
}

/**
 * Placement in the grand final, left undefined for entries that never reached
 * it. `place_contest` orders the whole field — an entry knocked out in a semi
 * still gets one — so it can only stand in for a year that supplies no
 * `place_final` at all.
 */
function resolveFinalsRank(
  row: ContestantCsvRow,
  yearsWithFinalsPlacements: Set<string>,
): number | undefined {
  if (yearsWithFinalsPlacements.has(row.year)) {
    return parseOptionalInt(row.place_final);
  }
  return parseOptionalInt(row.place_contest);
}

/**
 * creates a contestant object from a row of data
 *
 * @param row - CSV row data
 * @returns contestant object
 */
function createContestant(
  row: ContestantCsvRow,
  yearsWithFinalsPlacements: Set<string>,
  contest: ContestId = DEFAULT_CONTEST,
): Contestant {
  const contestantData: ContestantData = {
    id: row.id,
    countryKey: row.to_country_id,
    artist: row.performer,
    song: row.song,
    youtube: row.youtube_url,
    finalsRank: resolveFinalsRank(row, yearsWithFinalsPlacements),
    contestRank: parseOptionalInt(row.place_contest),
    semiFinalsRank: parseOptionalInt(row.place_sf),
    semiFinal: parseOptionalInt(row.sf_num),
    runningFinal: parseOptionalInt(row.running_final),
    year: row.year,
    contest,
    votes: {
      round: 'Final',
      year: row.year,
      totalPoints: parseOptionalInt(row.points_final),
      telePoints: parseOptionalInt(row.points_tele_final),
      juryPoints: parseOptionalInt(row.points_jury_final),
    },
  };

  return new Contestant(contestantData);
}

/**
 * handles duplicate entries in the data
 *
 * @param tempStorage - map of processed contestants
 * @param id - contestant ID
 * @param row - CSV row data
 */
function handleDuplicateEntry(
  tempStorage: Map<string, Contestant>,
  id: string,
  row: ContestantCsvRow,
  yearsWithFinalsPlacements: Set<string>,
  contest: ContestId,
): void {
  const [year, countryKey] = id.split('-');
  if (year !== '1956') {
    logger.debug('dupe found ' + year + ' ' + countryKey);
    // update the existing entry
    const existingEntry = tempStorage.get(id)!;
    if (row.place_contest) {
      existingEntry.contestRank = parseOptionalInt(row.place_contest);
    }
    const finalsRank = resolveFinalsRank(row, yearsWithFinalsPlacements);
    if (finalsRank !== undefined) {
      existingEntry.finalsRank = finalsRank;
    }
    if (row.place_sf) {
      existingEntry.semiFinalsRank = parseOptionalInt(row.place_sf);
    }
  } else {
    // since 1956 had two songs per country, allow country dupes here
    // tempStorage.set(`${id}-2`, {
    //   ...createContestant(row),
    //   countryKey: `${countryKey}-2`,
    // });
    const contestant = createContestant(row, yearsWithFinalsPlacements, contest);
    contestant.countryKey = `${countryKey}-2`;
    tempStorage.set(`${id}-2`, contestant);
  }
}

/**
 * fetches and parses contestant CSV data
 *
 * @returns promise resolving to parsed CSV data
 */
function fetchAndParseCsv(
  year: string = '',
  contest: ContestId = DEFAULT_CONTEST,
): Promise<CsvParseResult<ContestantCsvRow>> {
  return new Promise((resolve, reject) => {
    fetchContestantCsv(year, contest)
      .then((response) => response)
      .then((csvString) => {
        Papa.parse(csvString, {
          header: true,
          complete: (results: CsvParseResult<ContestantCsvRow>) => resolve(results),
          error: (error: Error) => reject(error),
        });
      })
      .catch((error) => reject(error));
  });
}

/**
 * returns all contestants for the provided year of a contest
 * caches each result set by contest and year
 *
 * @param year
 * @param contest
 * @returns promise resolving to an array of contestants
 */
export function getContestantsForYear(
  year: string,
  contest: ContestId = DEFAULT_CONTEST,
): Promise<Contestant[]> {
  const cacheKey = `${contest}:${year}`;
  if (contestantCache[cacheKey]) {
    return Promise.resolve(contestantCache[cacheKey]);
  }

  return fetchAndParseCsv(year, contest).then((results) => {
    const contestants = processContestants(results, (row) => row.year === year, contest);
    contestantCache[cacheKey] = contestants;
    return contestants;
  });
}

/**
 * return country contestants by their global ids and in the order of ids.
 * Global ids cover the traditional contest only.
 *
 * @param uids
 * @param voteType
 * @returns
 */
export async function getCountryContestantsByUids(
  uids: string[],
  voteType: string = getUrlParam('v') ?? '',
): Promise<CountryContestant[]> {
  const contestants = await getContestantsByUids(uids);
  const countryContestants: CountryContestant[] = await mapContestantsWithVotes(
    contestants,
    voteType,
  );

  // create a map for quick lookup
  const contestantMap = new Map(countryContestants.map((cc) => [cc.uid, cc]));

  // create a new array with the correct order
  const orderedCountryContestants = uids
    .map((id) => {
      const contestant = contestantMap.get(id);
      if (!contestant) {
        logger.error(`No contestant found for id: ${id}`);
      }
      return contestant;
    })
    .filter((cc): cc is CountryContestant => cc !== undefined);

  return orderedCountryContestants;
}

/**
 * fetches contestants by a list of ID strings
 * utilizes and updates an individual contestant cache
 *
 * @param ids - array of contestant IDs (format: 'year-countryKey')
 * @returns promise resolving to an array of contestants
 */
export function getContestantsByUids(ids: string[]): Promise<Contestant[]> {
  const cachedContestants: Contestant[] = [];
  const idsToFetch: string[] = [];

  ids.forEach((id) => {
    if (id in individualContestantCache) {
      cachedContestants.push(individualContestantCache[id]);
    } else {
      idsToFetch.push(id);
    }
  });

  if (idsToFetch.length === 0) {
    return Promise.resolve(cachedContestants);
  }

  return fetchAndParseCsv().then((results) => {
    const fetchedContestants = processContestants(results, (row) => {
      return idsToFetch.includes(row.id);
    });

    fetchedContestants.forEach((contestant) => {
      individualContestantCache[`${contestant.year}-${contestant.countryKey}`] = contestant;
    });

    return [...cachedContestants, ...fetchedContestants];
  });
}

/**
 * get all contestants for a specific country
 * @param country
 * @returns
 */
export function getContestantsByCountry(country: string): Promise<Contestant[]> {
  if (!country?.length) {
    return Promise.resolve([]);
  }

  return fetchAndParseCsv().then((results) => {
    const fetchedContestants = processContestants(results, (row) => {
      return row.to_country?.toLowerCase() === country?.toLowerCase();
    });

    return fetchedContestants;
  });
}

export function getSongDetails(
  uid: string,
  year: string = '',
  contest: ContestId = DEFAULT_CONTEST,
): Promise<SongDetails | undefined> {
  return new Promise((resolve, reject) => {
    const fetchMain = (csvYear: string): Promise<CsvParseResult<ContestantCsvRow>> =>
      fetchContestantCsv(csvYear, contest).then(
        (csvString) =>
          new Promise((res, rej) =>
            Papa.parse(csvString, {
              header: true,
              complete: (results: CsvParseResult<ContestantCsvRow>) => res(results),
              error: (error: Error) => rej(error),
            }),
          ),
      );

    const findRow = (results: CsvParseResult<ContestantCsvRow>) =>
      results.data.find((row: ContestantCsvRow) => row.id === uid);

    const fetchLyricsAndResolve = (mainRow: ContestantCsvRow) => {
      fetchLyricsCsv(contest)
        .then((lyricsCsvString) => {
          Papa.parse(lyricsCsvString, {
            header: true,
            complete: (lyricsResults: CsvParseResult<ContestantCsvRow>) => {
              const lyricsRow = lyricsResults.data.find((row: ContestantCsvRow) => row.id === uid);

              // Return main details with or without lyrics
              resolve({
                lyrics: lyricsRow?.lyrics || '',
                engLyrics: lyricsRow?.eng_lyrics || '',
                composers: mainRow.composers,
                lyricists: mainRow.lyricists,
              } as SongDetails);
            },
            error: (error: Error) => reject(error),
          });
        })
        .catch(() => {
          // If lyrics CSV fails to load, still return main details
          resolve({
            lyrics: '',
            engLyrics: '',
            composers: mainRow.composers,
            lyricists: mainRow.lyricists,
          } as SongDetails);
        });
    };

    fetchMain(year)
      .then((results) => {
        const mainRow = findRow(results);
        if (mainRow) {
          fetchLyricsAndResolve(mainRow);
        } else if (year !== '') {
          // Fall back to full CSV if year-specific didn't have it
          fetchMain('')
            .then((results) => {
              const mainRow = findRow(results);
              if (!mainRow) {
                resolve(undefined);
                return;
              }
              fetchLyricsAndResolve(mainRow);
            })
            .catch((error) => reject(error));
        } else {
          resolve(undefined);
        }
      })
      .catch((error) => reject(error));
  });
}
