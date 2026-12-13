import {
  faChartLine,
  faLayerGroup,
  faList,
  faSlidersH,
  faUserCircle,
  faUserGroup,
} from '@fortawesome/free-solid-svg-icons';
import React, { useEffect, useRef, useState } from 'react';

import Modal from '../Modal';
import { hairline } from '../modalStyles';
import AnalyzeTab from './AnalyzeTab';
import CategoriesTab from './CategoriesTab';
import DisplayTab from './DisplayTab';
import GroupsTab from './GroupsTab';
import RankingsTab from './RankingsTab';
import SavedRankingsTab from './SavedRankingsTab';
import { contests } from '../../../data/Contests';
import { useAppSelector } from '../../../hooks/stateHooks';
import { AppState } from '../../../redux/store';
import TabBar from '../../TabBar';
import TabButton from '../../TabButton';

type ConfigModalProps = {
  isOpen: boolean;
  tab: string;
  // Bumped on a forced (deep-link) open so we jump to `tab` even when it
  // matches the current selection — overriding the sticky-tab memory below.
  tabRequestNonce?: number;
  onClose: () => void;
  startTour: () => void;
  openAuthModal: () => void;
};

/**
 * This modal provides various advanced setting options to the user. It is opened
 * either from the main nav or individual tabs can be directly opened from other
 * locations: e.g. the ranked items header or the intro column in the ranked items list.
 *
 * @param props
 * @returns
 */
const ACTIVE_TAB_STORAGE_KEY = 'configModalActiveTab';

const ConfigModal: React.FC<ConfigModalProps> = (props: ConfigModalProps) => {
  const [activeTab, setActiveTab] = useState(() => {
    // A forced open (nonce already bumped at mount time) deep-links to the
    // requested tab, bypassing the sticky selection stored in localStorage.
    if (props.tabRequestNonce) {
      return props.tab === 'export' ? 'display' : props.tab;
    }
    try {
      const stored = localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
      if (stored === 'export') return 'display';
      return stored || props.tab;
    } catch {
      return props.tab;
    }
  });
  const globalSearch = useAppSelector((state: AppState) => state.root.globalSearch);
  // Analyze compares the ranking with how each country voted, so it needs votes
  const contestHasVotes = useAppSelector(
    (state: AppState) => contests[state.root.contest].features.votes,
  );
  // Reset to props.tab only when the requested tab actually changes (explicit deep-link),
  // not on mount and not every time the modal reopens — that keeps the selection sticky.
  const didMountRef = useRef(false);
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    setActiveTab(props.tab);
  }, [props.tab]);

  // Honor forced (deep-link) opens once the modal is already mounted: jump to
  // the requested tab whenever the nonce changes, even if `props.tab` did not.
  const didMountNonceRef = useRef(false);
  useEffect(() => {
    if (!didMountNonceRef.current) {
      didMountNonceRef.current = true;
      return;
    }
    setActiveTab(props.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.tabRequestNonce]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, activeTab);
    } catch {
      // ignore storage failures
    }
  }, [activeTab]);

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      className="isolate h-[85vh] max-h-[550px]!"
    >
      <div className="-mt-4">
        <TabBar activeKey={activeTab}>
          <TabButton
            isActive={activeTab === 'rankings'}
            onClick={() => setActiveTab('rankings')}
            icon={faList}
            label="Rankings"
            showLabel={activeTab === 'rankings' && 'wide'}
          />

          <TabButton
            isActive={activeTab === 'display'}
            onClick={() => setActiveTab('display')}
            icon={faSlidersH}
            label="Display"
            showLabel={activeTab === 'display' && 'wide'}
          />

          <TabButton
            isActive={activeTab === 'categories'}
            onClick={() => setActiveTab('categories')}
            icon={faLayerGroup}
            label="Categories"
            showLabel={activeTab === 'categories' && 'wide'}
          />

          {!globalSearch && contestHasVotes && (
            <TabButton
              isActive={activeTab === 'analyze'}
              onClick={() => setActiveTab('analyze')}
              icon={faChartLine}
              label="Analyze"
              showLabel={activeTab === 'analyze' && 'wide'}
            />
          )}

          <TabButton
            isActive={activeTab === 'account'}
            onClick={() => setActiveTab('account')}
            icon={faUserCircle}
            label="Account"
            showLabel={activeTab === 'account' && 'wide'}
          />

          <TabButton
            isActive={activeTab === 'groups'}
            onClick={() => setActiveTab('groups')}
            icon={faUserGroup}
            label="Groups"
            showLabel={activeTab === 'groups' && 'wide'}
          />
        </TabBar>
        <div className={hairline}></div>
      </div>

      {/* `key` is the active tab, so switching tabs mounts a fresh panel and
          replays its entrance (see transitions.css). Remounting also drops the
          outgoing tab's scroll offset, so every tab opens at the top. */}
      <div
        key={activeTab}
        className="tab-panel-enter-animation overflow-y-auto pt-4 pr-4 -mr-4 select-text pb-3 grow min-h-0 scrollbar-gutter-stable"
      >
        {activeTab === 'display' && <DisplayTab />}

        {activeTab === 'rankings' && <RankingsTab />}

        {activeTab === 'categories' && <CategoriesTab />}

        {activeTab === 'analyze' && contestHasVotes && <AnalyzeTab />}

        {activeTab === 'account' && <SavedRankingsTab openAuthModal={props.openAuthModal} />}

        {activeTab === 'groups' && <GroupsTab openAuthModal={props.openAuthModal} />}
      </div>
    </Modal>
  );
};

export default ConfigModal;
