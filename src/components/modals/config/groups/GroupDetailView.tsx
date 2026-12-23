import {
  faArrowLeft,
  faChevronRight,
  faPen,
  faRightFromBracket,
  faRotate,
  faSquarePollVertical,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Group } from '../../../../utilities/api/types';
import { Button } from '../../../Button';
import GlobalConfirmationModal from '../../GlobalConfirmationModal';
import { dangerBtn, ghostBtn, iconBtn, sectionLabel } from '../cloud/styles';
import EditGroupModal from './EditGroupModal';
import GroupAvatar from './GroupAvatar';
import GroupInvitesSection from './GroupInvitesSection';
import GroupMembersSection from './GroupMembersSection';
import GroupPoolsSection from './GroupPoolsSection';
import GroupResultsView from './GroupResultsView';
import GroupSharedRankingsSection from './GroupSharedRankingsSection';
import GroupUsernameNudge from './GroupUsernameNudge';
import NewPoolSheet from './NewPoolSheet';
import PoolView from './PoolView';
import { useGroupDetail } from './useGroupDetail';
import { useGroupPools } from './useGroupPools';

const GroupDetailView: React.FC<{
  groupId: string;
  cached?: Group;
  onBack: () => void;
  onLeftOrDeleted: () => void;
}> = ({ groupId, cached, onBack, onLeftOrDeleted }) => {
  const d = useGroupDetail(groupId, cached, onLeftOrDeleted);
  const { detail, isOwner, loading } = d;
  const p = useGroupPools(groupId);

  // Results and each pool open in place of the group's own page.
  const [page, setPage] = useState<{ kind: 'results' } | { kind: 'pool'; id: string } | null>(null);
  const [newPool, setNewPool] = useState(false);
  const pool = page?.kind === 'pool' ? p.pools?.find((x) => x.id === page.id) : undefined;
  const onResults = page?.kind === 'results';

  // Render the faded group-image backdrop into the modal shell (outside the
  // scrolling tab area) so it can bleed to the modal edges. `top` is the
  // scroll container's offset, which lines the backdrop up just under the nav.
  const rootRef = useRef<HTMLDivElement>(null);
  const [bg, setBg] = useState<{ host: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !detail?.image_url) {
      setBg(null);
      return;
    }
    const host = root.closest('[data-modal-content]') as HTMLElement | null;
    const scroller = root.closest('.overflow-y-auto') as HTMLElement | null;
    if (!host || !scroller) {
      setBg(null);
      return;
    }
    setBg({ host, top: scroller.offsetTop });
  }, [detail?.image_url]);

  // Each page starts at its top, not where the last one was scrolled to.
  const pageKey = pool?.id ?? (onResults ? 'results' : '');
  useLayoutEffect(() => {
    const scroller = rootRef.current?.closest('.overflow-y-auto');
    if (scroller) scroller.scrollTop = 0;
  }, [pageKey]);

  if (!detail) {
    return (
      <div className="text-sm">
        <Button variant="none" ripple={false} onClick={onBack} className={`${ghostBtn} mb-3`}>
          <FontAwesomeIcon icon={faArrowLeft} /> Back
        </Button>
        <div className="text-xs text-(--er-text-subtle)">
          {loading ? 'Loading…' : 'Group not available.'}
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="text-sm space-y-5">
      {/* Faded group image bled into the modal background for flavour.
                Portaled into the modal shell so it reaches the modal edges while
                stopping at the nav line; sits behind content via -z-10. */}
      {detail.image_url &&
        bg &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 overflow-hidden rounded-b-xl"
            style={{ top: bg.top }}
          >
            <img
              src={detail.image_url}
              alt=""
              className="w-full h-full object-cover opacity-[0.06] mask-[linear-gradient(to_bottom,black,transparent_75%)]"
            />
          </div>,
          bg.host,
        )}

      {/* Header */}
      <div className="flex items-center gap-2">
        <Button
          variant="none"
          ripple={false}
          onClick={pageKey ? () => setPage(null) : onBack}
          className={ghostBtn}
        >
          <FontAwesomeIcon icon={faArrowLeft} />
          {pageKey ? detail.name : 'Back'}
        </Button>
        <Button
          variant="none"
          ripple={false}
          onClick={() => {
            d.fetchDetail();
            d.fetchShared();
            p.refresh();
            if (isOwner) d.fetchInvites();
          }}
          disabled={loading}
          className={`${iconBtn} ml-auto`}
          title="Refresh"
        >
          <FontAwesomeIcon icon={faRotate} className={`text-xs ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {onResults && (
        <GroupResultsView detail={detail} user={d.user} sharedRankings={d.sharedRankings ?? []} />
      )}
      {pool && (
        <PoolView
          key={pool.id}
          pool={pool}
          detail={detail}
          user={d.user}
          isOwner={isOwner}
          actions={p}
        />
      )}

      {!pageKey && (
        <>
          <div className="flex items-start gap-3">
            <GroupAvatar group={detail} size="lg" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-(--er-text-primary) truncate">
                  {detail.name}
                </h3>
                {isOwner && (
                  <Button
                    variant="none"
                    ripple={false}
                    onClick={() => d.setEditing(true)}
                    className={iconBtn}
                    title="Edit group"
                  >
                    <FontAwesomeIcon icon={faPen} className="text-xs" />
                  </Button>
                )}
              </div>
              {detail.description && (
                <p className="text-xs text-(--er-text-subtle) mt-0.5 whitespace-pre-line wrap-break-word">
                  {detail.description}
                </p>
              )}
              <div className="text-2xs text-(--er-text-subtle) mt-1">
                {detail.member_count} / 20 {detail.member_count === 1 ? 'member' : 'members'}
              </div>
            </div>
          </div>

          <GroupUsernameNudge />

          {/* Results */}
          <section>
            <div className={`${sectionLabel} mb-2`}>Results</div>
            <button
              type="button"
              onClick={() => setPage({ kind: 'results' })}
              className="w-full text-left rounded-md px-3 py-2.5 flex items-center gap-3 bg-(--er-button-neutral)/15 hover:bg-(--er-button-neutral)/30 transition-colors"
            >
              <FontAwesomeIcon icon={faSquarePollVertical} className="text-(--er-text-subtle)" />
              <span className="flex-1 text-(--er-text-primary)">
                Add up everyone's rankings as votes
              </span>
              <FontAwesomeIcon
                icon={faChevronRight}
                className="text-2xs text-(--er-text-subtle) shrink-0"
              />
            </button>
          </section>

          <GroupPoolsSection
            pools={p.pools}
            loading={p.loading}
            isOwner={isOwner}
            onOpen={(x) => setPage({ kind: 'pool', id: x.id })}
            onNew={() => setNewPool(true)}
          />

          {/* Members */}
          <GroupMembersSection
            detail={detail}
            user={d.user}
            onRemove={isOwner ? d.setConfirmRemove : undefined}
            onMakeOwner={isOwner ? d.setConfirmMakeOwner : undefined}
          />

          {/* Invites (owner only) */}
          {isOwner && (
            <GroupInvitesSection
              detail={detail}
              invites={d.invites}
              loadingInvites={d.loadingInvites}
              onNewInvite={d.handleNewInvite}
              onCopyInvite={d.handleCopyInvite}
              onRevokeInvite={d.handleRevokeInvite}
            />
          )}

          {/* Shared rankings */}
          <GroupSharedRankingsSection
            sharedRankings={d.sharedRankings}
            loadingShares={d.loadingShares}
            user={d.user}
            onRefresh={d.fetchShared}
            onOpen={d.handleOpen}
            onConfirmUnshare={d.setConfirmUnshare}
          />

          {/* Danger zone */}
          <section className="pt-2 border-t border-white/5">
            {isOwner ? (
              <Button
                variant="none"
                ripple={false}
                onClick={() => d.setConfirmDelete(true)}
                className={dangerBtn}
              >
                <FontAwesomeIcon icon={faTrash} />
                Delete group
              </Button>
            ) : (
              <Button
                variant="none"
                ripple={false}
                onClick={() => d.setConfirmLeave(true)}
                className={dangerBtn}
              >
                <FontAwesomeIcon icon={faRightFromBracket} />
                Leave group
              </Button>
            )}
          </section>
        </>
      )}

      {newPool && <NewPoolSheet onClose={() => setNewPool(false)} onCreate={p.create} />}
      {d.editing && <EditGroupModal group={detail} onClose={() => d.setEditing(false)} />}

      <GlobalConfirmationModal
        isOpen={d.confirmDelete}
        onClose={() => d.setConfirmDelete(false)}
        onConfirm={d.handleDelete}
        message={`Delete "${detail.name}"? Members, invites, and shared rankings will be removed. This can't be undone.`}
      />
      <GlobalConfirmationModal
        isOpen={d.confirmLeave}
        onClose={() => d.setConfirmLeave(false)}
        onConfirm={d.handleLeave}
        message={`Leave "${detail.name}"? You'll lose access to anything shared with this group.`}
      />
      <GlobalConfirmationModal
        isOpen={!!d.confirmRemove}
        onClose={() => d.setConfirmRemove(null)}
        onConfirm={async () => {
          if (!d.confirmRemove) return;
          await d.handleRemoveMember(d.confirmRemove);
          p.refresh();
        }}
        message={`Remove ${d.confirmRemove?.username || 'this member'} from "${detail.name}"? The rankings they shared with the group and their predictions go too.`}
      />
      <GlobalConfirmationModal
        isOpen={!!d.confirmMakeOwner}
        onClose={() => d.setConfirmMakeOwner(null)}
        onConfirm={() => {
          if (d.confirmMakeOwner) d.handleMakeOwner(d.confirmMakeOwner);
        }}
        message={`Make ${d.confirmMakeOwner?.username || 'this member'} the owner of "${detail.name}"? You'll stay on as a member, and only they can give it back.`}
      />
      <GlobalConfirmationModal
        isOpen={!!d.confirmUnshare}
        onClose={() => d.setConfirmUnshare(null)}
        onConfirm={() => {
          if (d.confirmUnshare) d.handleUnshare(d.confirmUnshare);
        }}
        message={`Stop sharing "${d.confirmUnshare?.name || 'this ranking'}" with the group?`}
      />
      <GlobalConfirmationModal
        isOpen={!!d.confirmLoad}
        onClose={() => d.setConfirmLoad(null)}
        onConfirm={() => {
          if (d.confirmLoad) d.openById(d.confirmLoad.ranking_id);
        }}
        message={`You have unsaved changes. Discard them and load "${d.confirmLoad?.name || 'Untitled'}"?`}
      />
    </div>
  );
};

export default GroupDetailView;
