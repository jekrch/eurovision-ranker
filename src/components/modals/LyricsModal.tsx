import {
  faAlignLeft,
  faChartColumn,
  faChevronLeft,
  faPlay,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React from 'react';

import Modal from './Modal';
import { hairline } from './modalStyles';
import SongLyricsTab from './song/SongLyricsTab';
import { TabKey } from './song/songModalUtils';
import SongThumbnailBackdrop from './song/SongThumbnailBackdrop';
import SongVideoTab from './song/SongVideoTab';
import SongVotesTab from './song/SongVotesTab';
import { useSongModal } from './song/useSongModal';
import { CountryContestant } from '../../data/CountryContestant';
import { useAppSelector } from '../../hooks/stateHooks';
import { AppState } from '../../redux/store';
import TabBar from '../TabBar';
import TabButton from '../TabButton';

type SongModalProps = {
  isOpen: boolean;
  countryContestant?: CountryContestant;
  onClose: () => void;
  /**
   * Opened from another modal (the heat map, a contest sheet): the details
   * slide in over it, and this leads back to it.
   */
  back?: { label: string; onBack: () => void };
  /** how the details leave when opened from another modal (see Modal's `exit`) */
  exit?: 'back' | 'dismiss';
};

/**
 * A modal for displaying song details with a tabbed view: lyrics, an in-app
 * video player, and the song's voting results (which countries gave what
 * points, split by jury / televote where available). It's opened from the
 * detailsCard. Data loading and tab state live in useSongModal; each tab body
 * is its own component under ./song.
 */
const SongModal: React.FC<SongModalProps> = (props: SongModalProps) => {
  const m = useSongModal({ isOpen: props.isOpen, countryContestant: props.countryContestant });
  const { contestant, videoId } = m;
  const showThumbnail = useAppSelector((state: AppState) => state.root.showThumbnail);

  const tabProps = (tab: TabKey) => ({
    isActive: m.activeTab === tab,
    onClick: () => m.selectTab(tab),
    showLabel: true,
  });

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      stacked={!!props.back}
      exit={props.exit}
      className="z-50 select-text h-[36em] gradient-background-modal"
    >
      {showThumbnail && <SongThumbnailBackdrop videoId={videoId} />}
      {props.back && (
        <button
          type="button"
          onClick={props.back.onBack}
          className={classNames(
            '-mt-3 -ml-2.5 mb-1.5 inline-flex h-8 max-w-[calc(100%-2.5rem)] items-center gap-1.5 self-start rounded-full pl-2.5 pr-3',
            'text-xs font-medium text-(--er-text-tertiary) transition-colors duration-150',
            'hover:bg-white/10 hover:text-(--er-text-primary) motion-reduce:transition-none',
            'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--er-focus-ring)',
          )}
        >
          <FontAwesomeIcon icon={faChevronLeft} className="text-2xs" />
          <span className="truncate">{props.back.label}</span>
        </button>
      )}
      <div className={classNames('mr-[1.2em] mb-3', props.back ? 'mt-0' : 'mt-[-0.5em]')}>
        <div className="font-semibold text-base text-(--er-text-secondary) pr-6">
          {props.countryContestant?.country.name} &ndash; {contestant?.artist}
        </div>
        <div className="text-sm text-(--er-text-tertiary) italic mt-[0.15em]">
          "{contestant?.song}"
        </div>
      </div>

      <div>
        <TabBar activeKey={m.activeTab}>
          <TabButton {...tabProps('lyrics')} icon={faAlignLeft} label="Lyrics" />
          {videoId && <TabButton {...tabProps('video')} icon={faPlay} label="Video" />}
          {m.hasVotes && <TabButton {...tabProps('votes')} icon={faChartColumn} label="Votes" />}
        </TabBar>
        <div className={hairline}></div>
      </div>

      {/* fixed-height body so the modal doesn't resize when switching tabs */}
      <div className="flex-1 min-h-0 flex flex-col">
        {m.activeTab === 'lyrics' && (
          <SongLyricsTab
            composers={m.composers}
            lyricists={m.lyricists}
            hasLyrics={m.hasLyrics}
            lyrics={m.lyrics}
            engLyrics={m.engLyrics}
            showEng={m.showEng}
            showEngLyrics={m.showEngLyrics}
            updateShowEngLyrics={m.updateShowEngLyrics}
          />
        )}

        {/* Gated on isOpen so closing the modal hands the player off immediately
                (rather than letting it shrink with the modal's exit animation). */}
        {m.activeTab === 'video' && videoId && props.isOpen && props.countryContestant && (
          <SongVideoTab
            videoId={videoId}
            countryContestant={props.countryContestant}
            youtubeUrl={contestant?.youtube}
            artist={contestant?.artist}
            song={contestant?.song}
            popOut={m.popOut}
          />
        )}

        {m.activeTab === 'votes' && (
          <SongVotesTab
            roundVotes={m.roundVotes}
            selectedRound={m.selectedRound}
            setSelectedRound={m.setSelectedRound}
            activeRoundVotes={m.activeRoundVotes}
            hasJuryTeleSplit={m.hasJuryTeleSplit}
            sortKey={m.sortKey}
            sortDir={m.sortDir}
            onSort={m.handleSort}
            sortedVotes={m.sortedVotes}
          />
        )}
      </div>
    </Modal>
  );
};

export default SongModal;
