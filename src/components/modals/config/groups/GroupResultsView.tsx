import { faDownload, faPlay, faTableList } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React, { useEffect, useMemo, useState } from 'react';

import { contests, formatContestYear } from '../../../../data/Contests';
import { CountryContestant } from '../../../../data/CountryContestant';
import { AuthUser, Group, SharedRanking } from '../../../../utilities/api/types';
import { ordinal } from '../../../../utilities/contestStats';
import {
  Agreement,
  busiestYear,
  byAveragePlace,
  groupAgreement,
  groupBallots,
  groupStandings,
  groupYears,
  mostDivisive,
  Standing,
} from '../../../../utilities/groups/groupResults';
import { downloadGroupResultsImage } from '../../../../utilities/groups/groupResultsImage';
import { memberLabels } from '../../../../utilities/groups/memberLabels';
import { hasPoolResults } from '../../../../utilities/groups/poolScoring';
import { logger } from '../../../../utilities/logger';
import Dropdown from '../../../Dropdown';
import { LazyLoadedFlag } from '../../../LazyFlag';
import { ghostBtn, primaryBtn, sectionLabel } from '../cloud/styles';
import GroupReveal from './GroupReveal';
import SegmentedPills from './SegmentedPills';
import { useContestEntries } from './useContestEntries';

type Mode = 'points' | 'average';

const average = (n: number) => n.toFixed(1);

/** "3rd in the final", where the year has results. */
function realResult(entry: CountryContestant, entries: CountryContestant[]): string | undefined {
  if (!hasPoolResults('f', entries)) return undefined;
  const place = entry.contestant?.finalsRank;
  return place ? `${ordinal(place)} in the final` : 'not placed in the final';
}

const StandingRow: React.FC<{
  standing: Standing;
  place: number;
  mode: Mode;
  real?: string;
}> = ({ standing: { entry, points, averagePlace }, place, mode, real }) => (
  <li className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md bg-(--er-button-neutral)/15">
    <span className="w-5 text-right text-xs tabular-nums text-(--er-text-subtle)">{place}</span>
    <LazyLoadedFlag
      code={entry.country.key}
      className="w-6 h-4 rounded-[2px] object-cover shrink-0"
    />
    <div className="flex-1 min-w-0">
      <div className="truncate text-(--er-text-primary)">{entry.country.name}</div>
      <div className="truncate text-2xs text-(--er-text-subtle)">
        {[entry.contestant?.song, real].filter(Boolean).join(' · ')}
      </div>
    </div>
    <span className="font-semibold tabular-nums text-(--er-text-primary)">
      {mode === 'points' ? points : average(averagePlace)}
    </span>
  </li>
);

const Highlight: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="rounded-md bg-(--er-button-neutral)/15 px-3 py-2">
    <div className="text-2xs text-(--er-text-subtle)">{label}</div>
    <div className="text-(--er-text-primary) wrap-break-word">{children}</div>
  </div>
);

