import { faCrown, faUserMinus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React from 'react';

import { AuthUser, Group, GroupMember } from '../../../../utilities/api/types';
import { iconBtn, sectionLabel } from '../cloud/styles';

const GroupMembersSection: React.FC<{
  detail: Group;
  user: AuthUser | null;
  /** Given to the owner, for acting on the other members. */
  onRemove?: (m: GroupMember) => void;
  onMakeOwner?: (m: GroupMember) => void;
}> = ({ detail, user, onRemove, onMakeOwner }) => (
  <section>
    <div className={`${sectionLabel} mb-2`}>Members</div>
    {!detail.members && <div className="text-xs text-(--er-text-subtle)">Loading…</div>}
    {detail.members && (
      <ul className="space-y-1">
        {detail.members.map((m) => {
          const isMe = user?.id === m.user_id;
          // Other members' emails are never sent; you still see your own.
          const label = isMe ? user?.username || m.username || user?.email : m.username;
          const who = label || 'this member';
          return (
            <li
              key={m.user_id}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-(--er-button-neutral)/15"
            >
              <div className="w-7 h-7 rounded-full bg-(--er-button-neutral)/40 flex items-center justify-center text-2xs text-(--er-text-primary) font-semibold shrink-0">
                {(label || '?').charAt(0).toUpperCase()}
              </div>
              <span className="truncate flex-1 text-(--er-text-primary)">
                {label || <span className="italic text-(--er-text-subtle)">No username</span>}
              </span>
              {m.role === 'owner' && (
                <FontAwesomeIcon icon={faCrown} className="text-2xs text-amber-400" title="Owner" />
              )}
              {isMe && <span className="text-2xs text-(--er-text-subtle) uppercase">You</span>}
              {!isMe && onMakeOwner && (
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => onMakeOwner(m)}
                  title="Make owner"
                  aria-label={`Make ${who} the owner`}
                >
                  <FontAwesomeIcon icon={faCrown} className="text-xs" />
                </button>
              )}
              {!isMe && onRemove && (
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => onRemove(m)}
                  title="Remove from group"
                  aria-label={`Remove ${who} from the group`}
                >
                  <FontAwesomeIcon icon={faUserMinus} className="text-xs" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    )}
  </section>
);

export default GroupMembersSection;
