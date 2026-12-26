import {
  faShieldHalved,
  faTriangleExclamation,
  faUserGroup,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import { useAppDispatch, useAppSelector } from '../../../hooks/stateHooks';
import { setGroups } from '../../../redux/rootSlice';
import { AppState } from '../../../redux/store';
import { acceptInvite, previewInvite } from '../../../utilities/api/groups';
import { ApiError, GroupInvitePreview } from '../../../utilities/api/types';
import GroupUsernameNudge from '../config/groups/GroupUsernameNudge';
import Modal from '../Modal';
import ModalHeader from '../ModalHeader';

interface JoinGroupModalProps {
  isOpen: boolean;
  token: string | null;
  /** the sign-in form is open over it; the invite waits underneath */
  covered?: boolean;
  onClose: () => void;
  onSignInRequired: () => void;
  onJoined: (groupId: string) => void;
}

const primaryBtn =
  'w-full text-(--er-on-button-primary) font-medium py-2.5 px-4 rounded-lg text-sm bg-(--er-button-primary) hover:bg-(--er-button-primary-hover) shadow-xs shadow-black/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors';
const secondaryBtn =
  'w-full font-medium py-2.5 px-4 rounded-lg text-sm text-(--er-text-tertiary) hover:text-(--er-text-primary) hover:bg-white/4 transition-colors';

const JoinGroupModal: React.FC<JoinGroupModalProps> = ({
  isOpen,
  token,
  covered,
  onClose,
  onSignInRequired,
  onJoined,
}) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s: AppState) => s.auth.user);

  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<GroupInvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  const fetchPreview = useCallback(async () => {
    if (!token || !user) return;
    setLoading(true);
    setError(null);
    try {
      const p = await previewInvite(token);
      setPreview(p);
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'gone') {
        setError('This invite link is no longer valid. Ask the group owner for a new one.');
      } else if (e instanceof ApiError) {
        setError(e.body?.trim() || 'Failed to load invite.');
      } else {
        setError('Network error. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [token, user]);

  useEffect(() => {
    if (isOpen && token && user) fetchPreview();
    if (!isOpen) {
      setPreview(null);
      setError(null);
      setAccepting(false);
    }
  }, [isOpen, token, user, fetchPreview]);

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    try {
      const res = await acceptInvite(token);
      // Invalidate the cached groups list so the next open of the
      // Groups tab refetches and shows the new membership.
      dispatch(setGroups(null));
      toast.success(res.group_name ? `Joined "${res.group_name}".` : 'Joined group.');
      if (res.group_id) onJoined(res.group_id);
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'gone') {
        setError('This invite link is no longer valid.');
      } else if (e instanceof ApiError) {
        setError(e.body?.trim() || 'Failed to join.');
      } else {
        setError('Network error. Please try again.');
      }
    } finally {
      setAccepting(false);
    }
  };

  // Not signed in: prompt sign-in. We keep the modal open so the token
  // is still in URL state when they come back.
  if (isOpen && !user) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        covered={covered}
        className="max-w-md p-0! overflow-hidden"
      >
        <ModalHeader
          icon={faShieldHalved}
          title="Join a group"
          subtitle="Sign in to accept this invite."
        />
        <div className="px-6 py-5 space-y-3">
          <p className="text-sm text-(--er-text-tertiary)">
            You need an account to join. Sign in or create one, then reopen the link.
          </p>
          <button type="button" onClick={onSignInRequired} className={primaryBtn}>
            Sign In
          </button>
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Not now
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      covered={covered}
      className="max-w-md p-0! overflow-hidden"
    >
      <ModalHeader
        icon={faUserGroup}
        title="Join a group"
        subtitle="You've been invited to a Eurovision Ranker group."
      />

      <div className="px-6 py-5 space-y-4">
        {loading && <div className="text-xs text-(--er-text-subtle)">Loading invite…</div>}

        {error && (
          <div className="flex gap-2.5 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <FontAwesomeIcon
              icon={faTriangleExclamation}
              className="text-red-400 mt-0.5 shrink-0"
            />
            <div className="text-xs leading-relaxed text-(--er-text-tertiary)">{error}</div>
          </div>
        )}

        {!loading && !error && preview && (
          <>
            <div className="flex items-start gap-3 p-3 rounded-lg bg-(--er-button-neutral)/15">
              {preview.image_url ? (
                <img
                  src={preview.image_url}
                  alt=""
                  className="w-12 h-12 rounded-md object-cover ring-1 ring-white/10 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-md bg-linear-to-br from-(--er-button-primary) to-(--er-button-primary-hover) flex items-center justify-center text-white font-semibold shrink-0">
                  {(preview.group_name || '?').trim().charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-(--er-text-primary) truncate">
                  {preview.group_name}
                </div>
                {preview.description && (
                  <p className="text-xs text-(--er-text-subtle) mt-0.5 line-clamp-3 whitespace-pre-line wrap-break-word">
                    {preview.description}
                  </p>
                )}
                <div className="text-2xs text-(--er-text-subtle) mt-1">
                  {preview.member_count} {preview.member_count === 1 ? 'member' : 'members'}
                </div>
              </div>
            </div>

            {preview.already_member ? (
              <>
                <p className="text-sm text-(--er-text-tertiary)">
                  You're already a member of this group.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onJoined(preview.group_id);
                    onClose();
                  }}
                  className={primaryBtn}
                >
                  Open group
                </button>
              </>
            ) : (
              <>
                <GroupUsernameNudge />
                <button
                  type="button"
                  onClick={handleAccept}
                  disabled={accepting}
                  className={primaryBtn}
                >
                  {accepting ? 'Joining…' : `Join ${preview.group_name}`}
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className={secondaryBtn}>
              Not now
            </button>
          </>
        )}
      </div>
    </Modal>
  );
};

export default JoinGroupModal;
