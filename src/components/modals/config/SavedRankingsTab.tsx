import { faRotate, faUpload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React from 'react';

import { formatContestYear } from '../../../data/Contests';
import { useAppSelector } from '../../../hooks/stateHooks';
import { AppState } from '../../../redux/store';
import GlobalConfirmationModal from '../GlobalConfirmationModal';
import SignInPrompt from './cloud/SignInPrompt';
import { sectionLabel } from './cloud/styles';
import AccountHeader from './saved/AccountHeader';
import CurrentRankingCard from './saved/CurrentRankingCard';
import DeleteAccount from './saved/DeleteAccount';
import SavedRankingRow from './saved/SavedRankingRow';
import ShareWithGroupsSheet from './saved/ShareWithGroupsSheet';
import { useSavedRankings } from './saved/useSavedRankings';
import UsernameField from './UsernameField';

interface SavedRankingsTabProps {
  openAuthModal: () => void;
}

const SavedRankingsTab: React.FC<SavedRankingsTabProps> = ({ openAuthModal }) => {
  const c = useSavedRankings();
  const contest = useAppSelector((state: AppState) => state.root.contest);

  if (!c.user) {
    return (
      <SignInPrompt
        icon={faUpload}
        title="Save your rankings"
        description="Sign in or create an account to save and sync your rankings across devices."
        onSignIn={openAuthModal}
      />
    );
  }

  return (
    <div className="text-sm space-y-5">
      {/* Account header */}
      <AccountHeader email={c.user.email} onSignOut={c.logout} />

      {/* Username (how others see you when they open your shared rankings) */}
      <UsernameField />

      {/* Current ranking card */}
      <CurrentRankingCard
        name={c.name}
        year={c.year ? formatContestYear(contest, c.year) : ''}
        rankedItems={c.rankedItems}
        currentRankingId={c.currentRankingId}
        isDirty={c.isDirty}
        isEmpty={c.isEmpty}
        saving={c.saving}
        onSaveUpdate={c.handleSaveUpdate}
        onSaveNew={c.handleSaveNew}
      />

      {/* Saved rankings list */}
      <div>
        <div className={`${sectionLabel} mb-2 flex items-center justify-between`}>
          <div className="flex items-center gap-2">
            <span>Saved rankings</span>
            {c.rankings && c.rankings.length > 0 && (
              <span className="normal-case tracking-normal text-(--er-text-subtle) font-normal">
                {c.rankings.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={c.refresh}
            disabled={c.loading}
            className="w-6 h-6 inline-flex items-center justify-center rounded-sm text-(--er-text-tertiary) hover:text-(--er-text-primary) hover:bg-(--er-button-neutral)/40 disabled:opacity-40 transition-colors"
            title="Refresh"
          >
            <FontAwesomeIcon
              icon={faRotate}
              className={`text-xs ${c.loading ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
        {c.loading && <div className="text-xs text-(--er-text-subtle) py-2">Loading…</div>}
        {c.error && <div className="text-xs text-red-400 py-2">{c.error}</div>}
        {!c.loading && !c.error && c.rankings && c.rankings.length === 0 && (
          <div className="rounded-lg border border-dashed border-(--er-border-lightest) dark:border-(--er-border-darker) py-6 text-center text-xs text-(--er-text-subtle)">
            Nothing saved yet.
          </div>
        )}
        {!c.loading && !c.error && c.rankings && c.rankings.length > 0 && (
          <ul className="space-y-1">
            {c.rankings.map((r) => (
              <SavedRankingRow
                key={r.ranking_id}
                ranking={r}
                isCurrent={c.currentRankingId === r.ranking_id}
                isRenaming={c.renameId === r.ranking_id}
                renameValue={c.renameValue}
                setRenameValue={c.setRenameValue}
                onRenameSubmit={() => c.handleRenameSubmit(r)}
                onRenameCancel={() => c.setRenameId(null)}
                onRenameStart={() => {
                  c.setRenameId(r.ranking_id);
                  c.setRenameValue(r.name || '');
                }}
                onLoad={() => c.handleLoad(r)}
                onTogglePublic={() => c.handleTogglePublic(r)}
                onCopyShareLink={() => c.handleCopyShareLink(r)}
                onShare={() => c.openShare(r)}
                onDelete={() => c.setConfirmDelete(r)}
              />
            ))}
          </ul>
        )}
      </div>

      <DeleteAccount email={c.user.email} onDeleted={c.logout} />

      <GlobalConfirmationModal
        isOpen={!!c.confirmDelete}
        onClose={() => c.setConfirmDelete(null)}
        onConfirm={() => {
          if (c.confirmDelete) c.handleDelete(c.confirmDelete);
        }}
        message={`Delete "${c.confirmDelete?.name || 'Untitled'}"? This can't be undone.`}
      />

      <GlobalConfirmationModal
        isOpen={!!c.confirmLoad}
        onClose={() => c.setConfirmLoad(null)}
        onConfirm={() => {
          if (c.confirmLoad) c.doLoad(c.confirmLoad);
        }}
        message={`You have unsaved changes. Discard them and load "${c.confirmLoad?.name || 'Untitled'}"?`}
      />

      {c.shareTarget && (
        <ShareWithGroupsSheet
          target={c.shareTarget}
          groups={c.groups}
          rankings={c.rankings}
          shareLoading={c.shareLoading}
          pendingShareToggle={c.pendingShareToggle}
          onClose={() => c.setShareTarget(null)}
          onToggleShare={c.toggleShare}
        />
      )}
    </div>
  );
};

export default SavedRankingsTab;
