import { faArrowDown, faArrowUp, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React, { useState } from 'react';

import { CountryContestant } from '../../../../data/CountryContestant';
import { Pool } from '../../../../utilities/api/types';
import { POOL_PICKS, poolCandidates } from '../../../../utilities/groups/poolScoring';
import { LazyLoadedFlag } from '../../../LazyFlag';
import { iconBtn, primaryBtn, sectionLabel } from '../cloud/styles';

const flagClass = 'w-6 h-4 rounded-[2px] object-cover shrink-0';

/** Builds a prediction: ten countries, in order for a final. */
const PoolPicker: React.FC<{
  pool: Pool;
  entries: CountryContestant[];
  onSave: (picks: string[]) => Promise<boolean>;
}> = ({ pool, entries, onSave }) => {
  const ordered = pool.round === 'f';
  const candidates = poolCandidates(pool.round, entries);
  const saved = pool.my_picks ?? [];
  const [picks, setPicks] = useState(saved);
  const [saving, setSaving] = useState(false);

  const full = picks.length === POOL_PICKS;
  const changed = picks.join() !== saved.join();
  const byKey = new Map(entries.map((e) => [e.country.key, e]));

  const remove = (key: string) => setPicks(picks.filter((p) => p !== key));
  const move = (index: number, by: number) => {
    const next = [...picks];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setPicks(next);
  };

  const save = async () => {
    setSaving(true);
    await onSave(picks);
    setSaving(false);
  };

  let saveLabel = saved.length ? 'Save changes' : 'Save prediction';
  if (saving) saveLabel = 'Saving…';
  else if (!changed && saved.length) saveLabel = 'Saved';

  return (
    <div className="space-y-4">
      <p className="text-xs text-(--er-text-tertiary)">
        {ordered
          ? 'Predict the top 10 in order. A country that makes the real top 10 earns 10 points, less one for each place you are off. The right winner earns 10 more.'
          : 'Pick the 10 countries you think will qualify. Each one that does earns a point.'}
      </p>

      <section>
        <div className={`${sectionLabel} mb-2`}>
          Your {ordered ? 'top 10' : 'qualifiers'} ({picks.length} of {POOL_PICKS})
        </div>
        {picks.length === 0 && (
          <div className="text-xs text-(--er-text-subtle)">Tap a country below to add it.</div>
        )}
        <ol className="space-y-1">
          {picks.map((key, i) => {
            const name = byKey.get(key)?.country.name ?? key;
            return (
              <li
                key={key}
                className="flex items-center gap-2 pl-2.5 pr-1 rounded-md bg-(--er-button-neutral)/15"
              >
                {ordered && (
                  <span className="w-5 text-right text-xs tabular-nums text-(--er-text-subtle)">
                    {i + 1}
                  </span>
                )}
                <LazyLoadedFlag code={key} className={flagClass} />
                <span className="flex-1 truncate text-(--er-text-primary)">{name}</span>
                {ordered && (
                  <>
                    <button
                      type="button"
                      className={iconBtn}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      aria-label={`Move ${name} up`}
                    >
                      <FontAwesomeIcon icon={faArrowUp} className="text-xs" />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      disabled={i === picks.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label={`Move ${name} down`}
                    >
                      <FontAwesomeIcon icon={faArrowDown} className="text-xs" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => remove(key)}
                  aria-label={`Remove ${name}`}
                >
                  <FontAwesomeIcon icon={faXmark} className="text-xs" />
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <button
        type="button"
        className={`${primaryBtn} w-full`}
        disabled={!full || !changed || saving}
        onClick={save}
      >
        {saveLabel}
      </button>

      {!full && (
        <section>
          <div className={`${sectionLabel} mb-2`}>Countries</div>
          <div className="grid grid-cols-2 gap-1">
            {candidates
              .filter((e) => !picks.includes(e.country.key))
              .map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setPicks([...picks, e.country.key])}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-md text-left bg-(--er-button-neutral)/15 hover:bg-(--er-button-neutral)/40 transition-colors min-w-0"
                >
                  <LazyLoadedFlag code={e.country.key} className={flagClass} />
                  <span className="truncate text-(--er-text-primary)">{e.country.name}</span>
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default PoolPicker;
