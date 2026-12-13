import classNames from 'classnames';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ContestInfo } from '../../../data/ContestInfo';
import { ContestId, contests } from '../../../data/Contests';
import { countries } from '../../../data/Countries';
import {
  getYearSummaries,
  peekYearSummaries,
  YearSummary,
} from '../../../utilities/ContestInfoRepository';
import { logger } from '../../../utilities/logger';
import { LazyLoadedFlag } from '../../LazyFlag';

const flagClass = 'shrink-0 rounded-[2px] object-cover';

const countryName = (key: string) => countries.find((c) => c.key === key)?.name ?? key;

/** the second line of a year: who won, or why nobody did */
function winnerLine(summary: YearSummary | undefined, info: ContestInfo | undefined): string {
  if (info?.status === 'cancelled') return 'Not held';
  const winners = summary?.winners ?? [];
  if (!winners.length) return 'No result in the data yet';
  if (winners.length > 1) {
    return `${winners.length}-way tie: ${winners.map((w) => countryName(w.countryKey)).join(', ')}`;
  }
  const [w] = winners;
  return `${countryName(w!.countryKey)} · ${w!.artist}, ${w!.song}`;
}

interface ContestTimelineProps {
  contest: ContestId;
  info: Map<string, ContestInfo> | undefined;
  /** the year the sheet was on: marked, and scrolled to on arrival */
  currentYear: string;
  onPick: (year: string) => void;
}

/**
 * Every year of a contest, newest first: where it was held, who won and how
 * many countries took part. Picking a year opens its sheet.
 */
const ContestTimeline: React.FC<ContestTimelineProps> = ({
  contest,
  info,
  currentYear,
  onPick,
}) => {
  // usually already loaded (every sheet loads them), so the list is there on
  // its first frame and can be scrolled into place before it's seen
  const [summaries, setSummaries] = useState(() => peekYearSummaries(contest));
  const [failed, setFailed] = useState(false);
  const currentRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let stale = false;
    getYearSummaries(contest)
      .then((loaded) => !stale && setSummaries(loaded))
      .catch((error) => {
        logger.error('Failed to load contest timeline', error);
        if (!stale) setFailed(true);
      });
    return () => {
      stale = true;
    };
  }, [contest]);

  // the list lands on the year the sheet was showing: SlideSwap centres the
  // row marked data-swap-anchor when the list swaps in. If the summaries
  // weren't loaded yet at that point, the list brings the row into view itself
  // once they arrive.
  const loadedAtMount = useRef(!!summaries);
  const hasSummaries = !!summaries;
  useLayoutEffect(() => {
    if (hasSummaries && !loadedAtMount.current) {
      currentRef.current?.scrollIntoView({ block: 'center' });
    }
  }, [hasSummaries]);

  const most = useMemo(
    () => Math.max(1, ...[...(summaries?.values() ?? [])].map((s) => s.countries.size)),
    [summaries],
  );

  if (failed) {
    return (
      <p className="fade-in-animation m-0 text-sm text-(--er-text-muted)">
        Couldn’t load the contests. Check your connection and try again.
      </p>
    );
  }
  if (!summaries) {
    return <p className="fade-in-animation m-0 text-sm text-(--er-text-muted)">Loading…</p>;
  }

  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {contests[contest].years.map((year) => {
        const summary = summaries.get(year);
        const yearInfo = info?.get(year);
        const cancelled = yearInfo?.status === 'cancelled';
        const winner = !cancelled && summary?.winners.length === 1 ? summary.winners[0] : undefined;
        const count = summary?.countries.size ?? 0;
        const isCurrent = year === currentYear;

        return (
          <li key={year}>
            <button
              ref={isCurrent ? currentRef : undefined}
              type="button"
              onClick={() => onPick(year)}
              aria-current={isCurrent ? 'true' : undefined}
              data-swap-anchor={isCurrent ? '' : undefined}
              className={classNames(
                'grid w-full grid-cols-[3rem_minmax(0,1fr)] gap-x-2 rounded-md px-2 py-2.5 text-left',
                'border-b border-white/6 transition-colors duration-150 motion-reduce:transition-none',
                'hover:bg-white/6 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--er-focus-ring)',
                isCurrent && 'bg-white/8',
              )}
            >
              <span className="pt-px text-base font-bold tabular-nums text-(--er-text-primary)">
                {year}
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex min-w-0 items-center gap-1.5 text-sm text-(--er-text-secondary)">
                  {yearInfo?.hostCountryKey && (
                    <LazyLoadedFlag
                      code={yearInfo.hostCountryKey}
                      className={`${flagClass} h-3 w-[1.1rem]`}
                    />
                  )}
                  <span className="truncate">{yearInfo?.hostCity ?? '—'}</span>
                  {cancelled && <span className="text-2xs text-(--er-text-subtle)">cancelled</span>}
                </span>
                <span
                  className={classNames(
                    'flex min-w-0 items-center gap-1.5 text-sm',
                    winner ? 'font-semibold text-(--er-text-primary)' : 'text-(--er-text-muted)',
                  )}
                >
                  {winner && (
                    <LazyLoadedFlag
                      code={winner.countryKey}
                      className={`${flagClass} h-3 w-[1.1rem]`}
                    />
                  )}
                  <span className="truncate">{winnerLine(summary, yearInfo)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/7">
                    <span
                      className={classNames(
                        'block h-full rounded-full',
                        cancelled ? 'bg-white/20' : 'bg-(--er-button-primary)',
                      )}
                      style={{ width: `${(count / most) * 100}%` }}
                    />
                  </span>
                  <span className="w-6 text-right text-xs tabular-nums text-(--er-text-tertiary)">
                    {count || ''}
                  </span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
};

export default ContestTimeline;
