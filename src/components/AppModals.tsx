import React, { Suspense, useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';

import { useAppDispatch } from '../hooks/stateHooks';
import { setShowUnranked } from '../redux/rootSlice';
import { toastOptions } from '../utilities/ToasterUtil';
import AuthModal from './modals/auth/AuthModal';
import EmptyRankingModal from './modals/EmptyRankingModal';
import JoinGroupModal from './modals/groups/JoinGroupModal';
import { useModalController } from './modals/ModalControllerContext';

// lazy load the modal components to reduce initial bundle size
const LazyMainModal = React.lazy(() => import('./modals/MainModal'));
const LazyNameModal = React.lazy(() => import('./modals/NameModal'));
const LazyMapModal = React.lazy(() => import('./modals/MapModal'));
const LazyContestInfoModal = React.lazy(() => import('./modals/contestInfo/ContestInfoModal'));
const LazyConfigModal = React.lazy(() => import('./modals/config/ConfigModal'));
const LazySongModal = React.lazy(() => import('./modals/LyricsModal'));
const LazyQuizModal = React.lazy(() => import('./modals/quiz/QuizModal'));
const LazyJoyrideTour = React.lazy(() => import('../tour/JoyrideTour'));
const LazyJoyrideTourSort = React.lazy(() => import('../tour/JoyrideTourSort'));

// the sorter (and pako, which only it uses) stays out of the main bundle. It's
// fetched once the page goes idle, so the first open still animates in at once.
const loadSorterModal = () => import('./ranking/SorterModal');
const LazySorterModal = React.lazy(loadSorterModal);

interface AppModalsProps {
  // App-owned URL-writer arming counter, bumped by the tour modals on edits.
  setRefreshUrl: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * All of App's overlay surfaces: the lazily-loaded modal stack (main/name/song/
 * config/map/tour/sort-tour/quiz), the sorter, auth, join-group modals, and the
 * toast host. Extracted from App so the root component stays focused on layout +
 * state wiring; behavior is unchanged (same conditional render tree).
 */
const AppModals: React.FC<AppModalsProps> = ({ setRefreshUrl }) => {
  const dispatch = useAppDispatch();
  const {
    modalState,
    currentTab,
    openModal,
    closeModal,
    configModalTab,
    configTabNonce,
    openConfigModalWithTab,
    openLoginModal,
    selectedCountryContestant,
    songOrigin,
    songExit,
    backFromSong,
    closeSongModal,
    isSorterModalOpen,
    closeSorterModal,
    openSorterModal,
    getItemsToSort,
    authModalOpen,
    setAuthModalOpen,
    authModalView,
    quizModalOpen,
    setQuizModalOpen,
    quizCode,
    setQuizCode,
    joinGroupToken,
    setJoinGroupToken,
  } = useModalController();

  // The quiz modal fades out over ~300ms on close, so it has to stay mounted
  // past the point where quizModalOpen flips false. Latching this on the first
  // open mirrors the hasRendered gate the useModal-backed modals use.
  const [quizHasRendered, setQuizHasRendered] = useState(false);
  // same latch for the sorter, which keeps its session between opens
  const [sorterHasRendered, setSorterHasRendered] = useState(false);

  useEffect(() => {
    if (quizModalOpen) {
      setQuizHasRendered(true);
    }
  }, [quizModalOpen]);

  useEffect(() => {
    if (isSorterModalOpen) {
      setSorterHasRendered(true);
    }
  }, [isSorterModalOpen]);

  useEffect(() => {
    const prefetch = () => void loadSorterModal();
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetch, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(prefetch, 2000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <>
      {/* Render all modals conditionally */}
      <Suspense fallback={<div />}>
        {(modalState.main.isOpen || modalState.main.hasRendered) && (
          <LazyMainModal
            tab={currentTab}
            isOpen={modalState.main.isOpen}
            onClose={() => closeModal('main')}
            startTour={() => {
              dispatch(setShowUnranked(true));
              openModal('tour');
            }}
          />
        )}

        {(modalState.name.isOpen || modalState.name.hasRendered) && (
          <LazyNameModal isOpen={modalState.name.isOpen} onClose={() => closeModal('name')} />
        )}

        {(modalState.song.isOpen || modalState.song.hasRendered) && (
          <LazySongModal
            isOpen={modalState.song.isOpen}
            countryContestant={selectedCountryContestant}
            onClose={closeSongModal}
            back={songOrigin ? { label: songOrigin.label, onBack: backFromSong } : undefined}
            exit={songExit}
          />
        )}
      </Suspense>

      {/* the tour's settings step points at the panel itself (`.tour-step-14`,
          set inside ConfigModal), not at a wrapper here: a wrapper around a
          fixed-position modal has no size for the spotlight to sit on */}
      {(modalState.config.isOpen || modalState.config.hasRendered) && (
        <Suspense fallback={<div />}>
          <LazyConfigModal
            tab={configModalTab}
            tabRequestNonce={configTabNonce}
            isOpen={modalState.config.isOpen}
            onClose={() => closeModal('config')}
            startTour={() => {
              dispatch(setShowUnranked(true));
              openModal('tour');
            }}
            openAuthModal={openLoginModal}
          />
        </Suspense>
      )}

      {(modalState.map.isOpen || modalState.map.hasRendered) && (
        <Suspense fallback={<div />}>
          <LazyMapModal
            isOpen={modalState.map.isOpen}
            onClose={() => closeModal('map')}
            covered={modalState.song.isOpen && songOrigin?.modal === 'map'}
          />
        </Suspense>
      )}

      {(modalState.contestInfo.isOpen || modalState.contestInfo.hasRendered) && (
        <Suspense fallback={<div />}>
          <LazyContestInfoModal
            isOpen={modalState.contestInfo.isOpen}
            onClose={() => closeModal('contestInfo')}
            covered={modalState.song.isOpen && songOrigin?.modal === 'contestInfo'}
          />
        </Suspense>
      )}

      {(modalState.tour.isOpen || modalState.tour.hasRendered) && (
        <Suspense fallback={<div />}>
          <LazyJoyrideTour
            setRefreshUrl={setRefreshUrl}
            openConfigModal={openConfigModalWithTab}
            setConfigModalShow={(show) => (show ? openModal('config') : closeModal('config'))}
            setRunTour={(run) => (run ? openModal('tour') : closeModal('tour'))}
            runTour={modalState.tour.isOpen}
          />
        </Suspense>
      )}

      {(modalState.emptyRanking.isOpen || modalState.emptyRanking.hasRendered) && (
        <EmptyRankingModal
          isOpen={modalState.emptyRanking.isOpen}
          onClose={() => closeModal('emptyRanking')}
          onStartTour={() => {
            closeModal('emptyRanking');
            dispatch(setShowUnranked(true));
            openModal('tour');
          }}
        />
      )}

      {(modalState.sortTour.isOpen || modalState.sortTour.hasRendered) && (
        <Suspense fallback={<div />}>
          <LazyJoyrideTourSort
            openSortModal={openSorterModal}
            setRefreshUrl={setRefreshUrl}
            openConfigModal={openConfigModalWithTab}
            setConfigModalShow={(show) => (show ? openModal('config') : closeModal('config'))}
            setRunTour={(run) => (run ? openModal('sortTour') : closeModal('sortTour'))}
            runTour={modalState.sortTour.isOpen}
            closeSortModal={closeSorterModal}
          />
        </Suspense>
      )}

      {(isSorterModalOpen || sorterHasRendered) && (
        <Suspense fallback={<div />}>
          <LazySorterModal
            isOpen={isSorterModalOpen}
            onClose={closeSorterModal}
            initialItems={getItemsToSort()}
          />
        </Suspense>
      )}

      <JoinGroupModal
        isOpen={!!joinGroupToken}
        token={joinGroupToken}
        covered={authModalOpen}
        onClose={() => setJoinGroupToken(null)}
        onSignInRequired={openLoginModal}
        onJoined={() => {
          // Sticky-tab so the Groups tab is what they see when the
          // config modal opens.
          try {
            localStorage.setItem('configModalActiveTab', 'groups');
          } catch {
            /* ignore */
          }
          openConfigModalWithTab('groups');
        }}
      />

      {/* after the invite, so signing in to accept one opens on top of it */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialView={authModalView}
        joinToken={joinGroupToken}
        onAuthSuccess={() => {
          // the invite they signed in for is waiting underneath
          if (joinGroupToken) return;
          // Pre-seed the ConfigModal's sticky-tab storage so a first-mount
          // (modal never opened this session) still lands on Account.
          try {
            localStorage.setItem('configModalActiveTab', 'account');
          } catch {
            /* ignore */
          }
          openConfigModalWithTab('account');
        }}
      />

      {(quizModalOpen || quizHasRendered) && (
        <Suspense fallback={<div />}>
          <LazyQuizModal
            isOpen={quizModalOpen}
            initialCode={quizCode}
            onClose={() => {
              setQuizModalOpen(false);
              setQuizCode(null);
            }}
          />
        </Suspense>
      )}

      <Toaster toastOptions={toastOptions} position="top-center" />
    </>
  );
};

export default AppModals;
