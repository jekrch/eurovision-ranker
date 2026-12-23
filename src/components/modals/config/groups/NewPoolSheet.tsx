import React, { useEffect, useState } from 'react';

import { defaultYear } from '../../../../data/Contestants';
import { ContestInfo } from '../../../../data/ContestInfo';
import { CreatePoolPayload, PoolRound } from '../../../../utilities/api/types';
import { getContestInfo } from '../../../../utilities/ContestInfoRepository';
import {
  defaultLockTime,
  POOL_YEARS,
  poolRounds,
  ROUND_LABELS,
  toLocalInput,
} from '../../../../utilities/groups/poolScoring';
import { logger } from '../../../../utilities/logger';
import Dropdown from '../../../Dropdown';
import NestedSheet from '../cloud/NestedSheet';
import { ghostBtn, inputClass, primaryBtn, sectionLabel } from '../cloud/styles';
import SegmentedPills from './SegmentedPills';

const NewPoolSheet: React.FC<{
  onClose: () => void;
  onCreate: (payload: CreatePoolPayload) => Promise<boolean>;
}> = ({ onClose, onCreate }) => {
  const [year, setYear] = useState(defaultYear);
  const [round, setRound] = useState<PoolRound>('f');
  const [info, setInfo] = useState<Map<string, ContestInfo>>();
  // what the owner typed, until they pick another show
  const [typedLock, setTypedLock] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getContestInfo()
      .then(setInfo)
      .catch((e) => logger.error('Failed to load contest dates:', e));
  }, []);

  const lock = typedLock ?? toLocalInput(defaultLockTime(round, info?.get(year)));
  const rounds = poolRounds(year);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const created = await onCreate({
      contest: 'esc',
      year: Number(year),
      round,
      locks_at: new Date(lock).toISOString(),
    });
    setSaving(false);
    if (created) onClose();
  };

  return (
    <NestedSheet onClose={onClose} title="New prediction pool">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <span className={`${sectionLabel} block mb-1`}>Contest</span>
          <Dropdown
            value={year}
            options={POOL_YEARS}
            showSearch
            onChange={(y) => {
              setYear(y);
              setTypedLock(undefined);
              if (!poolRounds(y).includes(round)) setRound('f');
            }}
          />
        </div>
        {rounds.length > 1 && (
          <div>
            <span className={`${sectionLabel} block mb-1`}>Show</span>
            <SegmentedPills
              ariaLabel="Show"
              value={round}
              onChange={(r) => {
                setRound(r);
                setTypedLock(undefined);
              }}
              options={rounds.map((r) => ({ value: r, label: ROUND_LABELS[r] }))}
            />
          </div>
        )}
        <label className="block">
          <span className={`${sectionLabel} block mb-1`}>Predictions lock at</span>
          <input
            type="datetime-local"
            required
            className={`${inputClass} scheme-dark`}
            value={lock}
            onChange={(e) => setTypedLock(e.target.value)}
          />
          <span className="block mt-1 text-2xs text-(--er-text-subtle)">
            In your time zone. Nobody sees the others' predictions before then, and nobody can
            change theirs after. You can move it until it passes.
          </span>
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className={ghostBtn}>
            Cancel
          </button>
          <button type="submit" disabled={saving || !lock} className={primaryBtn}>
            {saving ? 'Opening…' : 'Open pool'}
          </button>
        </div>
      </form>
    </NestedSheet>
  );
};

export default NewPoolSheet;