/** The group's shared rankings of one year, counted up as votes. */
const GroupResultsView: React.FC<{
  detail: Group;
  user: AuthUser | null;
  sharedRankings: SharedRanking[];
}> = ({ detail, user, sharedRankings }) => {
  const years = useMemo(() => groupYears(sharedRankings), [sharedRankings]);
  const labelOf = (y: (typeof years)[number]) => formatContestYear(y.contest, y.year);

  const [picked, setPicked] = useState<string>();
  const [mode, setMode] = useState<Mode>('points');
  const [revealing, setRevealing] = useState(false);
  const selected = years.find((y) => labelOf(y) === picked) ?? busiestYear(years);

  const { entries, failed } = useContestEntries(selected?.contest, selected?.year);
  const ballots = useMemo(
    () => (selected && entries ? groupBallots(sharedRankings, selected, entries) : []),
    [sharedRankings, selected, entries],
  );
  const byPoints = useMemo(() => groupStandings(ballots, entries ?? []), [ballots, entries]);
  const standings = mode === 'points' ? byPoints : byAveragePlace(byPoints);

  const [agreement, setAgreement] = useState<Agreement[]>([]);
  const year = selected?.year;
  useEffect(() => {
    setAgreement([]);
    if (!year || ballots.length < 2) return;
    let current = true;
    groupAgreement(ballots, year)
      .then((pairs) => current && setAgreement(pairs))
      .catch((e) => logger.error('Failed to compare rankings:', e));
    return () => {
      current = false;
    };
  }, [ballots, year]);

  const labels = memberLabels(detail.members, user);
  const nameOf = (userId: string) => labels.get(userId) ?? 'Member';
  const pairOf = ({ a, b }: Agreement) =>
    (b === user?.id ? [b, a] : [a, b]).map(nameOf).join(' and ');

  if (!selected) {
    return (
      <div className="text-xs text-(--er-text-subtle)">
        No results yet. Share a ranking of a contest year with the group and it counts as your vote.
      </div>
    );
  }

  const yearLabel = labelOf(selected);
  const voted = `${ballots.length} ${ballots.length === 1 ? 'member' : 'members'} voted`;
  const favourite = byPoints[0];
  const divisive = mostDivisive(byPoints);
  const closest = agreement[0];
  const furthest = agreement.length > 1 ? agreement[agreement.length - 1] : undefined;

  const saveImage = () =>
    downloadGroupResultsImage(
      {
        groupName: detail.name,
        subtitle: `${contests[selected.contest].label} ${selected.year} · ${voted}${mode === 'average' ? ' · average place' : ''}`,
        rows: standings
          .filter((s) => mode === 'average' || s.points > 0)
          .map((s) => ({
            countryKey: s.entry.country.key,
            country: s.entry.country.name,
            detail: [s.entry.contestant?.artist, s.entry.contestant?.song]
              .filter(Boolean)
              .join(' · '),
            value: mode === 'points' ? String(s.points) : average(s.averagePlace),
          })),
      },
      selected.year,
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Dropdown
          value={yearLabel}
          options={years.map(labelOf)}
          onChange={(value) => {
            setPicked(value);
            setRevealing(false);
          }}
        />
        {!revealing && (
          <SegmentedPills
            ariaLabel="Scoring"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'points', label: 'Points' },
              { value: 'average', label: 'Average place' },
            ]}
          />
        )}
      </div>

      {failed && <div className="text-xs text-red-400">Couldn't load the year's entries.</div>}
      {!entries && !failed && <div className="text-xs text-(--er-text-subtle)">Loading…</div>}

      {entries && ballots.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-1">
            {ballots.length > 1 && (
              <button
                type="button"
                className={revealing ? ghostBtn : primaryBtn}
                onClick={() => setRevealing(!revealing)}
              >
                <FontAwesomeIcon icon={revealing ? faTableList : faPlay} />
                {revealing ? 'Show the results' : 'Reveal the votes'}
              </button>
            )}
            {!revealing && (
              <button type="button" className={ghostBtn} onClick={saveImage}>
                <FontAwesomeIcon icon={faDownload} />
                Save image
              </button>
            )}
          </div>

          {revealing ? (
            <GroupReveal key={yearLabel} ballots={ballots} entries={entries} nameOf={nameOf} />
          ) : (
            <>
              {ballots.length > 1 && favourite && (
                <div className="grid sm:grid-cols-2 gap-1.5">
                  <Highlight label="Group favourite">
                    {favourite.entry.country.name}
                    {realResult(favourite.entry, entries) &&
                      `, ${realResult(favourite.entry, entries)}`}
                  </Highlight>
                  {divisive && (
                    <Highlight label="Splits the group most">
                      {divisive.entry.country.name}
                    </Highlight>
                  )}
                  {closest && (
                    <Highlight label="Most alike">
                      {pairOf(closest)}, {Math.round(closest.percent)}%
                    </Highlight>
                  )}
                  {furthest && (
                    <Highlight label="Least alike">
                      {pairOf(furthest)}, {Math.round(furthest.percent)}%
                    </Highlight>
                  )}
                </div>
              )}

              <section>
                <div className={`${sectionLabel} mb-2`}>
                  {mode === 'points' ? 'Points' : 'Average place'}
                </div>
                <ol className="space-y-1">
                  {standings.map((s, i) => (
                    <StandingRow
                      key={s.entry.id}
                      standing={s}
                      place={i + 1}
                      mode={mode}
                      real={realResult(s.entry, entries)}
                    />
                  ))}
                </ol>
                <p className="mt-2 text-2xs text-(--er-text-subtle)">
                  {mode === 'points'
                    ? "Each member's top 10 gets 12, 10, 8, 7, 6, 5, 4, 3, 2 and 1 points."
                    : 'A song someone left out counts as below the last one they ranked.'}
                </p>
              </section>

              <section>
                <div className={`${sectionLabel} mb-2`}>{voted}</div>
                <ul className="space-y-1">
                  {ballots.map((b) => (
                    <li key={b.userId} className="flex gap-2 text-xs">
                      <span className="shrink-0 text-(--er-text-primary)">{nameOf(b.userId)}</span>
                      <span className="truncate text-(--er-text-subtle)">
                        {b.rankingName || 'Untitled'}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-2xs text-(--er-text-subtle)">
                  If someone shared several rankings of the year, the one they shared last counts.
                </p>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default GroupResultsView;
