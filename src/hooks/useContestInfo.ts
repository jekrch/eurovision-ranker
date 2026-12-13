import { useCallback, useEffect, useState } from 'react';

import { DropdownOptionDetail } from '../components/Dropdown';
import { ContestInfo } from '../data/ContestInfo';
import { ContestId, contestIds, contests, ContestYearOption } from '../data/Contests';
import { getContestInfo } from '../utilities/ContestInfoRepository';
import { logger } from '../utilities/logger';

type InfoByContest = Partial<Record<ContestId, Map<string, ContestInfo>>>;

const withInfo = contestIds.filter((id) => contests[id].infoFile);

/**
 * Every contest's fact sheets, once loaded. With `whenIdle` the download waits
 * for the page to go idle, so it never competes with the first render.
 */
export function useAllContestInfo(enabled: boolean, whenIdle = false): InfoByContest {
  const [info, setInfo] = useState<InfoByContest>({});

  useEffect(() => {
    if (!enabled || !withInfo.length) return;
    let cancelled = false;

    const load = () => {
      Promise.all(withInfo.map((id) => getContestInfo(id).then((map) => [id, map] as const)))
        .then((entries) => {
          if (!cancelled) setInfo(Object.fromEntries(entries));
        })
        .catch((error) => logger.error('Failed to load contest info', error));
    };

    if (!whenIdle) {
      load();
      return () => {
        cancelled = true;
      };
    }

    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(load, { timeout: 3000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }
    const id = window.setTimeout(load, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [enabled, whenIdle]);

  return info;
}

/** What the year picker shows after a year: its host city and flag. */
export function yearOptionDetail(info: ContestInfo | undefined): DropdownOptionDetail | undefined {
  if (!info?.hostCity) return undefined;
  return {
    label: info.hostCity,
    flagCode: info.hostCountryKey,
    note: info.status === 'cancelled' ? 'cancelled' : undefined,
  };
}

/**
 * The year picker's per-option details, keyed by the option's label. Loads in
 * the background while `enabled`; until then every option has none.
 */
export function useYearOptionDetails(
  options: ContestYearOption[],
  enabled: boolean,
): ((label: string) => DropdownOptionDetail | undefined) | undefined {
  const info = useAllContestInfo(enabled, true);

  const getDetail = useCallback(
    (label: string) => {
      const option = options.find((o) => o.label === label);
      return option ? yearOptionDetail(info[option.contest]?.get(option.year)) : undefined;
    },
    [options, info],
  );

  return Object.keys(info).length ? getDetail : undefined;
}
