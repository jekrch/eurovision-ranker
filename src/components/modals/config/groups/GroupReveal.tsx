import { faForwardStep, faPause, faPlay, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React, { useEffect, useMemo, useState } from 'react';

import { CountryContestant } from '../../../../data/CountryContestant';
import {
  Ballot,
  revealBoard,
  revealedBallots,
  revealStepCount,
} from '../../../../utilities/groups/groupResults';
import { LazyLoadedFlag } from '../../../LazyFlag';
import { ghostBtn, primaryBtn } from '../cloud/styles';

const STEP_MS = 2200;
const ROW_REM = 2.25;

/**
 * Reads the members' votes out one at a time, first 1 to 10 points and then
 * the twelve, while the scoreboard reorders underneath.
 */
const GroupReveal: React.FC<{
  ballots: Ballot[];
  entries: CountryContestant[];
  nameOf: (userId: string) => string;
}> = ({ ballots, entries, nameOf }) => {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = revealStepCount(ballots);
  const done = step >= last;

  useEffect(() => {
    if (!playing || done) return;
    const timer = setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, done, step]);

  const board = useMemo(() => revealBoard(ballots, entries, step), [ballots, entries, step]);
  // rows keep their place in the document and only their offset changes, so
  // the move can be animated
  const rows = useMemo(
    () =>
      board
        .map((row, index) => ({ ...row, index }))
        .sort((a, b) => (a.entry.id < b.entry.id ? -1 : 1)),
    [board],
  );

  const revealed = revealedBallots(ballots, step);
  const current = revealed[revealed.length - 1];
  const name = current && nameOf(current.ballot.userId);
  const gives = name === 'You' ? 'You give' : `${name} gives`;
  const twelve = current && entries.find((e) => e.id === current.ballot.order[0]);

  let announcement = `${ballots.length} votes to come`;
  if (done) announcement = `${board[0]?.entry.country.name} wins!`;
  else if (current) {
    announcement = current.complete
      ? `${gives} 12 points to ${twelve?.country.name}!`
      : `${gives} 1 to 8 and 10 points`;
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-(--er-button-primary)/10 border border-(--er-button-primary)/30 px-3 py-2.5">
        <div className="text-2xs text-(--er-text-subtle)">
          {current ? `Vote ${revealed.length} of ${ballots.length}` : 'Ready'}
        </div>
        <div aria-live="polite" className="font-semibold text-(--er-text-primary) wrap-break-word">
          {announcement}
        </div>
      </div>

      <div className="flex items-center gap-1">
        {done ? (
          <button type="button" className={primaryBtn} onClick={() => setStep(0)}>
            <FontAwesomeIcon icon={faRotateLeft} />
            Start again
          </button>
        ) : (
          <>
            <button type="button" className={primaryBtn} onClick={() => setStep(step + 1)}>
              <FontAwesomeIcon icon={faForwardStep} />
              Next
            </button>
            <button type="button" className={ghostBtn} onClick={() => setPlaying(!playing)}>
              <FontAwesomeIcon icon={playing ? faPause : faPlay} />
              {playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className={ghostBtn} onClick={() => setStep(last)}>
              Skip to the end
            </button>
          </>
        )}
      </div>

      <ol className="relative" style={{ height: `${board.length * ROW_REM}rem` }}>
        {rows.map(({ entry, points, latest, index }) => (
          <li
            key={entry.id}
            data-place={index + 1}
            className="absolute inset-x-0 top-0 pb-1 transition-transform duration-700 ease-in-out motion-reduce:transition-none"
            style={{
              height: `${ROW_REM}rem`,
              transform: `translateY(${index * ROW_REM}rem)`,
            }}
          >
            <div
              className={classNames(
                'h-full flex items-center gap-2 px-2.5 rounded-md transition-colors duration-500',
                latest ? 'bg-(--er-button-neutral)/45' : 'bg-(--er-button-neutral)/15',
              )}
            >
              <LazyLoadedFlag
                code={entry.country.key}
                className="w-6 h-4 rounded-[2px] object-cover shrink-0"
              />
              <span className="flex-1 truncate text-(--er-text-primary)">{entry.country.name}</span>
              {latest !== undefined && (
                <span
                  className={classNames(
                    'min-w-6 h-5 px-1 rounded-sm inline-flex items-center justify-center text-2xs font-bold',
                    latest === 12
                      ? 'bg-(--er-button-primary) text-(--er-on-button-primary)'
                      : 'bg-white/10 text-(--er-text-secondary)',
                  )}
                >
                  {latest}
                </span>
              )}
              <span className="w-8 text-right font-semibold tabular-nums text-(--er-text-primary)">
                {points}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default GroupReveal;
