import React from 'react';

import { CountryContestant } from '../../../../data/CountryContestant';
import { Pool, PoolEntry } from '../../../../utilities/api/types';
import {
  hasPoolResults,
  maxPoolScore,
  poolLeaderboard,
} from '../../../../utilities/groups/poolScoring';
import { LazyLoadedFlag } from '../../../LazyFlag';
import { sectionLabel } from '../cloud/styles';

/** Everyone's predictions once a pool has locked, scored when the results are in. */
const PoolLeaderboard: React.FC<{
  pool: Pool;
  entries: CountryContestant[];
  predictions: PoolEntry[];
  nameOf: (userId: string) => string;
}> = ({ pool, entries, predictions, nameOf }) => {
  if (!predictions.length) {
    return <div className="text-xs text-(--er-text-subtle)">Nobody predicted this one.</div>;
  }

  const scored = hasPoolResults(pool.round, entries);
  const names = new Map(entries.map((e) => [e.country.key, e.country.name]));

  return (
    <section>
      <div className={`${sectionLabel} mb-2`}>{scored ? 'Leaderboard' : 'Predictions'}</div>
      {!scored && (
        <p className="mb-2 text-xs text-(--er-text-subtle)">
          Predictions are in. Scores appear here once the results are on the site.
        </p>
      )}
      <ol className="space-y-1">
        {poolLeaderboard(predictions, pool.round, entries).map(
          ({ entry, points, total, place }) => (
            <li key={entry.user_id}>
              <details className="rounded-md bg-(--er-button-neutral)/15">
                <summary className="flex items-center gap-2.5 px-2.5 py-2 cursor-pointer">
                  {scored && (
                    <span className="w-5 text-right text-xs tabular-nums text-(--er-text-subtle)">
                      {place}
                    </span>
                  )}
                  <span className="flex-1 truncate text-(--er-text-primary)">
                    {nameOf(entry.user_id)}
                  </span>
                  {scored ? (
                    <span className="font-semibold tabular-nums text-(--er-text-primary)">
                      {total}
                    </span>
                  ) : (
                    <span className="text-2xs text-(--er-text-subtle)">Show picks</span>
                  )}
                </summary>
                <ol className="px-2.5 pb-2 space-y-1">
                  {entry.picks.map((key, i) => (
                    <li key={key} className="flex items-center gap-2 text-xs">
                      <span className="w-5 text-right tabular-nums text-(--er-text-subtle)">
                        {pool.round === 'f' ? i + 1 : ''}
                      </span>
                      <LazyLoadedFlag
                        code={key}
                        className="w-5 h-3.5 rounded-[2px] object-cover shrink-0"
                      />
                      <span className="flex-1 truncate text-(--er-text-secondary)">
                        {names.get(key) ?? key}
                      </span>
                      {scored && (
                        <span className="tabular-nums text-(--er-text-subtle)">+{points[i]}</span>
                      )}
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ),
        )}
      </ol>
      {scored && (
        <p className="mt-2 text-2xs text-(--er-text-subtle)">
          Out of {maxPoolScore(pool.round)}. Tap a name to see their picks.
        </p>
      )}
    </section>
  );
};

export default PoolLeaderboard;
