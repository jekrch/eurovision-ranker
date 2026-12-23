import { faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React, { useState } from 'react';
import toast from 'react-hot-toast';

import { deleteAccount } from '../../../../utilities/api/me';
import { ApiError } from '../../../../utilities/api/types';
import NestedSheet from '../cloud/NestedSheet';
import { dangerBtn, ghostBtn, inputClass, sectionLabel } from '../cloud/styles';

/** Deletes the account, once its email has been typed out to confirm. */
const DeleteAccount: React.FC<{ email: string; onDeleted: () => void }> = ({
  email,
  onDeleted,
}) => {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string>();

  const matches = typed.trim().toLowerCase() === email.trim().toLowerCase();
  const close = () => {
    setOpen(false);
    setTyped('');
    setError(undefined);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matches) return;
    setDeleting(true);
    setError(undefined);
    try {
      await deleteAccount(typed.trim());
      toast.success('Account deleted.');
      onDeleted();
    } catch (e) {
      // the API says what has to happen first, such as handing over a group
      setError((e instanceof ApiError && e.body?.trim()) || "Couldn't delete your account.");
      setDeleting(false);
    }
  };

  return (
    <section className="pt-2 border-t border-white/5">
      <button type="button" className={dangerBtn} onClick={() => setOpen(true)}>
        <FontAwesomeIcon icon={faTrash} />
        Delete account
      </button>
      {open && (
        <NestedSheet onClose={close} title="Delete account">
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-(--er-text-secondary)">
              This deletes your saved rankings, your predictions and any group that only you are in.
              Links to your rankings stop working. It can't be undone.
            </p>
            <label className="block">
              <span className={`${sectionLabel} block mb-1`}>Type your email to confirm</span>
              <input
                className={inputClass}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={email}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
              />
            </label>
            {error && <div className="text-xs text-red-400">{error}</div>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={close} className={ghostBtn}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={!matches || deleting}
                className={`${dangerBtn} disabled:opacity-40 disabled:pointer-events-none`}
              >
                {deleting ? 'Deleting…' : 'Delete my account'}
              </button>
            </div>
          </form>
        </NestedSheet>
      )}
    </section>
  );
};

export default DeleteAccount;
