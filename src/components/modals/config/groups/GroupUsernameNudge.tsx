import React from 'react';

import { useAppSelector } from '../../../../hooks/stateHooks';
import { AppState } from '../../../../redux/store';
import UsernameField from '../UsernameField';

/**
 * Asks a signed-in user without a username to set one, wherever they meet a
 * group. Groups never share members' emails, so without a username the others
 * see only "No username" beside the person's rankings. Renders nothing once a
 * username is set, so saving one makes it disappear on its own.
 *
 * Don't place it inside a <form>: UsernameField saves on Enter, which would
 * also submit the surrounding form.
 */
const GroupUsernameNudge: React.FC<{ className?: string }> = ({ className = '' }) => {
  const user = useAppSelector((s: AppState) => s.auth.user);
  if (!user || user.username) return null;

  return (
    <div
      className={`space-y-2 p-3 rounded-lg bg-(--er-button-neutral)/15 ring-1 ring-white/5 ${className}`}
    >
      <p className="text-xs leading-relaxed text-(--er-text-tertiary)">
        Pick a username so group members know who you are. Your email is never shown to them.
      </p>
      <UsernameField />
    </div>
  );
};

export default GroupUsernameNudge;
