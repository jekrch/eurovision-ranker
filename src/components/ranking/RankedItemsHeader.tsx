import { faCircleInfo, faSort, faShareNodes } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Ripples from 'react-ripples';

import RankedHeaderMenu from './RankedHeaderMenu';
import {
  ContestYearOption,
  contestYearOptions,
  contests,
  formatContestYear,
} from '../../data/Contests';
import { CountryContestant } from '../../data/CountryContestant';
import { useAppDispatch, useAppSelector } from '../../hooks/stateHooks';
import { useAllContestInfo, useYearOptionDetails } from '../../hooks/useContestInfo';
import { useHasUnsavedRanking, useRankingDirty } from '../../hooks/useRankingDirty';
import { selectActiveRankedItems } from '../../redux/rankingSelectors';
import { setActiveCategory, setContest, setShowTotalRank, setYear } from '../../redux/rootSlice';
import { AppDispatch, AppState } from '../../redux/store';
import Dropdown from '../Dropdown';
import GlobalConfirmationModal from '../modals/GlobalConfirmationModal';

const yearOptions = contestYearOptions();
const yearOptionLabels = yearOptions.map((o) => o.label);

interface IRankedItemsHeaderProps {
  setMapModalShow: () => void;
  /** Opens the contest sheet; without it (or for a contest with no info) there's no button. */
  openContestInfo?: () => void;
  openNameModal: () => void;
  openConfig: (tab: string) => void;
  generateYoutubePlaylistUrl: (rankedItems: CountryContestant[]) => string;
  className?: string;
  openSorterModal: () => void;
  openQuizModal: () => void;
}

/**
 * The small "i" beside the year that opens its contest sheet. It pops in, so
 * it doesn't appear in one frame when switching to a contest that has one.
 */
