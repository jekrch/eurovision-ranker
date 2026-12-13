import {
  faAngleDoubleDown,
  faAngleDoubleUp,
  faAngleDown,
  faAngleUp,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import { type FC, useRef, useEffect } from 'react';
import { FaInfoCircle } from 'react-icons/fa';

import { CountryContestant } from '../../data/CountryContestant';
import { useAppSelector } from '../../hooks/stateHooks';
import { useImageFadeIn } from '../../hooks/useImageFadeIn';
import { AppState } from '../../redux/store';
import { getContestantCategoryRankingsFromUrl } from '../../utilities/CategoryUtil';
import { voteCodeHasType } from '../../utilities/VoteProcessor';
import { getYoutubeThumbnail, getYouTubeVideoId } from '../../utilities/YoutubeUtil';
import { LazyLoadedFlag } from '../LazyFlag';
import { useVideoPip } from '../video/VideoPipContext';

export interface DetailsCardProps {
  rank?: number;
  countryContestant: CountryContestant;
  className?: string;
  isDragging: boolean;
  isDropAnimating?: boolean;
  categoryScrollPosition: number;
  onCategoryScroll: (event: React.UIEvent<HTMLDivElement>) => void;
  openSongModal: () => void;
}

/**
 * The country contestant card that is displayed per ranked item in the
 * details view
 *
 * @param props
 * @returns
 */
export const DetailsCard: FC<DetailsCardProps> = (props) => {
  const categories = useAppSelector((state: AppState) => state.root.categories);
  const activeCategory = useAppSelector((state: AppState) => state.root.activeCategory);
  const isGlobalMode = useAppSelector((state: AppState) => state.root.globalSearch);
  const showTotalRank = useAppSelector((state: AppState) => state.root.showTotalRank);
  const showComparison = useAppSelector((state: AppState) => state.root.showComparison);
  const showThumbnail = useAppSelector((state: AppState) => state.root.showThumbnail);
  const showPlace = useAppSelector((state: AppState) => state.root.showPlace);
  const vote = useAppSelector((state: AppState) => state.root.vote);
  const contestant = props.countryContestant.contestant;
  const country = props.countryContestant.country;
  const categoryRankingsRef = useRef<HTMLDivElement>(null);

  const youtubeThumb = getYoutubeThumbnail(contestant?.youtube);
  const thumbFade = useImageFadeIn(youtubeThumb);

  // when this card's video is the one loaded in the floating pip, flag it
  const { pipVideoId } = useVideoPip();
  const cardVideoId = contestant?.youtube ? getYouTubeVideoId(contestant.youtube) : null;
  const isNowPlaying = !!pipVideoId && cardVideoId === pipVideoId;

  // the #1 card gets a pulsing glow: an inner radial fill (first-card-glow) plus
  // an outer halo rendered behind the card (first-card-halo) so it can spill
  // outside the card's overflow-hidden box
  const showGlow = !props.isDragging && props.rank === 1;

  // the card is held from the pick up until the drop animation starts
  const isLifted = props.isDragging && !props.isDropAnimating;

  useEffect(() => {
    if (categoryRankingsRef.current) {
      categoryRankingsRef.current.scrollLeft = props.categoryScrollPosition;
    }
  }, [props.categoryScrollPosition]);

  function getCategoryRankings() {
    if (!showTotalRank && !showComparison) return undefined;
    return getContestantCategoryRankingsFromUrl(categories, props.countryContestant);
  }

  const categoryRankings = getCategoryRankings();

  const showTotalPoints =
    contestant?.votes?.totalPoints !== undefined && voteCodeHasType(vote, 't');
  const showTelePoints = contestant?.votes?.telePoints !== undefined && voteCodeHasType(vote, 'tv');
  const showJuryPoints = contestant?.votes?.juryPoints !== undefined && voteCodeHasType(vote, 'j');

  /**
   * Returns the difference between the provided category rank and the actualRank along
   * with an up/down angle icon to represent the diff.
   *
   * @param props
   * @param categoryRank
   * @returns
   */
  function getRankIconAndDiff(actualRank: number | undefined, categoryRank: number | undefined) {
    const rankDifference = actualRank && categoryRank ? categoryRank - actualRank : 0;
    let arrowIcon = null;
    if (rankDifference < 0) {
      arrowIcon = Math.abs(rankDifference) >= 3 ? faAngleDoubleUp : faAngleUp;
    } else if (rankDifference > 0) {
      arrowIcon = rankDifference >= 3 ? faAngleDoubleDown : faAngleDown;
    }
    return { arrowIcon, rankDifference };
  }

  return (
    <div className={classNames('card-drag-stack', { 'card-drag-stack-active': isLifted })}>
      <div className={classNames('relative mx-[.5rem]', { isolate: showGlow })}>
        {showGlow && <span className="first-card-halo" aria-hidden="true" />}
        <div
          key={props.rank ? 'ranked-' : `unranked-card-${contestant?.id ?? country.id}`}
          className={classNames(
            props.className,
            'm-auto text-(--er-text-tertiary) no-select',
            // the flag box below has a fixed size, so every card starts from the
            // same height whatever flag it carries; vote and place lines can
            // still add to it
            'relative min-h-[3.75rem] sm:min-h-16 py-[0.4em] flex flex-row',
            'items-stretch !cursor-grabber whitespace-normal text-sm overflow-hidden',
            'border border-0.5 border-solid border-[color-mix(in_srgb,var(--er-border-primary)_55%,transparent)] rounded-card',
            'transition-[border-color] duration-150 hover:border-(--er-border-secondary)',
            'card-drag shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_1px_2px_rgba(0,0,0,0.3),0_2px_6px_-2px_rgba(0,0,0,0.25)]',
            isLifted && 'card-drag-active',
            showGlow ? 'first-card-glow' : '',
          )}
        >
          {youtubeThumb && showThumbnail && (
            <div
              className="absolute top-0 right-0 h-full w-[32%] pointer-events-none overflow-hidden"
              style={{
                WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 45%)',
                maskImage: 'linear-gradient(to right, transparent 0%, black 45%)',
              }}
            >
              <div className="relative w-full h-full">
                {/* Official videos carry the country name and the contest logo
                    burned into their left side. The crop is anchored to the
                    right of the frame and zoomed toward it, so that text lands
                    outside the card instead of behind the song name. */}
                <img
                  ref={thumbFade.ref}
                  src={youtubeThumb}
                  className={classNames(
                    'w-full h-full object-cover opacity-[0.42]',
                    thumbFade.className,
                  )}
                  style={{
                    ...thumbFade.style,
                    display: 'block',
                    objectPosition: '82% 30%',
                    transform: 'scale(1.45)',
                    transformOrigin: '82% 30%',
                  }}
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.parentElement!.parentElement!.style.display = 'none';
                  }}
                  onLoad={(e) => {
                    thumbFade.onLoad();
                    const target = e.target as HTMLImageElement;
                    if (target.naturalWidth === 120 || target.naturalWidth === 320) {
                      target.parentElement!.parentElement!.style.display = 'none';
                    }
                  }}
                  alt=""
                />
              </div>
            </div>
          )}

          <div className="relative z-10 flex flex-row items-stretch w-full">
            <div className="relative -my-2 shrink-0 pb-px mr-0 font-bold w-8 pr-[0.01em] border-r-[0.05em] border-(--er-border-secondary) bg-(--er-surface-accent-70) bg-linear-to-b from-white/[0.07] to-black/8 text-(--er-text-primary) tabular-nums tracking-tighter items-center justify-center flex text-lg rounded-xs">
              {props.rank}
              {isNowPlaying && (
                <span
                  className="eq-bars absolute bottom-[3px] left-1/2 -translate-x-1/2"
                  title="Now playing"
                  aria-label="Now playing"
                >
                  <span />
                  <span />
                  <span />
                </span>
              )}
            </div>

            {/* A fixed box rather than one that stretches with the card, so a
                tall flag can't make its card taller than its neighbours. */}
            <div className="relative w-[4.25em] sm:w-[4.5em] h-[2.875rem] sm:h-12 shrink-0 self-center ml-2 -mr-3 overflow-hidden">
              {country.key !== 'yu' ? (
                <LazyLoadedFlag
                  code={country.key}
                  className={classNames(
                    'block w-full h-full opacity-80',
                    // Nepal's flag is taller than it is wide; fit it whole at the
                    // left of the box instead of cropping its pennants away.
                    country.key === 'np' ? 'object-contain object-left' : 'object-cover',
                  )}
                  style={{
                    WebkitMaskImage:
                      'linear-gradient(to right, rgba(0,0,0,0.9) 50%, transparent 100%)',
                    maskImage: 'linear-gradient(to right, rgba(0,0,0,0.9) 50%, transparent 100%)',
                  }}
                />
              ) : (
                <img
                  src="https://upload.wikimedia.org/wikipedia/commons/6/61/Flag_of_Yugoslavia_%281946-1992%29.svg"
                  alt="Flag of Yugoslavia"
                  className="block w-full h-full object-cover opacity-80"
                  style={{
                    WebkitMaskImage: 'linear-gradient(to right, black 70%, transparent 100%)',
                    maskImage: 'linear-gradient(to right, black 70%, transparent 100%)',
                  }}
                />
              )}
              {isGlobalMode && contestant && (
                <div className="absolute bottom-0 left-0 right-0 bg-(--er-button-neutral-40) text-(--er-text-secondary) text-sm font-bold tabular-nums tracking-wide text-center py-1 z-10">
                  {contestant.year}
                </div>
              )}
            </div>
            {/* END OF UPDATED FLAG SECTION */}

            {/* Text content section. Starts immediately after the flag container */}
            <div className="grow min-w-0 flex flex-col justify-center text-(--er-text-secondary) font-bold pl-3">
              <div className="overflow-hidden text-ellipsis whitespace-nowrap">{country?.name}</div>
              <div className="flex items-center justify-between font-normal">
                <div className="min-w-0">
                  {contestant ? (
                    <>
                      <span className="text-sm text-(--er-text-tertiary)">
                        {contestant?.artist}
                      </span>
                      <span
                        className={classNames(
                          'ml-1 px-1 text-xs text-(--er-text-tertiary) rounded-sm bg-(--er-surface-tertiary-70) ring-1 ring-inset ring-white/4',
                        )}
                      >
                        {contestant.song?.length && !contestant.song?.includes('TBD')
                          ? `"${contestant.song}"`
                          : `${contestant.song}`}
                      </span>

                      {(showTotalPoints || showTelePoints || showJuryPoints) && (
                        <div className="mt-1 text-xs text-(--er-text-subtle) mb-1 flex flex-wrap">
                          {showTotalPoints && (
                            <div className="flex items-center mr-2">
                              <span className="text-(--er-text-muted)">total:&nbsp;</span>
                              <span className="tabular-nums font-medium">{`${contestant?.votes?.totalPoints}`}</span>
                            </div>
                          )}
                          {showTelePoints && (
                            <div className="flex items-center mr-2">
                              <span className="text-(--er-text-muted)">tele:&nbsp;</span>
                              <span className="tabular-nums font-medium">{`${contestant?.votes?.telePoints}`}</span>
                            </div>
                          )}
                          {showJuryPoints && (
                            <div className="flex items-center mr-2">
                              <span className="text-(--er-text-muted)">jury:&nbsp;</span>
                              <span className="tabular-nums font-medium">{`${contestant?.votes?.juryPoints}`}</span>
                            </div>
                          )}
                        </div>
                      )}
                      {(contestant?.finalsRank ?? contestant?.contestRank) && showPlace && (
                        <div className="mt-1 text-xs text-(--er-text-subtle) mb-0 flex flex-wrap items-center mr-2">
                          <span className="text-(--er-text-muted)">place:&nbsp;</span>
                          <span className="tabular-nums font-medium">{`${contestant?.finalsRank ?? contestant?.contestRank}`}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-(--er-text-muted) font-bold">
                      Did not participate
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* The trailing column: song info on top, and the gripper below it
                unless this is the fixed, categorized total rank. The info
                control is a real button, which the drag library also leaves
                alone, so pressing it never starts a drag. */}
            <div className="relative shrink-0 w-[1.875rem] -my-[0.2em] flex flex-col items-center justify-between">
              {contestant?.youtube ? (
                <button
                  type="button"
                  aria-label="Song info"
                  title="Song info"
                  onClick={props.openSongModal}
                  className="w-6 h-6 grid place-items-center rounded-full text-(--er-text-muted) hover:text-(--er-text-secondary) transition-colors duration-150"
                >
                  <FaInfoCircle className="text-base" aria-hidden="true" />
                </button>
              ) : (
                <span />
              )}
              {!showTotalRank && (
                <div
                  id="gripper"
                  aria-hidden="true"
                  className="text-xl leading-none font-bold text-(--er-text-muted) opacity-70 tracking-[-0.2em] pr-[0.2em]"
                >
                  &#8942;&#8942;
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {categories?.length > 0 && (showTotalRank || showComparison) && (
        <div
          ref={categoryRankingsRef}
          className="mt-0 mx-[0.6em] shadow-[0_4px_10px_-4px_rgba(0,0,0,0.45)] rounded-b-md bg-(--er-surface-tertiary) bg-linear-to-b from-black/12 to-transparent border-[color-mix(in_srgb,var(--er-border-medium,var(--er-border-subtle))_60%,transparent)] border-x-[0.01em] border-b-[0.01em] overflow-x-auto relative ml-[2em]"
          onScroll={props.onCategoryScroll}
        >
          <div className="flex">
            {categories.map((category, index) => {
              if (!showTotalRank && index === activeCategory) {
                return null;
              }
              const categoryRankIndex = categoryRankings?.[category.name];
              const { arrowIcon, rankDifference } = getRankIconAndDiff(
                props.rank,
                categoryRankIndex,
              );
              return (
                <div
                  key={index}
                  className="px-2 py-1 text-xs shrink-0 text-(--er-text-tertiary) h-[2em] flex items-center"
                  title={`weight: ${category.weight}`}
                >
                  <span className="text-(--er-text-muted)">{category.name}:</span>{' '}
                  <span className="ml-1 font-medium tabular-nums text-(--er-text-secondary)">
                    {categoryRankIndex || '--'}
                  </span>
                  {arrowIcon && (
                    <FontAwesomeIcon
                      icon={arrowIcon}
                      className={classNames(
                        'ml-1 inline-block text-sm opacity-75',
                        rankDifference < 0
                          ? 'text-(--er-accent-success)'
                          : 'text-(--er-accent-error)',
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
