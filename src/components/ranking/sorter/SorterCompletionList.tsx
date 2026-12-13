import classNames from 'classnames';
import React from 'react';

import { CountryContestant } from '../../../data/CountryContestant';
import { staggerStyle } from '../../../utilities/animationUtil';
import { LazyLoadedFlag } from '../../LazyFlag';
import { eyebrow } from '../../modals/modalStyles';

interface SorterCompletionListProps {
  finalRanking: CountryContestant[];
}

/*
 * completion screen for the sorter: a header plus the scrollable,
 * medal-colored final ranking list.
 */
const SorterCompletionList: React.FC<SorterCompletionListProps> = ({
  finalRanking,
}) => {
  return (
    <>
      {/* Fixed header content */}
      <div className="shrink-0 w-full flex flex-col items-center px-4 pt-3">
        <h4 className={classNames(eyebrow, 'mb-3')}>Your Complete Ranking</h4>
      </div>

      {/* Scrollable list */}
      {finalRanking.length > 0 && (
        <div className="w-full max-w-md mx-auto flex-1 min-h-0 overflow-y-auto px-6 pr-2 mb-4">
          <ol className="list-none p-0 m-0 space-y-2.5">
            {finalRanking.map((item, index) => {
              const rank = index + 1;
              // gold, silver and bronze for the top three (see --er-rank-* in
              // themes.css), each with a dark number; the rest sit on the accent
              const medal =
                rank === 1
                  ? 'bg-(--er-rank-gold)'
                  : rank === 2
                    ? 'bg-(--er-rank-silver)'
                    : rank === 3
                      ? 'bg-(--er-rank-bronze)'
                      : null;
              const rankBoxColor = medal ?? 'bg-(--er-surface-accent)';

              return (
                <li
                  key={item.uid || index}
                  style={staggerStyle(index)}
                  className="view-item-enter-animation flex items-stretch bg-(--er-surface-accent-70) rounded-xl ring-1 ring-inset ring-white/6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_1px_2px_rgba(0,0,0,0.3),0_2px_6px_-2px_rgba(0,0,0,0.25)] overflow-hidden"
                >
                  {/* Rank box */}
                  <div
                    className={classNames(
                      'flex items-center justify-center min-w-14 px-2 bg-linear-to-b from-white/12 to-black/10 border-r border-black/20',
                      rankBoxColor,
                    )}
                  >
                    <span
                      className={classNames(
                        'text-xl font-bold tabular-nums tracking-tight',
                        medal
                          ? 'text-(--er-on-rank-medal)'
                          : 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]',
                      )}
                    >
                      {rank}
                    </span>
                  </div>

                  {/* Flag box */}
                  <div className="flex items-center justify-center px-3 py-2">
                    {item.country?.key && (
                      <LazyLoadedFlag
                        code={item.country.key}
                        className="w-12 h-auto rounded-[3px] ring-1 ring-black/20 shadow-xs shadow-black/30"
                      />
                    )}
                  </div>

                  {/* Text content */}
                  <div className="flex flex-col justify-center flex-1 px-4 py-2 min-w-0">
                    <span className="text-(--er-text-primary) font-semibold truncate">
                      {item.country?.name}
                    </span>
                    <span className="text-sm text-(--er-text-tertiary) truncate">
                      {item.contestant?.artist || 'Unknown Artist'}
                      {item.contestant?.song && (
                        <span className="text-(--er-text-subtle)"> · "{item.contestant.song}"</span>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Fixed footer text */}
      <p className="text-xs text-(--er-text-subtle) shrink-0 px-4 pb-4 text-center">
        You can go back to review choices, cancel, or apply this ranking.
      </p>
    </>
  );
};

export default SorterCompletionList;
