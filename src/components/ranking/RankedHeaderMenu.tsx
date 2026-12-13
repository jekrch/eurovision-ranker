import {
  faCircleInfo,
  faCircleQuestion,
  faCopy,
  faEdit,
  faEllipsisH,
  faFile,
  faFileCode,
  faGlobe,
  faLink,
  faList,
  faPen,
  faPlay,
  faSlidersH,
  faSort,
  faTv,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React, { useEffect, useRef, useState } from 'react';

import { contests } from '../../data/Contests';
import { useAppDispatch, useAppSelector } from '../../hooks/stateHooks';
import { selectActiveRankedItems } from '../../redux/rankingSelectors';
import { setHeaderMenuOpen } from '../../redux/rootSlice';
import { AppDispatch, AppState } from '../../redux/store';
import { EXPORT_TYPE } from '../../utilities/export/ExportType';
import { copyToClipboard, copyUrlToClipboard } from '../../utilities/export/ExportUtil';
import { rankedHasAnyYoutubeLinks } from '../../utilities/YoutubeUtil';
import MenuItem from '../MenuItem';
import SubmenuItem from '../SubmenuItem';
import { useVideoPip } from '../video/VideoPipContext';
import ImageCaptureMenuItem from './ImageCaptureMenuItem';
import ImageStyleModal from './ImageStyleModal';

/** matches the standard dropdown's open/close timing (see Dropdown.tsx) */
const MENU_ENTER_MS = 150;
const MENU_LEAVE_MS = 100;

interface RankedHeaderMenuProps {
  onMapClick?: () => void;
  /** opens the contest sheet for the ranking's year; no item without it */
  onContestInfoClick?: () => void;
  /** names the contest year in that item, e.g. "Eurovision 2019" */
  contestInfoLabel?: string;
  openNameModal: () => void;
  openConfig: (tab: string) => void;
  openSorterModal: () => void;
  openQuizModal: () => void;
  generateYoutubePlaylistUrl?: () => string;
}

const RankedHeaderMenu: React.FC<RankedHeaderMenuProps> = (props: RankedHeaderMenuProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isImageStyleModalOpen, setIsImageStyleModalOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const rankedItems = useAppSelector(selectActiveRankedItems);
  const globalMenuOpenTrigger = useAppSelector((state: AppState) => state.root.headerMenuOpen);
  const globalMenuCloseNonce = useAppSelector((state: AppState) => state.root.headerMenuCloseNonce);
  const dispatch: AppDispatch = useAppDispatch();
  const { playList, hasPlayableVideos } = useVideoPip();
  const CLOSING_DURATION = 300;
  const menuNodeRef = useRef<HTMLUListElement>(null);

  // the menu stays mounted through its leave animation (`menuMounted`) and
  // animates open a frame after it mounts (`menuShown`), the same way the
  // Dropdown panel does. Both flip during render so the panel mounts in the
  // same render as the click and starts closing without a frame's delay.
  const [menuMounted, setMenuMounted] = useState(false);
  const [menuShown, setMenuShown] = useState(false);

  if (isMenuOpen && !menuMounted) {
    setMenuMounted(true);
  }

  if (!isMenuOpen && menuShown) {
    setMenuShown(false);
  }

  useEffect(() => {
    if (isMenuOpen) {
      // a freshly inserted element has no style for a transition to start
      // from, so read one back before asking for the open state
      menuNodeRef.current?.getBoundingClientRect();
      const frame = requestAnimationFrame(() => setMenuShown(true));

      return () => cancelAnimationFrame(frame);
    }

    if (!menuMounted) {
      return;
    }

    const timeout = setTimeout(() => setMenuMounted(false), MENU_LEAVE_MS);

    return () => clearTimeout(timeout);
  }, [isMenuOpen, menuMounted]);
  const showTotalRank = useAppSelector((state: AppState) => state.root.showTotalRank);
  const features = useAppSelector((state: AppState) => contests[state.root.contest].features);
  const toggleMenu = () => {
    const shouldClose = isMenuOpen;
    setIsMenuOpen(!isMenuOpen);

    if (shouldClose) {
      setTimeout(() => {
        document.body.classList.remove('no-scroll');
      }, CLOSING_DURATION);
    } else {
      document.body.classList.add('no-scroll');
    }
  };

  const handleClickOutside = (event: MouseEvent) => {
    const target = event.target as Element;

    // don't close menu during joyride tour
    const hasParentWithJoyrideId = (element: Element | null): boolean => {
      while (element) {
        if (element.id && element.id.startsWith('react-joyride')) {
          return true;
        }
        element = element.parentElement;
      }
      return false;
    };

    const isJoyrideElement = hasParentWithJoyrideId(target);

    if (!menuRef.current?.contains(target) && !isJoyrideElement) {
      setIsMenuOpen(false);
    }
  };

  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.classList.remove('no-scroll');
    };
  }, []);

  useEffect(() => {
    if (globalMenuOpenTrigger) {
      setIsMenuOpen(true);
      document.body.classList.add('no-scroll');
      dispatch(setHeaderMenuOpen(false));
    } else {
      setTimeout(() => {
        document.body.classList.remove('no-scroll');
      }, CLOSING_DURATION);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globalMenuOpenTrigger]);

  // the tour opens this menu to walk through it and closes it again when it
  // moves on to something else. Skipped on mount so a page load doesn't count
  // as a close request.
  const closedNonce = useRef(globalMenuCloseNonce);

  useEffect(() => {
    if (globalMenuCloseNonce === closedNonce.current) {
      return;
    }

    closedNonce.current = globalMenuCloseNonce;
    setIsMenuOpen(false);

    const timeoutId = setTimeout(() => {
      document.body.classList.remove('no-scroll');
    }, CLOSING_DURATION);

    return () => clearTimeout(timeoutId);
  }, [globalMenuCloseNonce]);

  function close() {
    setIsMenuOpen(false);
  }

  return (
    <div className="relative inline-block" ref={menuRef}>
      <button
        className={classNames(
          'tour-step-6 w-6 h-6 bg-(--er-surface-muted-accent) hover:bg-(--er-surface-light) rounded-full flex justify-center items-center cursor-pointer transition duration-150 active:scale-90',
          { 'bg-(--er-surface-light)!': isMenuOpen },
        )}
        onClick={toggleMenu}
      >
        <FontAwesomeIcon className="text-(--er-text-secondary)" icon={faEllipsisH} />
      </button>
      {menuMounted && (
        <ul
          ref={menuNodeRef}
          role="menu"
          style={{ transitionDuration: `${menuShown ? MENU_ENTER_MS : MENU_LEAVE_MS}ms` }}
          className={classNames(
            'absolute z-20 min-w-[190px] right-0 mt-2 origin-top-right rounded-xl border border-(--er-border-subtle) bg-(--er-surface-secondary) shadow-2xl shadow-black/50 overflow-hidden flex flex-col py-1',
            'transition motion-reduce:transition-none',
            menuShown
              ? 'translate-y-0 scale-100 opacity-100 ease-out'
              : 'pointer-events-none -translate-y-1 scale-95 opacity-0 ease-in',
          )}
        >
          {hasPlayableVideos && (
            <MenuItem icon={faPlay} text="Play Ranking" onClick={playList} afterClick={close} />
          )}

          {rankedHasAnyYoutubeLinks(rankedItems) && (
            <MenuItem
              icon={faTv}
              text="YouTube Playlist"
              className="tour-step-7"
              onClick={() => window.open(props.generateYoutubePlaylistUrl?.(), '_blank')}
              afterClick={close}
            />
          )}

          {features.quiz && (
            <MenuItem
              icon={faCircleQuestion}
              text="Quiz"
              onClick={props.openQuizModal}
              afterClick={close}
            />
          )}

          {props.onContestInfoClick && (
            <MenuItem
              icon={faCircleInfo}
              text={`About ${props.contestInfoLabel ?? 'this contest'}`}
              onClick={props.onContestInfoClick}
              afterClick={close}
            />
          )}

          {features.map && (
            <MenuItem
              icon={faGlobe}
              text="View Heat Map"
              className="tour-step-8"
              onClick={props.onMapClick}
              afterClick={close}
            />
          )}

          <MenuItem
            icon={faPen}
            text="Edit Name"
            onClick={() => props.openNameModal()}
            afterClick={close}
          />

          <MenuItem
            icon={faSlidersH}
            text="Categories"
            className="tour-step-9"
            onClick={() => props.openConfig('categories')}
            afterClick={close}
          />

          <MenuItem
            icon={faList}
            text="Rankings"
            onClick={() => props.openConfig('rankings')}
            afterClick={close}
          />

          <MenuItem
            icon={faEdit}
            text="Display settings"
            onClick={() => props.openConfig('display')}
            afterClick={close}
          />

          <MenuItem
            icon={faSort}
            text="Use Sorter"
            onClick={props.openSorterModal}
            disabled={rankedItems.length < 2 || showTotalRank}
            afterClick={close}
          />

          {rankedItems.length > 0 && (
            <ImageCaptureMenuItem
              className="text-(--r-accent-blue) hover:text-white mr-2"
              iconClassName="text-lg"
              onClick={() => setIsImageStyleModalOpen(true)}
              afterClick={close}
            />
          )}

          <SubmenuItem text="Copy" buttonIcon={faCopy}>
            <MenuItem text="URL" icon={faLink} onClick={copyUrlToClipboard} />

            <MenuItem
              text="Text"
              icon={faFile}
              onClick={() => copyToClipboard(rankedItems, EXPORT_TYPE.TEXT)}
            />

            <MenuItem
              text="CSV"
              icon={faFileCode}
              onClick={() => copyToClipboard(rankedItems, EXPORT_TYPE.CSV)}
            />

            <MenuItem
              text="JSON"
              icon={faFileCode}
              onClick={() => copyToClipboard(rankedItems, EXPORT_TYPE.JSON)}
            />
          </SubmenuItem>
        </ul>
      )}

      <ImageStyleModal
        isOpen={isImageStyleModalOpen}
        onClose={() => setIsImageStyleModalOpen(false)}
      />
    </div>
  );
};

export default RankedHeaderMenu;
