import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import {
  createPool,
  deletePool,
  listPools,
  movePoolLock,
  savePoolEntry,
} from '../../../../utilities/api/pools';
import { ApiError, CreatePoolPayload, Pool } from '../../../../utilities/api/types';
import { apiErrToast } from '../cloud/helpers';

/**
 * The group's prediction pools and what can be done to them. They're fetched
 * each time a group is opened, not kept between visits: whether a pool is
 * locked and who has predicted go stale quickly.
 *
 * Every action resolves to whether it worked, after saying so.
 */
export function useGroupPools(groupId: string) {
  const [pools, setPools] = useState<Pool[]>();
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setPools((await listPools(groupId)) ?? []);
    } catch (e) {
      apiErrToast(e, 'Failed to load pools.');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = async (action: () => Promise<unknown>, done: string, failed: string) => {
    try {
      await action();
    } catch (e) {
      apiErrToast(e, failed);
      // a conflict means the pool isn't in the state we're showing
      if (e instanceof ApiError && (e.status === 409 || e.status === 404)) await refresh();
      return false;
    }
    toast.success(done);
    await refresh();
    return true;
  };

  return {
    pools,
    loading,
    refresh,
    create: (payload: CreatePoolPayload) =>
      run(() => createPool(groupId, payload), 'Pool opened.', 'Failed to open the pool.'),
    moveLock: (id: string, locksAt: string) =>
      run(() => movePoolLock(id, locksAt), 'Lock time moved.', 'Failed to move the lock time.'),
    remove: (id: string) =>
      run(() => deletePool(id), 'Pool deleted.', 'Failed to delete the pool.'),
    savePicks: (id: string, picks: string[]) =>
      run(() => savePoolEntry(id, picks), 'Prediction saved.', 'Failed to save your prediction.'),
  };
}
