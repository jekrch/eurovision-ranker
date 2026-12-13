import { faPlay } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React from 'react';

import { CountryContestant } from '../../data/CountryContestant';
import { useAppSelector } from '../../hooks/stateHooks';
import { useImageFadeIn } from '../../hooks/useImageFadeIn';
import { getYoutubeThumbnail, getYouTubeVideoId } from '../../utilities/YoutubeUtil';
import { LazyLoadedFlag } from '../LazyFlag';
import { useVideoPip } from '../video/VideoPipContext';

interface SorterContestantCardProps {
  countryContestant: CountryContestant;
  showAsPreviousChoice?: boolean;
}

const SorterContestantCard: React.FC<SorterContestantCardProps> = ({
  countryContestant,
  showAsPreviousChoice,
}) => {
  const isGlobalMode = useAppSelector((state) => state.root.globalSearch);
  const showThumbnail = useAppSelector((state) => state.root.showThumbnail);
  const { playVideo } = useVideoPip();

  const contestant = countryContestant.contestant;
  const country = countryContestant.country;
  const youtubeThumb = getYoutubeThumbnail(contestant?.youtube);
  const thumbFade = useImageFadeIn(youtubeThumb);
  // links we can't embed fall back to opening YouTube
  const canPlayInline = !!(contestant?.youtube && getYouTubeVideoId(contestant.youtube));

  // flag related styles
  const flagContainerStyles =
    'absolute top-0 left-0 h-full w-[12em] pointer-events-none overflow-hidden';
  const flagImageStyles = 'w-full h-full object-cover opacity-60';
  // apply mask directly as inline style for flag image
  const flagMaskStyle: React.CSSProperties = {
    display: 'block',
    WebkitMaskImage: 'linear-gradient(to right, rgba(0,0,0,0.9) 40%, transparent 100%)',
    maskImage: 'linear-gradient(to right, rgba(0,0,0,0.9) 40%, transparent 100%)',
    objectPosition: 'center center',
    objectFit: 'cover',
  };

  // thumbnail related styles
  const thumbContainerStyles =
    'absolute top-0 right-0 h-full w-[38%] pointer-events-none overflow-hidden';
  const thumbContainerMask: React.CSSProperties = {
    WebkitMaskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.75) 45%)',
    maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.75) 45%)',
  };
  const thumbImageStyles = 'w-full h-full object-cover opacity-55';
  // Official videos carry the country name and contest logo burned into their
  // left side; anchoring the crop to the right of the frame and zooming toward
  // it keeps that text out of the card, as on the ranked cards.
  const thumbImageStyle: React.CSSProperties = {
    display: 'block',
    // these cards are taller than the ranked ones, so the crop sits higher and
    // closer in to keep the label along the bottom out of frame
    objectPosition: '82% 15%',
    transform: 'scale(1.6)',
    transformOrigin: '82% 15%',
  };

  // One soft shade behind all the text, rather than a dark chip per line: it
  // starts where the flag fades out, darkest behind the words, and clears
  // before the thumbnail so the video still shows through.
  const textShadeStyle: React.CSSProperties = {
    backgroundImage:
      'linear-gradient(to right, transparent 4.5rem, rgba(0,0,0,0.42) 9rem, rgba(0,0,0,0.28) 58%, transparent 82%)',
  };

  // note: removed useEffect hook for flag-mask css as styles are applied inline

  return (
    <div className="relative">
      {/* highlight if this was the previous choice */}
      {showAsPreviousChoice && (
        <>
          <div className="absolute inset-0 bg-(--er-interactive-primary) opacity-20 rounded-xl pointer-events-none z-20"></div>
          <div className="absolute inset-0 rounded-xl pointer-events-none z-20 ring-2 ring-inset ring-(--er-interactive-primary)"></div>
        </>
      )}

      <div
        className={classNames(
          'm-auto text-(--er-text-tertiary) bg-(--er-surface-primary) no-select choice-background',
          'relative mx-auto min-h-[9em]', // maintain minimum height
          'flex flex-col items-stretch whitespace-normal text-sm overflow-hidden', // allow internal overflow hidden
          'border border-solid border-[color-mix(in_srgb,var(--er-border-primary)_45%,transparent)] rounded-xl',
          'shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_1px_2px_rgba(0,0,0,0.3),0_4px_12px_-4px_rgba(0,0,0,0.35)]',
          'w-full z-10',
        )}
      >
        {/* flag background */}
        <div className={flagContainerStyles}>
          <div className="relative w-full h-full">
            {country.key !== 'yu' ? (
              <LazyLoadedFlag
                code={country.key}
                className={flagImageStyles}
                style={flagMaskStyle}
              />
            ) : (
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/6/61/Flag_of_Yugoslavia_%281946-1992%29.svg"
                alt="Flag of Yugoslavia"
                className={flagImageStyles}
                style={flagMaskStyle} // apply mask style directly
              />
            )}
          </div>
        </div>

        {/* youtube thumbnail */}
        {youtubeThumb && showThumbnail && (
          <div className={thumbContainerStyles} style={thumbContainerMask}>
            <div className="relative w-full h-full">
              <img
                ref={thumbFade.ref}
                src={youtubeThumb}
                onLoad={thumbFade.onLoad}
                className={classNames(thumbImageStyles, thumbFade.className)}
                style={{ ...thumbImageStyle, ...thumbFade.style }}
                alt=""
              />
            </div>
          </div>
        )}

        {/* the shade the text sits on */}
        <div className="absolute inset-0 pointer-events-none" style={textShadeStyle} />

        {/* content */}
        <div className="relative z-10 flex items-center gap-3 w-full min-h-[9em] py-3 pl-32 pr-3 [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">
          <div className="grow min-w-0">
            <div className="truncate text-xl font-bold tracking-tight text-(--er-text-primary)">
              {country?.name}
            </div>
            {contestant ? (
              <>
                <div className="truncate mt-0.5 text-base font-semibold text-(--er-text-primary)">
                  {contestant?.artist}
                </div>
                <div className="mt-1.5 flex items-center gap-2 min-w-0">
                  <span className="truncate px-1.5 py-0.5 text-sm text-(--er-text-secondary) rounded-sm bg-(--er-surface-tertiary-70) ring-1 ring-inset ring-white/5 [text-shadow:none]">
                    {contestant.song?.length && !contestant.song?.toLowerCase().includes('tbd')
                      ? `"${contestant.song}"`
                      : `${contestant.song}`}
                  </span>
                  {isGlobalMode && (
                    <span className="shrink-0 px-1.5 py-0.5 text-xs font-semibold tabular-nums rounded-sm bg-black/35 ring-1 ring-inset ring-white/10 text-(--er-text-secondary) [text-shadow:none]">
                      {contestant.year}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-1 text-sm italic text-(--er-text-tertiary)">
                did not participate
              </div>
            )}
          </div>

          {contestant?.youtube && (
            <a
              href={contestant.youtube}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Play ${country?.name}'s video`}
              title="Play video"
              className="shrink-0 self-start grid place-items-center w-9 h-9 rounded-full text-white bg-black/45 ring-1 ring-inset ring-white/15 shadow-md shadow-black/30 transition-[background-color,transform] duration-150 hover:bg-[#e62117] hover:scale-105 motion-reduce:hover:scale-100"
              onClick={(e) => {
                // don't count the click as picking this card
                e.stopPropagation();
                // modified clicks (new tab etc.) keep the plain link behavior
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                  return;
                }
                // play in the floating player instead of leaving the sorter
                if (canPlayInline) {
                  e.preventDefault();
                  playVideo(countryContestant);
                }
              }}
              // Enter on the link plays the video; it mustn't also pick the card
              onKeyDown={(e) => e.stopPropagation()}
            >
              <FontAwesomeIcon
                icon={faPlay}
                className="text-xs translate-x-px"
                aria-hidden="true"
              />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

export default SorterContestantCard;