const ContestInfoButton: React.FC<{ onClick: () => void; label: string; className?: string }> = ({
  onClick,
  label,
  className = 'size-7',
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={`About ${label}`}
    title={`About ${label}`}
    data-umami-event="Contest info button"
    className={classNames(
      'pop-in-animation inline-grid shrink-0 place-items-center rounded-full align-middle',
      'text-(--er-text-subtle) transition-colors duration-150 motion-reduce:transition-none',
      'hover:bg-white/10 hover:text-(--er-text-secondary)',
      'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--er-focus-ring)',
      className,
    )}
  >
    <FontAwesomeIcon icon={faCircleInfo} className="text-sm" />
  </button>
);

const RankedItemsHeader: React.FC<IRankedItemsHeaderProps> = ({
  setMapModalShow,
  openContestInfo,
  generateYoutubePlaylistUrl,
  openNameModal,
  openConfig,
  className,
  openSorterModal,
  openQuizModal,
}) => {
  const dispatch: AppDispatch = useAppDispatch();
  const contest = useAppSelector((state: AppState) => state.root.contest);
  const year = useAppSelector((state: AppState) => state.root.year);
  const name = useAppSelector((state: AppState) => state.root.name);
  const globalSearch = useAppSelector((state: AppState) => state.root.globalSearch);
  const rankedItems = useAppSelector(selectActiveRankedItems);
  const showTotalRank = useAppSelector((state: AppState) => state.root.showTotalRank);
  const categories = useAppSelector((state: AppState) => state.root.categories);
  const showUnranked = useAppSelector((state: AppState) => state.root.showUnranked);
  const activeCategory = useAppSelector((state: AppState) => state.root.activeCategory);
  const loadedAuthor = useAppSelector((state: AppState) => state.auth.loadedAuthor);
  const currentRankingId = useAppSelector((state: AppState) => state.auth.currentRankingId);
  const user = useAppSelector((state: AppState) => state.auth.user);
  const { isDirty } = useRankingDirty();
  const hasUnsavedRanking = useHasUnsavedRanking();
  const [activeTab, setActiveTab] = useState(0);

  // Show a subtle attribution while a ranking loaded by id is still pristine.
  // It disappears on the first edit (dirty), signalling the viewer has taken
  // it over as their own working copy.
  const isPristineLoaded = !!(loadedAuthor && currentRankingId && !isDirty);
  const isOwnLoaded = !!(loadedAuthor && user && loadedAuthor.userId === user.id);
  const authorLabel = loadedAuthor?.username;

  useEffect(() => {
    if (activeTab === 0) {
      if (!showTotalRank && categories?.length) {
        dispatch(setShowTotalRank(true));
      }
      return;
    } else if (showTotalRank) {
      dispatch(setShowTotalRank(false));
    }
    dispatch(setActiveCategory(activeTab - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    setActiveTab(activeCategory !== undefined ? activeCategory + 1 : 0);
  }, [activeCategory]);

  // condition for disabling the sorter button
  const isSorterDisabled = rankedItems.length < 2 || showTotalRank;

  const titleYear = formatContestYear(contest, year);

  const hasContestInfo = !!openContestInfo && !!contests[contest].infoFile && !globalSearch;
  const contestInfoLabel = `${contests[contest].label} ${year}`;
  // host cities in the year picker, loaded once the page is idle
  const yearOptionDetail = useYearOptionDetails(yearOptions, showUnranked);
  // the host city, for the year title's tooltip
  const contestYearInfo = useAllContestInfo(hasContestInfo && !showUnranked, true)[contest]?.get(
    year,
  );
  const contestInfoTitle = contestYearInfo?.hostCity
    ? `About ${contestInfoLabel} · ${contestYearInfo.hostCity}`
    : `About ${contestInfoLabel}`;

  // picking another contest's year switches contest first (which resets the
  // year to that contest's default), then lands on the year that was picked
  const switchTo = (option: ContestYearOption) => {
    if (option.contest !== contest) {
      dispatch(setContest(option.contest));
      if (option.year !== contests[option.contest].defaultYear) dispatch(setYear(option.year));
    } else if (option.year !== year) {
      dispatch(setYear(option.year));
    }
  };

  // moving an unsaved ranking to another year asks first
  // the year waiting on the answer is kept after the dialog closes, so its
  // message doesn't empty while it fades out
  const [pendingSwitch, setPendingSwitch] = useState<ContestYearOption | null>(null);
  const [confirmingSwitch, setConfirmingSwitch] = useState(false);
  const selectContestYear = (label: string) => {
    const option = yearOptions.find((o) => o.label === label);
    if (!option || (option.contest === contest && option.year === year)) return;
    if (hasUnsavedRanking) {
      setPendingSwitch(option);
      setConfirmingSwitch(true);
    } else {
      switchTo(option);
    }
  };

  return (
    <div
      className={classNames(
        'z-40 rounded-t-md round-b-sm w-full text-center font-bold bg-(--er-surface-bar) gradient-background text-(--er-text-secondary) py-1 text-md tracking-tighter shadow-md ranked-bar-background',
        className,
      )}
    >
      {showUnranked ? (
        <div className="relative w-full m-auto flex items-center justify-center">
          {/* the picker stays centred in the bar; the info button is pinned to
              the bar's right edge rather than sitting beside it */}
          <Dropdown
            className="tour-step-1 min-w-[5em] w-auto"
            buttonClassName="h-[1.8em]!"
            value={titleYear}
            onChange={selectContestYear}
            options={yearOptionLabels}
            showSearch={true}
            getOptionDetail={yearOptionDetail}
          />
          {hasContestInfo && (
            <ContestInfoButton
              key={`${contest}-info`}
              onClick={openContestInfo!}
              label={contestInfoLabel}
              className="absolute right-1 top-1/2 -translate-y-1/2 size-7"
            />
          )}
        </div>
      ) : (
        // ---- main container for header content ----
        <div className="mx-2 flex justify-between items-center">
          <div className="w-6 h-6 tour-step-10">
            {' '}
            {/* Container to maintain layout space even if button isn't rendered, or helps with alignment */}
            {rankedItems?.length > 0 && ( // Only show if there are items
              <button
                title={
                  isSorterDisabled
                    ? 'Sorter unavailable (need >1 item and not on Total Rank tab)'
                    : 'Open Sorter'
                }
                aria-label="Open Sorter"
                data-umami-event="Sorter Button (header)"
                className={classNames(
                  'w-6 h-6 bg-(--er-surface-muted-accent) rounded-full flex justify-center items-center text-(--er-text-tertiary) hover:text-(--er-text-muted)',
                  {
                    'hover:bg-(--er-surface-light) hover:cursor-pointer': !isSorterDisabled,
                    'opacity-50 cursor-not-allowed': isSorterDisabled,
                  },
                )}
                onClick={openSorterModal}
                disabled={isSorterDisabled}
              >
                <FontAwesomeIcon className="" icon={faSort} />
              </button>
            )}
          </div>

          {/* ---- Center Content (Title) ---- */}
          <div className="justify-center text-center grow mx-2">
            {' '}
            {/* Use grow to take available space, mx-2 for spacing */}
            <div className="flex min-w-0 items-center justify-center">
              {hasContestInfo ? (
                // the year is the way into its contest sheet: it reads as the
                // title, with a small info mark that says it can be opened, and
                // stays on the title's own line
                <button
                  key={`${contest}-title`}
                  type="button"
                  onClick={openContestInfo}
                  aria-label={`About ${contestInfoLabel}`}
                  title={contestInfoTitle}
                  data-umami-event="Contest info title"
                  className={classNames(
                    'group -my-0.5 inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5',
                    'transition-colors duration-150 motion-reduce:transition-none',
                    'hover:bg-white/10 hover:text-(--er-text-primary)',
                    'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--er-focus-ring)',
                  )}
                >
                  {titleYear}
                  <FontAwesomeIcon
                    icon={faCircleInfo}
                    className="pop-in-animation text-xs opacity-55 transition-opacity duration-150 group-hover:opacity-100"
                  />
                </button>
              ) : (
                !globalSearch && <span className="shrink-0">{titleYear}</span>
              )}
              {name && (
                <span className="truncate font-bold text-(--er-text-tertiary) text-md">
                  {!globalSearch ? '\u00a0· ' : ''}
                  {name}
                </span>
              )}
            </div>
            {isPristineLoaded && (isOwnLoaded || authorLabel) && (
              <div
                className="mt-0.5 flex items-center justify-center gap-1 text-2xs font-medium tracking-normal text-(--er-text-subtle) opacity-80"
                title={
                  isOwnLoaded
                    ? 'You opened your own shared ranking'
                    : `Shared ranking by ${authorLabel}`
                }
              >
                <FontAwesomeIcon icon={faShareNodes} className="text-2xs" />
                <span className="truncate max-w-[14em]">
                  {isOwnLoaded ? 'shared ranking · by you' : <>shared ranking · by {authorLabel}</>}
                </span>
              </div>
            )}
          </div>
          {/* ---- End Center Content ---- */}

          {/* ---- Right Side Menu Button ---- */}
          <RankedHeaderMenu
            openNameModal={openNameModal}
            openConfig={openConfig}
            onMapClick={setMapModalShow}
            onContestInfoClick={hasContestInfo ? openContestInfo : undefined}
            contestInfoLabel={contestInfoLabel}
            openSorterModal={openSorterModal} // This is still needed for the menu item
            openQuizModal={openQuizModal}
            generateYoutubePlaylistUrl={() => generateYoutubePlaylistUrl(rankedItems)}
          />
          {/* ---- End Right Side Menu Button ---- */}
        </div>
      )}

      {/* portaled, so no transformed ancestor in the ranked column can
          trap the fixed-position dialog */}
      {createPortal(
        <GlobalConfirmationModal
          isOpen={confirmingSwitch}
          onClose={() => setConfirmingSwitch(false)}
          onConfirm={() => pendingSwitch && switchTo(pendingSwitch)}
          message={`Your ${titleYear} ranking isn't saved. Switch to ${pendingSwitch?.label ?? ''} anyway?`}
        />,
        document.body,
      )}

      {/* ... rest of the component (tabs) ... */}
      {!showUnranked && categories.length > 0 && (
        <div
          key={`total-tab-container`}
          className="flex bg-gray-800/40 border-(--er-border-lightest) mt-1 mb-[-0.2em] overflow-x-auto"
        >
          <Ripples key="total-ripple" placeholder={<></>}>
            <button
              key="total-tab"
              className={classNames(
                'px-4 py-[0.2em] text-sm font-strong shrink-0',
                activeTab === 0
                  ? 'text-(--r-accent-blue) border-b-0 border-(--r-accent-ring)'
                  : 'text-(--er-text-subtle) hover:text-(--er-interactive-primary)',
              )}
              onClick={() => setActiveTab(0)}
            >
              Total
            </button>
          </Ripples>
          {categories.map((category, index) => (
            <Ripples key={`ripple-${index + 1}`} placeholder={<></>}>
              <button
                key={`cat-btn-${index + 1}`}
                className={classNames(
                  'px-4 py-[0.2em] text-sm font-medium shrink-0',
                  activeTab === index + 1
                    ? 'text-(--r-accent-blue) border-b-0 border-(--r-accent-ring)'
                    : 'text-(--er-text-muted) hover:text-(--er-interactive-primary)',
                )}
                onClick={() => setActiveTab(index + 1)}
              >
                {category.name}
              </button>
            </Ripples>
          ))}
        </div>
      )}
    </div>
  );
};

export default RankedItemsHeader;
