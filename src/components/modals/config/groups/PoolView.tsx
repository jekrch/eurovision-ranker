import { faCheck, faClock, faLock, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React, { useEffect, useState } from 'react';

import { ContestId } from '../../../../data/Contests';
import { listPoolEntries } from '../../../../utilities/api/pools';
import { AuthUser, Group, Pool, PoolEntry } from '../../../../utilities/api/types';
import { memberLabels } from '../../../../utilities/groups/memberLabels';
import { toLocalInput } from '../../../../utilities/groups/poolScoring';
import GlobalConfirmationModal from '../../GlobalConfirmationModal';
import { apiErrToast } from '../cloud/helpers';
import { dangerBtn, ghostBtn, inputClass, primaryBtn, sectionLabel } from '../cloud/styles';
import { lockStatus, lockTime, poolTitle } from './poolLabels';
import PoolLeaderboard from './PoolLeaderboard';
import PoolPicker from './PoolPicker';
import { useContestEntries } from './useContestEntries';
import { useGroupPools } from './useGroupPools';

/** The longest wait worth a timer; beyond it the page won't still be open. */
const TIMER_LIMIT_MS = 24 * 3600_000;

/** One pool: your picks while it's open, everyone's once it has locked. */
const PoolView: React.FC<{
  pool: Pool;
  detail: Group;
  user: AuthUser | null;
  isOwner: boolean;
  actions: Pick<ReturnType<typeof useGroupPools>, 'refresh' | 'moveLock' | 'remove' | 'savePicks'>;
}> = ({ pool, detail, user, isOwner, actions }) => {
  const { entries, failed } = useContestEntries(pool.contest as ContestId, String(pool.year));
  const [predictions, setPredictions] = useState<PoolEntry[]>();
  const [newLock, setNewLock] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { refresh } = actions;

  // the others' picks can only be read once the pool has locked
  useEffect(() => {
    if (!pool.locked) return;
    let current = true;
    listPoolEntries(pool.id)
      .then((r) => current && setPredictions(r.entries ?? []))
      .catch((e) => apiErrToast(e, 'Failed to load predictions.'));
    return () => {
      current = false;
    };
  }, [pool.id, pool.locked]);

  // ask again just after the lock time, so the page turns over by itself
  useEffect(() => {
    const wait = new Date(pool.locks_at).getTime() - Date.now();
    if (pool.locked || wait <= 0 || wait > TIMER_LIMIT_MS) return;
    const timer = setTimeout(refresh, wait + 1500);
    return () => clearTimeout(timer);
  }, [pool.locks_at, pool.locked, refresh]);

  const labels = memberLabels(detail.members, user);
  const nameOf = (userId: string) =>
    labels.get(userId) ?? predictions?.find((p) => p.user_id === userId)?.username ?? 'Member';

  const moveLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newLock && (await actions.moveLock(pool.id, new Date(newLock).toISOString()))) {
      setNewLock(undefined);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-(--er-text-primary)">{poolTitle(pool)}</h3>
        <div className="text-xs text-(--er-text-subtle) mt-0.5">
          <FontAwesomeIcon icon={pool.locked ? faLock : faClock} className="mr-1.5" />
          {pool.locked ? `Locked ${lockTime(pool)}` : `${lockStatus(pool)}, ${lockTime(pool)}`}
        </div>
      </div>

      {failed && <div className="text-xs text-red-400">Couldn't load the year's entries.</div>}
      {!failed && (!entries || (pool.locked && !predictions)) && (
        <div className="text-xs text-(--er-text-subtle)">Loading…</div>
      )}

      {entries && !pool.locked && (
        <PoolPicker
          pool={pool}
          entries={entries}
          onSave={(picks) => actions.savePicks(pool.id, picks)}
        />
      )}
      {entries && pool.locked && predictions && (
        <PoolLeaderboard pool={pool} entries={entries} predictions={predictions} nameOf={nameOf} />
      )}

      {!pool.locked && (
        <section>
          <div className={`${sectionLabel} mb-2`}>Who has predicted</div>
          <ul className="space-y-1 text-xs">
            {[...labels].map(([id, name]) => {
              const submitted = pool.submitted.includes(id);
              return (
                <li key={id} className="flex items-center gap-2">
                  <span className="flex-1 truncate text-(--er-text-secondary)">{name}</span>
                  {submitted ? (
                    <FontAwesomeIcon
                      icon={faCheck}
                      className="text-(--er-text-primary)"
                      title="Predicted"
                    />
                  ) : (
                    <span className="text-2xs text-(--er-text-subtle)">Not yet</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {isOwner && (
        <section className="pt-2 border-t border-white/5">
          {newLock !== undefined && !pool.locked ? (
            <form onSubmit={moveLock} className="flex flex-wrap items-center gap-2">
              <input
                type="datetime-local"
                required
                aria-label="New lock time"
                className={`${inputClass} scheme-dark sm:w-auto`}
                value={newLock}
                onChange={(e) => setNewLock(e.target.value)}
              />
              <button type="submit" className={primaryBtn}>
                Move
              </button>
              <button type="button" className={ghostBtn} onClick={() => setNewLock(undefined)}>
                Cancel
              </button>
            </form>
          ) : (
            <>
              {!pool.locked && (
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() => setNewLock(toLocalInput(new Date(pool.locks_at)))}
                >
                  <FontAwesomeIcon icon={faClock} />
                  Move lock time
                </button>
              )}
              <button type="button" className={dangerBtn} onClick={() => setConfirmDelete(true)}>
                <FontAwesomeIcon icon={faTrash} />
                Delete pool
              </button>
            </>
          )}
        </section>
      )}

      <GlobalConfirmationModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => actions.remove(pool.id)}
        message="Delete this pool and everyone's predictions? This can't be undone."
      />
    </div>
  );
};

export default PoolView;
