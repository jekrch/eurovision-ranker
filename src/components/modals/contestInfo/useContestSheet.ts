import { useEffect, useState } from 'react';

import { ContestInfo } from '../../../data/ContestInfo';
import { ContestId } from '../../../data/Contests';
import {
  fetchCountryContestantsByYear,
  getContestantsForYear,
} from '../../../utilities/ContestantRepository';
import { getContestInfo, getParticipationByYear } from '../../../utilities/ContestInfoRepository';
import {
  computeResults,
  ContestResults,
  countryCount,
  ParticipationChanges,
  participationChanges,
  StatEntry,
} from '../../../utilities/contestStats';
import { logger } from '../../../utilities/logger';

/** Everything the contest sheet shows for one year. */
export interface ContestSheet {
  contest: ContestId;
  year: string;
  info?: ContestInfo;
  entries: StatEntry[];
  countries: number;
  results?: ContestResults;
  changes?: ParticipationChanges;
}

/**
 * The year's entries with their final placing and points. Points come from the
 * vote data, as everywhere else in the app; the contestant file's own columns
 * fill in a year the vote data doesn't cover.
 */
async function loadEntries(contest: ContestId, year: string): Promise<StatEntry[]> {
  const [items, fromCsv] = await Promise.all([
    fetchCountryContestantsByYear(year, '', contest),
    getContestantsForYear(year, contest),
  ]);
  const csvById = new Map(fromCsv.map((c) => [c.id, c]));

  return items
    .filter((item) => item.contestant)
    .map((item) => {
      const contestant = item.contestant!;
      const votes = contestant.votes;
      const csv = csvById.get(contestant.id)?.votes;
      return {
        item,
        place: contestant.finalsRank,
        points: votes?.totalPoints ?? csv?.totalPoints,
        telePoints: votes?.telePoints ?? csv?.telePoints,
        juryPoints: votes?.juryPoints ?? csv?.juryPoints,
      };
    });
}

export async function loadContestSheet(contest: ContestId, year: string): Promise<ContestSheet> {
  const [info, byYear, entries] = await Promise.all([
    getContestInfo(contest),
    getParticipationByYear(contest),
    loadEntries(contest, year),
  ]);
  const yearInfo = info.get(year);

  return {
    contest,
    year,
    info: yearInfo,
    entries,
    countries: countryCount(entries),
    // a contest that wasn't held has no results, whatever the data says
    results: yearInfo?.status === 'cancelled' ? undefined : computeResults(entries),
    changes: participationChanges(year, byYear, info),
  };
}

const sheetPromises = new Map<string, Promise<ContestSheet>>();
// finished sheets, readable during render, so a year that's already loaded
// swaps in on the same frame as its title instead of a tick later
const sheets = new Map<string, ContestSheet>();

const sheetKey = (contest: ContestId, year: string) => `${contest}:${year}`;

/** A year's sheet, loaded once and shared. */
export function getContestSheet(contest: ContestId, year: string): Promise<ContestSheet> {
  const key = sheetKey(contest, year);
  let promise = sheetPromises.get(key);
  if (!promise) {
    promise = loadContestSheet(contest, year).then((sheet) => {
      sheets.set(key, sheet);
      return sheet;
    });
    // a failed load shouldn't stick: the next attempt tries again
    promise.catch(() => sheetPromises.delete(key));
    sheetPromises.set(key, promise);
  }
  return promise;
}

/**
 * The sheet for a year, loaded while the modal is open. The previous year's
 * sheet stays up until the next one is ready, so stepping between years swaps
 * one finished sheet for another instead of flashing a loading state. Once a
 * year is showing, the years either side are loaded in idle time, so the next
 * step has nothing to wait for.
 */
export function useContestSheet(
  contest: ContestId,
  year: string,
  enabled: boolean,
  neighbours: (string | undefined)[] = [],
) {
  const [loaded, setLoaded] = useState<ContestSheet>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let stale = false;
    setFailed(false);

    getContestSheet(contest, year)
      .then((sheet) => {
        if (!stale) setLoaded(sheet);
      })
      .catch((error) => {
        logger.error('Failed to load contest sheet', error);
        if (!stale) setFailed(true);
      });

    return () => {
      stale = true;
    };
  }, [contest, year, enabled]);

  const neighbourKey = neighbours.filter(Boolean).join(',');
  const ready = loaded?.year === year && loaded?.contest === contest;
  useEffect(() => {
    if (!enabled || !ready || !neighbourKey) return;
    const prefetch = () =>
      neighbourKey.split(',').forEach((y) => void getContestSheet(contest, y).catch(() => {}));
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetch, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(prefetch, 300);
    return () => window.clearTimeout(id);
  }, [contest, enabled, ready, neighbourKey]);

  const sheet = sheets.get(sheetKey(contest, year)) ?? loaded;
  return { sheet, failed };
}
