import { ContestId, formatContestYear } from '../../../../data/Contests';
import { Pool } from '../../../../utilities/api/types';
import { ROUND_LABELS } from '../../../../utilities/groups/poolScoring';
import { timeUntil } from '../cloud/helpers';

export const poolTitle = (pool: Pool) =>
  `${formatContestYear(pool.contest as ContestId, pool.year)} ${ROUND_LABELS[pool.round].toLowerCase()}`;

export const lockTime = (pool: Pool) =>
  new Date(pool.locks_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function lockStatus(pool: Pool): string {
  if (pool.locked) return 'Locked';
  const left = timeUntil(pool.locks_at);
  return left === 'expired' ? 'Locking now' : `Locks in ${left}`;
}
