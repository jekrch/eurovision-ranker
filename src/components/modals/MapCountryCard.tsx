import classNames from 'classnames';
import React from 'react';

import { CountryContestant } from '../../data/CountryContestant';
import { LazyLoadedFlag } from '../LazyFlag';
import {
  describeDifference,
  describeNoPlacing,
  ordinal,
  rankDifference,
  resultRank,
} from './mapCompare';

interface MapCountryCardProps {
  item: CountryContestant;
  rank: number;
  /**
   * Tapped or clicked rather than hovered. Only a pinned card offers the song
   * details: a hover card closes as the pointer heads for the button.
   */
  pinned: boolean;
  onOpenDetails: (item: CountryContestant) => void;
}

/**
 * What the heat map shows for a country: your rank, the entry, and how the
 * contest placed it. Plain within the brand: the tooltip's surface, a flag,
 * solid text.
 */
const MapCountryCard: React.FC<MapCountryCardProps> = ({ item, rank, pinned, onOpenDetails }) => {
  const { country, contestant } = item;
  const placed = resultRank(item);
  const difference = rankDifference(rank, placed);
  const noPlacing = describeNoPlacing(item);

  return (
    <div className="flex items-start gap-2.5 w-max max-w-[16rem] py-0.5 text-left">
      <LazyLoadedFlag
        code={country.key}
        className="w-8 h-6 mt-0.5 shrink-0 rounded-xs object-cover ring-1 ring-white/10"
      />
      <div className="min-w-0">
        <div className="text-xs font-semibold text-(--er-text-primary)">
          <span className="tabular-nums">{rank}.</span> {country.name}
        </div>
        {contestant && (
          <div className="mt-0.5 text-2xs leading-snug text-(--er-text-secondary)">
            {contestant.artist}
            <span className="text-(--er-text-subtle)"> · </span>
            <span className="italic">{contestant.song}</span>
          </div>
        )}
        {placed !== undefined && difference !== undefined && (
          <div className="mt-1 text-2xs leading-snug text-(--er-text-muted)">
            Placed <span className="tabular-nums">{ordinal(placed)}</span>
            <span className="text-(--er-text-subtle)"> · </span>
            {describeDifference(difference)}
          </div>
        )}
        {noPlacing && (
          <div className="mt-1 text-2xs leading-snug text-(--er-text-muted)">{noPlacing}</div>
        )}
        {pinned && contestant && (
          <button
            type="button"
            onClick={() => onOpenDetails(item)}
            className={classNames(
              'mt-1.5 -mx-1 px-1 rounded-sm text-2xs font-semibold',
              'text-(--er-link-primary) hover:text-(--er-link-hover)',
              'transition-colors duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-white/30',
            )}
          >
            Song details ›
          </button>
        )}
      </div>
    </div>
  );
};

export default MapCountryCard;
