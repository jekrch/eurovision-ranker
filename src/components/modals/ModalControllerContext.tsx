import React, { createContext, useCallback, useContext, useState } from 'react';

import { CountryContestant } from '../../data/CountryContestant';
import { ModalType, useModal, UseModalReturn } from '../../hooks/useModal';
import useSorterModal from '../../hooks/useSortModal';
import { VideoPipProvider } from '../video/VideoPipContext';
import { AuthView } from './auth/AuthModal';

/**
 * Every piece of modal open/close/tab state the app surfaces, in one place.
 * Previously this lived in App and was threaded as ~30 props through AppContent
 * and AppModals; consumers now read it via useModalController() instead.
 */
export interface ModalControllerValue {
  // generic lazy-modal stack (main/name/map/song/config/tour/sortTour)
  modalState: UseModalReturn['modalState'];
  openModal: UseModalReturn['openModal'];
  closeModal: UseModalReturn['closeModal'];
  setModalTab: UseModalReturn['setModalTab'];
  currentTab: string;
  openMainModalWithTab: (tabName: string) => void;

  // config modal (sticky tab + nonce that forces a tab jump on a repeat open)
  configModalTab: string;
  configTabNonce: number;
  openConfigModalWithTab: (tabName: string, force?: boolean) => void;

  // song modal
  selectedCountryContestant: CountryContestant | undefined;
  /**
   * Opens a song's details. Given an origin, the details open over that modal
   * rather than replacing it, and offer a way back to it.
   */
  openSongModalWithData: (countryContestant: CountryContestant, origin?: SongOrigin) => void;
  /** The modal the open song details came from, if any. */
  songOrigin: SongOrigin | null;
  /** How the song details are leaving: back to their origin, or away entirely. */
  songExit: 'back' | 'dismiss';
  /** Closes the song details and returns to where they were opened from. */
  backFromSong: () => void;
  /** Closes the song details, and the modal they were opened from with them. */
  closeSongModal: () => void;

  // auth modal
  authModalOpen: boolean;
  setAuthModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  authModalView: AuthView | undefined;
  setAuthModalView: React.Dispatch<React.SetStateAction<AuthView | undefined>>;
  authModalAllowRegister: boolean;
  setAuthModalAllowRegister: React.Dispatch<React.SetStateAction<boolean>>;
  openLoginModal: () => void;

  // quiz modal (initialCode replays a ?quiz=<code> deep link)
  quizModalOpen: boolean;
  setQuizModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  quizCode: string | null;
  setQuizCode: React.Dispatch<React.SetStateAction<string | null>>;

  // join-group modal (token from an invite deep link)
  joinGroupToken: string | null;
  setJoinGroupToken: React.Dispatch<React.SetStateAction<string | null>>;

  // sorter modal
  isSorterModalOpen: boolean;
  openSorterModal: (items?: CountryContestant[]) => void;
  closeSorterModal: () => void;
  getItemsToSort: () => CountryContestant[];
}

/** A modal song details can be opened from, and come back to. */
export interface SongOrigin {
  modal: Extract<ModalType, 'map' | 'contestInfo'>;
  /** names the way back, e.g. 'Heat map' or 'Eurovision 2019' */
  label: string;
}

const ModalControllerContext = createContext<ModalControllerValue | undefined>(undefined);

/**
 * Owns all modal state and the pip<->song-modal wiring, exposing both to the tree
 * below via useModalController(). Wraps children in VideoPipProvider because the
 * floating (pip) player re-docks into the song modal on expand, so the two share
 * this state.
 */
export const ModalControllerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { modalState, openModal, closeModal, setModalTab, currentTab } = useModal('about');
  const [configModalTab, setConfigModalTab] = useState('display');
  // Incremented on forced opens so the ConfigModal jumps to the requested tab
  // even when the tab string is unchanged (overriding its sticky-tab memory).
  const [configTabNonce, setConfigTabNonce] = useState(0);

  const [selectedCountryContestant, setSelectedCountryContestant] = useState<
    CountryContestant | undefined
  >(undefined);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalView, setAuthModalView] = useState<AuthView | undefined>(undefined);
  const [authModalAllowRegister, setAuthModalAllowRegister] = useState(false);

  const [quizModalOpen, setQuizModalOpen] = useState(false);
  // a ?quiz=<code> deep link replays the exact same quiz; null = normal setup
  const [quizCode, setQuizCode] = useState<string | null>(null);

  const [joinGroupToken, setJoinGroupToken] = useState<string | null>(null);

  const { isSorterModalOpen, openSorterModal, closeSorterModal, getItemsToSort } = useSorterModal();

  function openMainModalWithTab(tabName: string): void {
    setModalTab(tabName);
    openModal('main');
  }

  function openConfigModalWithTab(tabName: string, force = false): void {
    setConfigModalTab(tabName);
    if (force) {
      setConfigTabNonce((n) => n + 1);
    }
    openModal('config');
  }

  // where the open song details came from. It's kept after they close, so a
  // stacked song modal still knows which way to leave during its exit, and is
  // replaced on the next open.
  const [songOrigin, setSongOrigin] = useState<SongOrigin | null>(null);
  const [songExit, setSongExit] = useState<'back' | 'dismiss'>('dismiss');

  function openSongModalWithData(countryContestant: CountryContestant, origin?: SongOrigin): void {
    setSelectedCountryContestant(countryContestant);
    setSongOrigin(origin ?? null);
    setSongExit('back');
    openModal('song');
  }

  function backFromSong(): void {
    setSongExit('back');
    closeModal('song');
  }

  function closeSongModal(): void {
    setSongExit('dismiss');
    closeModal('song');
    if (songOrigin) closeModal(songOrigin.modal);
  }

  const openLoginModal = useCallback(() => {
    setAuthModalView({ tab: 'login' });
    setAuthModalAllowRegister(false);
    setAuthModalOpen(true);
  }, []);

  const value: ModalControllerValue = {
    modalState,
    openModal,
    closeModal,
    setModalTab,
    currentTab,
    openMainModalWithTab,
    configModalTab,
    configTabNonce,
    openConfigModalWithTab,
    selectedCountryContestant,
    openSongModalWithData,
    songOrigin,
    songExit,
    backFromSong,
    closeSongModal,
    authModalOpen,
    setAuthModalOpen,
    authModalView,
    setAuthModalView,
    authModalAllowRegister,
    setAuthModalAllowRegister,
    openLoginModal,
    quizModalOpen,
    setQuizModalOpen,
    quizCode,
    setQuizCode,
    joinGroupToken,
    setJoinGroupToken,
    isSorterModalOpen,
    openSorterModal,
    closeSorterModal,
    getItemsToSort,
  };

  return (
    <ModalControllerContext.Provider value={value}>
      {/* re-open the song modal when a floating (pip) video is expanded; the
          modal's video tab then re-docks the still-playing player */}
      <VideoPipProvider
        onExpand={(countryContestant) => openSongModalWithData(countryContestant)}
        // popping the video out is a way of leaving the details for the app,
        // so whatever they were opened from goes too
        onMinimize={closeSongModal}
      >
        {children}
      </VideoPipProvider>
    </ModalControllerContext.Provider>
  );
};

export function useModalController(): ModalControllerValue {
  const ctx = useContext(ModalControllerContext);
  if (!ctx) {
    throw new Error('useModalController must be used within a ModalControllerProvider');
  }
  return ctx;
}
