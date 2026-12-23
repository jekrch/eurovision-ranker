import { faChevronRight, faLock, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React from 'react';

import { Pool } from '../../../../utilities/api/types';
import { actionBtn, sectionLabel } from '../cloud/styles';
import { lockStatus, poolTitle } from './poolLabels';

/** The group's prediction pools. The owner opens them; everyone predicts. */
const GroupPoolsSection: React.FC<{
  pools: Pool[] | undefined;
  loading: boolean;
  isOwner: boolean;
  onOpen: (pool: Pool) => void;
  onNew: () => void;
}> = ({ pools, loading, isOwner, onOpen, onNew }) => (
  <section>
    <div className={`${sectionLabel} mb-2 flex items-center justify-between`}>
      <span>Prediction pools</span>
      {isOwner && (
        <button type="button" onClick={onNew} className={actionBtn}>
          <FontAwesomeIcon icon={faPlus} />
          New pool
        </button>
      )}
    </div>
    {loading && !pools && <div className="text-xs text-(--er-text-subtle)">Loading…</div>}
    {pools?.length === 0 && (
      <div className="text-xs text-(--er-text-subtle)">
        {isOwner
          ? 'Open a pool and everyone can predict the result of a final or semi-final.'
          : 'No pools yet. The group owner can open one.'}
      </div>
    )}
    {!!pools?.length && (
      <ul className="space-y-1">
        {pools.map((pool) => (
          <li key={pool.id}>
            <button
              type="button"
              onClick={() => onOpen(pool)}
              className="w-full text-left rounded-md px-3 py-2 flex items-center gap-3 bg-(--er-button-neutral)/15 hover:bg-(--er-button-neutral)/30 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="truncate text-(--er-text-primary)">{poolTitle(pool)}</div>
                <div className="text-2xs text-(--er-text-subtle)">
                  {pool.locked && <FontAwesomeIcon icon={faLock} className="mr-1" />}
                  {[
                    lockStatus(pool),
                    `${pool.submitted.length} predicted`,
                    !pool.locked && !pool.my_picks && "you haven't yet",
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              <FontAwesomeIcon
                icon={faChevronRight}
                className="text-2xs text-(--er-text-subtle) shrink-0"
              />
            </button>
          </li>
        ))}
      </ul>
    )}
  </section>
);

export default GroupPoolsSection;
