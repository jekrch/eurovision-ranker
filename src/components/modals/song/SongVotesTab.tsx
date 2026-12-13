import classNames from 'classnames';
import React from 'react';

import { RoundVotes, SortKey, isPresent, toNumber } from './songModalUtils';
import { countries } from '../../../data/Countries';
import { Vote } from '../../../data/Vote';
import { staggerStyle } from '../../../utilities/animationUtil';
import { LazyLoadedFlag } from '../../LazyFlag';
import { SegmentedControl } from '../../SegmentedControl';

type SortableHeaderProps = {
  sortKeyName: SortKey;
  label: string;
  align: 'left' | 'right';
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
};

const SortableHeader: React.FC<SortableHeaderProps> = ({
  sortKeyName,
  label,
  align,
  sortKey,
  sortDir,
  onSort,
}) => {
  const active = sortKey === sortKeyName;
  return (
    <th
      // the same inset as the rows' first and last cells, so labels sit over
      // their values
      className={classNames(
        'font-semibold pb-2',
        align === 'right' ? 'text-right pl-3' : 'text-left pl-1.5',
        sortKeyName === 'total' && 'pr-1.5',
      )}
    >
      <button
        type="button"
        onClick={() => onSort(sortKeyName)}
        className={`inline-flex items-center gap-1 leading-none uppercase tracking-wide select-none hover:text-(--er-text-secondary) ${
          align === 'right' ? 'flex-row-reverse' : ''
        } ${active ? 'text-(--er-text-secondary)' : ''}`}
        aria-label={`Sort by ${label}`}
      >
        <span>{label}</span>
        {/* glyph is always rendered so the header never shifts; only its visibility changes */}
        <span
          className={`text-[0.6em] leading-none transition-opacity duration-150 ${
            active ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {sortDir === 'asc' ? '▲' : '▼'}
        </span>
      </button>
    </th>
  );
};

/**
 * One jury or televote score. Twelve points, the top mark a country can give,
 * gets a copper chip; zero recedes, since it says nothing about the song.
 */
const PointsCell: React.FC<{ points: unknown }> = ({ points }) => {
  if (!isPresent(points)) {
    return <td className="text-right pl-3 text-(--er-text-muted) tabular-nums">–</td>;
  }
  const value = toNumber(points);
  return (
    <td className="text-right pl-3 tabular-nums">
      {value === 12 ? (
        <span className="inline-grid place-items-center min-w-[1.9em] -my-0.5 py-0.5 rounded-full font-semibold text-(--er-text-primary) bg-[color-mix(in_srgb,var(--er-button-primary)_30%,transparent)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--er-button-primary)_60%,transparent)]">
          12
        </span>
      ) : (
        <span
          className={value === 0 ? 'text-(--er-text-muted) opacity-60' : 'text-(--er-text-muted)'}
        >
          {value}
        </span>
      )}
    </td>
  );
};

type SongVotesTabProps = {
  roundVotes: RoundVotes[];
  selectedRound: string;
  setSelectedRound: (round: string) => void;
  activeRoundVotes: Vote[];
  hasJuryTeleSplit: boolean;
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
  sortedVotes: Vote[];
};

const SongVotesTab: React.FC<SongVotesTabProps> = ({
  roundVotes,
  selectedRound,
  setSelectedRound,
  activeRoundVotes,
  hasJuryTeleSplit,
  sortKey,
  sortDir,
  onSort,
  sortedVotes,
}) => {
  // Header and rows are separate tables so only the rows scroll. Both use a
  // fixed layout with the same colgroup, and both wrappers reserve the same
  // scrollbar gutter, so the columns line up.
  // each row's bar measures its total against the round's highest
  const maxTotal = Math.max(0, ...sortedVotes.map((vote) => toNumber(vote.totalPoints)));

  const colgroup = (
    <colgroup>
      <col />
      {hasJuryTeleSplit && (
        <>
          <col className="w-[3.25em] sm:w-[4.5em]" />
          <col className="w-[3.25em] sm:w-[4.5em]" />
        </>
      )}
      <col className="w-[3.75em] sm:w-[5em]" />
    </colgroup>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col mt-[1em]">
      {roundVotes.length > 1 && (
        <SegmentedControl
          ariaLabel="Round"
          value={selectedRound}
          onChange={setSelectedRound}
          options={roundVotes.map(({ round }) => ({
            value: round,
            label: round.replaceAll('-', ' '),
          }))}
          className="self-start flex flex-wrap gap-0.5 p-0.5 mb-3 rounded-full bg-black/25 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
          thumbClassName="rounded-full bg-(--er-button-primary) shadow-xs shadow-black/30"
          optionClassName={(selected) =>
            classNames(
              'px-3 h-7 rounded-full text-xs font-semibold',
              selected
                ? 'text-(--er-on-button-primary)'
                : 'text-(--er-text-tertiary) hover:text-(--er-text-secondary)',
            )
          }
        />
      )}

      {activeRoundVotes.length ? (
        <>
          <div className="overflow-hidden pr-4 -mr-4 scrollbar-gutter-stable">
            <table className="w-full table-fixed text-sm border-b border-white/8">
              {colgroup}
              <thead>
                <tr className="text-(--er-text-muted) uppercase tracking-wide text-xs">
                  <SortableHeader
                    sortKeyName="from"
                    label="From"
                    align="left"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                  {hasJuryTeleSplit && (
                    <>
                      <SortableHeader
                        sortKeyName="jury"
                        label="Jury"
                        align="right"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={onSort}
                      />
                      <SortableHeader
                        sortKeyName="tele"
                        label="Tele"
                        align="right"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={onSort}
                      />
                    </>
                  )}
                  <SortableHeader
                    sortKeyName="total"
                    label="Total"
                    align="right"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </tr>
              </thead>
            </table>
          </div>

          <div
            className="flex-1 min-h-0 overflow-auto pr-4 -mr-4 scrollbar-gutter-stable"
            // rows fade out under the header and at the bottom edge rather than
            // being cut off hard
            style={{
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0, black 8px, black calc(100% - 20px), transparent 100%)',
              maskImage:
                'linear-gradient(to bottom, transparent 0, black 8px, black calc(100% - 20px), transparent 100%)',
            }}
          >
            <table className="w-full table-fixed text-sm">
              {colgroup}
              {/* keyed by round and order, so a new round or sort replays the
                  cascade instead of rows jumping into place */}
              <tbody key={`${selectedRound}-${sortKey}-${sortDir}`}>
                {sortedVotes.map((vote, index) => {
                  const fromCountry = countries.find((c) => c.key === vote.fromCountryKey);
                  const share = maxTotal > 0 ? (toNumber(vote.totalPoints) / maxTotal) * 100 : 0;
                  return (
                    <tr
                      key={vote.fromCountryKey}
                      className="vote-row-enter-animation border-t border-white/6 first:border-t-0 bg-no-repeat transition-colors duration-150 hover:bg-white/4"
                      style={{
                        ...staggerStyle(index),
                        backgroundImage:
                          'linear-gradient(90deg, color-mix(in srgb, var(--er-gradient-bg-1) 18%, transparent), color-mix(in srgb, var(--er-gradient-bg-3) 12%, transparent))',
                        backgroundSize: `${share}% 100%`,
                      }}
                    >
                      <td className="py-[0.45em] pl-1.5">
                        <span className="inline-flex items-center gap-2 min-w-0 max-w-full">
                          <LazyLoadedFlag
                            code={vote.fromCountryKey}
                            className="w-6 h-4 object-cover rounded-xs ring-1 ring-white/10 shrink-0"
                          />
                          <span className="text-(--er-text-secondary) truncate">
                            {fromCountry?.name ?? vote.fromCountryKey.toUpperCase()}
                          </span>
                        </span>
                      </td>
                      {hasJuryTeleSplit && (
                        <>
                          <PointsCell points={vote.juryPoints} />
                          <PointsCell points={vote.telePoints} />
                        </>
                      )}
                      <td className="text-right pl-3 pr-1.5 font-semibold text-(--er-text-secondary) tabular-nums">
                        {toNumber(vote.totalPoints)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="mt-[1.5em] text-center text-sm text-(--er-text-muted) italic">
          Voting results not available
        </div>
      )}
    </div>
  );
};

export default SongVotesTab;
