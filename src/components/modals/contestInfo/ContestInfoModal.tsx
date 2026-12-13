import {
  faArrowRight,
  faCheck,
  faChevronLeft,
  faChevronRight,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import ContestTimeline from './ContestTimeline';
import { ContestSheet, useContestSheet } from './useContestSheet';
import { ContestInfo } from '../../../data/ContestInfo';
import { contests } from '../../../data/Contests';
import { countries } from '../../../data/Countries';
import { Country } from '../../../data/Country';
import { CountryContestant } from '../../../data/CountryContestant';
import { useAppDispatch, useAppSelector } from '../../../hooks/stateHooks';
import { useAllContestInfo } from '../../../hooks/useContestInfo';
import { useHasUnsavedRanking } from '../../../hooks/useRankingDirty';
import { setYear as setRankingYear } from '../../../redux/rootSlice';
import { AppState } from '../../../redux/store';
import {
  formatShowDates,
  ordinal,
  PlacedEntry,
  SplitWinner,
} from '../../../utilities/contestStats';
import { LazyLoadedFlag } from '../../LazyFlag';
import { SegmentedControl } from '../../SegmentedControl';
import { SlideSwap, SwapDirection } from '../../SlideSwap';
import Modal from '../Modal';
import { useModalController } from '../ModalControllerContext';
import { eyebrow, hairline } from '../modalStyles';

interface ContestInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** song details are open over the sheet */
  covered?: boolean;
}

const countryName = (key?: string) => countries.find((c) => c.key === key)?.name;

const flagClass = 'shrink-0 rounded-[2px] object-cover';

/** the details cards' outline and surface (see DetailsCard), for anything tappable here */
const cardClass = classNames(
  'border border-[color-mix(in_srgb,var(--er-border-primary)_55%,transparent)] rounded-card',
  'bg-(--er-card-surface) transition-colors duration-150 hover:border-(--er-border-secondary)',
  'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--er-focus-ring)',
  'motion-reduce:transition-none',
);

/** 'Tel Aviv, Israel' (with 'on behalf of' kept for the facts list) */
function hostLine(info: ContestInfo | undefined): string | undefined {
  if (!info?.hostCity) return undefined;
  const country = countryName(info.hostCountryKey);
  return country ? `${info.hostCity}, ${country}` : info.hostCity;
}

const YearStep: React.FC<{
  direction: 'older' | 'newer';
  year?: string;
  /** faded out and out of reach, but still holding its place */
  concealed?: boolean;
  onStep: () => void;
}> = ({ direction, year, concealed = false, onStep }) => (
  <button
    type="button"
    onClick={onStep}
    disabled={!year || concealed}
    aria-hidden={concealed || undefined}
    aria-label={year ? `Show ${year}` : undefined}
    title={year}
    className={classNames(
      'grid size-9 shrink-0 place-items-center rounded-full text-sm',
      'text-(--er-text-tertiary) bg-white/6 transition-[color,background-color,opacity] duration-200',
      'hover:bg-white/12 hover:text-(--er-text-primary)',
      'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--er-focus-ring)',
      'disabled:pointer-events-none motion-reduce:transition-none',
      concealed ? 'opacity-0' : year ? 'opacity-100' : 'opacity-30',
    )}
  >
    <FontAwesomeIcon icon={direction === 'older' ? faChevronLeft : faChevronRight} />
  </button>
);

const Facts: React.FC<{ info: ContestInfo }> = ({ info }) => {
  const dates = formatShowDates(info);
  const onBehalfOf = countryName(info.onBehalfOfKey);
  const facts: [string, React.ReactNode][] = [];

  if (info.edition) facts.push(['Edition', `${ordinal(info.edition)} contest`]);
  if (info.venue) facts.push(['Venue', info.venue]);
  if (dates) facts.push([info.status === 'cancelled' ? 'Planned' : 'Dates', dates]);
  if (onBehalfOf) {
    facts.push([
      'On behalf of',
      <span key="behalf" className="inline-flex items-center gap-1.5">
        <LazyLoadedFlag code={info.onBehalfOfKey!} className={`${flagClass} h-3 w-[1.1rem]`} />
        {onBehalfOf}
      </span>,
    ]);
  }
  if (info.presenters.length) {
    facts.push([
      info.presenters.length > 1 ? 'Presenters' : 'Presenter',
      info.presenters.join(', '),
    ]);
  }
  if (info.slogan) facts.push(['Slogan', info.slogan]);
  if (info.broadcasters.length) {
    facts.push([
      info.broadcasters.length > 1 ? 'Broadcasters' : 'Broadcaster',
      info.broadcasters.join(', '),
    ]);
  }

  if (!facts.length) return null;

  return (
    <dl className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
      {facts.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt className="text-(--er-text-muted)">{label}</dt>
          <dd className="m-0 text-(--er-text-secondary)">{value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
};

const medal = (place: number) =>
  place === 1
    ? 'bg-(--er-rank-gold)'
    : place === 2
      ? 'bg-(--er-rank-silver)'
      : place === 3
        ? 'bg-(--er-rank-bronze)'
        : undefined;

const ResultRow: React.FC<{
  entry: PlacedEntry;
  sub?: string;
  onOpen: (item: CountryContestant) => void;
}> = ({ entry, sub, onOpen }) => {
  const contestant = entry.item.contestant!;
  const medalClass = medal(entry.place);
  return (
    <button
      type="button"
      onClick={() => onOpen(entry.item)}
      className={classNames(
        'flex w-full min-h-12 items-stretch overflow-hidden text-left',
        cardClass,
      )}
    >
      <span
        className={classNames(
          'flex w-9 shrink-0 items-center justify-center text-sm font-bold tabular-nums',
          'border-r border-black/20',
          medalClass
            ? `${medalClass} text-(--er-on-rank-medal)`
            : 'bg-(--er-surface-accent-70) bg-linear-to-b from-white/[0.07] to-black/8 text-(--er-text-primary)',
        )}
      >
        {entry.place}
      </span>
      <LazyLoadedFlag
        code={entry.item.country.key}
        className={`${flagClass} my-auto ml-2.5 h-[1.1rem] w-[1.65rem]`}
      />
      <span className="min-w-0 flex-1 py-1.5 pl-2.5 pr-2">
        <span className="block truncate text-sm font-semibold text-(--er-text-primary)">
          {contestant.song}
        </span>
        <span className="block truncate text-xs text-(--er-text-tertiary)">
          {contestant.artist} · {entry.item.country.name}
        </span>
      </span>
      {entry.points !== undefined && (
        <span className="flex shrink-0 flex-col items-end justify-center pr-3">
          <span className="text-sm font-bold tabular-nums text-(--er-text-primary)">
            {entry.points}
          </span>
          {sub && <span className="text-2xs text-(--er-text-muted)">{sub}</span>}
        </span>
      )}
    </button>
  );
};

const SplitCard: React.FC<{
  label: string;
  winner: SplitWinner;
  onOpen: (item: CountryContestant) => void;
}> = ({ label, winner, onOpen }) => (
  <button
    type="button"
    onClick={() => onOpen(winner.entry.item)}
    className={classNames('min-w-0 p-2.5 text-left', cardClass)}
  >
    <span className="block text-xs text-(--er-text-muted)">{label}</span>
    <span className="mt-1 flex min-w-0 items-center gap-1.5 text-sm font-semibold text-(--er-text-primary)">
      <LazyLoadedFlag code={winner.entry.item.country.key} className={`${flagClass} h-3.5 w-5`} />
      <span className="truncate">{winner.entry.item.country.name}</span>
    </span>
    <span className="block text-xs text-(--er-text-tertiary)">{winner.points} points</span>
  </button>
);

const Results: React.FC<{
  sheet: ContestSheet;
  onOpen: (item: CountryContestant) => void;
}> = ({ sheet, onOpen }) => {
  const results = sheet.results!;
  const winnerPoints = results.podium[0]?.points;

  const sub = (entry: PlacedEntry) => {
    if (entry.place === 1) return results.tie ? 'tie' : 'points';
    if (winnerPoints === undefined || entry.points === undefined) return undefined;
    return `−${winnerPoints - entry.points}`;
  };

  const footnotes: string[] = [];
  if (results.tie) footnotes.push(`${results.podium.length}-way tie for first`);
  if (results.last) {
    const pts = results.last.points;
    footnotes.push(
      `Last in the final: ${results.last.item.country.name}` +
        (pts !== undefined ? `, ${pts} ${pts === 1 ? 'point' : 'points'}` : ''),
    );
  }
  if (results.placesFromPoints) footnotes.push('Placings worked out from final points');

  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={classNames(eyebrow, 'mb-0.5')}>Results</h3>
      {results.podium.map((entry) => (
        <ResultRow
          key={entry.item.uid ?? entry.item.id}
          entry={entry}
          sub={sub(entry)}
          onOpen={onOpen}
        />
      ))}
      {footnotes.length > 0 && (
        <p className="m-0 pt-0.5 text-xs text-(--er-text-muted)">{footnotes.join(' · ')}</p>
      )}
      {(results.televoteWinner || results.juryWinner) && (
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {results.televoteWinner && (
            <SplitCard label="Televote winner" winner={results.televoteWinner} onOpen={onOpen} />
          )}
          {results.juryWinner && (
            <SplitCard label="Jury winner" winner={results.juryWinner} onOpen={onOpen} />
          )}
        </div>
      )}
    </section>
  );
};

const CountryChip: React.FC<{ country: Country }> = ({ country }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/6 py-0.5 pl-1.5 pr-2.5 text-xs text-(--er-text-secondary) ring-1 ring-inset ring-white/10">
    <LazyLoadedFlag code={country.key} className={`${flagClass} h-3 w-[1.1rem]`} />
    {country.name}
  </span>
);

const Participation: React.FC<{ sheet: ContestSheet }> = ({ sheet }) => {
  const { info, results, changes, countries: count, entries } = sheet;
  if (!count) return null;

  const details: string[] = [];
  if (entries.length > count) details.push(`${entries.length} songs`);
  if (results && results.finalists < count) details.push(`${results.finalists} in the final`);
  const semis = info?.semiFinalDates.length ?? 0;
  if (semis && info?.status !== 'cancelled') {
    details.push(semis > 1 ? `${semis} semi-finals` : '1 semi-final');
  }

  const groups = changes
    ? ([
        ['Debuted', changes.debuts],
        ['Returned', changes.returns],
        ['Withdrew', changes.withdrawals],
      ] as const)
    : [];

  return (
    <section className="flex flex-col gap-2">
      <h3 className={eyebrow}>Who took part</h3>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-3xl font-bold leading-none tabular-nums text-(--er-text-primary)">
          {count}
        </span>
        <span className="text-sm text-(--er-text-secondary)">countries</span>
        {details.length > 0 && (
          <span className="text-xs text-(--er-text-muted)">· {details.join(' · ')}</span>
        )}
      </div>
      {groups.map(
        ([label, list]) =>
          list.length > 0 && (
            <div key={label} className="flex flex-wrap items-center gap-1.5">
              <span className="w-[4.75rem] shrink-0 text-xs text-(--er-text-muted)">{label}</span>
              {list.map((country) => (
                <CountryChip key={country.key} country={country} />
              ))}
            </div>
          ),
      )}
    </section>
  );
};

const SheetBody: React.FC<{
  sheet: ContestSheet;
  onOpen: (item: CountryContestant) => void;
}> = ({ sheet, onOpen }) => {
  const { info, results } = sheet;
  const cancelled = info?.status === 'cancelled';

  const notice = cancelled
    ? 'This contest was cancelled. Its songs had been chosen, but never competed.'
    : !results
      ? 'Results for this year aren’t in the ranker’s data yet.'
      : undefined;

  return (
    <div className="flex flex-col gap-5">
      {notice && (
        <p className="m-0 rounded-card border border-dashed border-[color-mix(in_srgb,var(--er-border-primary)_55%,transparent)] bg-(--er-card-surface) px-3 py-2 text-sm text-(--er-text-secondary)">
          {notice}
        </p>
      )}
      {info && <Facts info={info} />}
      {results && <Results sheet={sheet} onOpen={onOpen} />}
      <Participation sheet={sheet} />
      {info && info.notes.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <div className={hairline} />
          {info.notes.map((note) => (
            <p key={note} className="m-0 pt-1 text-sm text-(--er-text-secondary)">
              {note}
            </p>
          ))}
        </section>
      )}
      {info?.source && (
        <p className="m-0 text-2xs text-(--er-text-subtle)">
          Facts from{' '}
          <a
            href={info.source}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-(--er-text-tertiary)"
          >
            Wikipedia
          </a>
          ; results from the ranker’s data.
        </p>
      )}
    </div>
  );
};

type Mode = 'year' | 'all';

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All years' },
];

/** what the header shows: a year's title and host, or the timeline's */
type HeadItem = { kind: 'year'; year: string; info?: ContestInfo } | { kind: 'all'; held?: number };

/** what the body shows */
type BodyItem =
  | { kind: 'sheet'; sheet: ContestSheet }
  | { kind: 'all' }
  | { kind: 'failed' }
  | { kind: 'loading' };

/** what the footer offers, for the year on screen */
type FootItem =
  | { kind: 'rank'; year: string; rankingYear: string }
  | { kind: 'confirm'; year: string; rankingYear: string }
  | { kind: 'current'; year: string }
  | { kind: 'all' };

const footButton = classNames(
  'inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold',
  'transition-colors duration-150 motion-reduce:transition-none',
  'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-(--er-focus-ring)',
);

/**
 * A fact sheet for one contest year: host, venue, dates and presenters, the
 * results, and who took part. Opens on the ranking's year; the arrows browse
 * other years without changing the ranking, and "All years" lists them all.
 *
 * Every change of year or view is one movement (see SlideSwap): the title and
 * the sheet travel together the way the arrows point, the outgoing year easing
 * off as the next one settles in. The arrows themselves stay put.
 */
const ContestInfoModal: React.FC<ContestInfoModalProps> = ({
  isOpen,
  onClose,
  covered = false,
}) => {
  const contest = useAppSelector((state: AppState) => state.root.contest);
  const appYear = useAppSelector((state: AppState) => state.root.year);
  const { openSongModalWithData } = useModalController();
  const dispatch = useAppDispatch();

  const years = contests[contest].years; // newest first
  const [year, setYear] = useState(appYear);
  const [direction, setDirection] = useState<SwapDirection>('none');
  const [mode, setMode] = useState<Mode>('year');
  const bodyRef = useRef<HTMLDivElement>(null);

  // every open starts on the ranking's year
  useEffect(() => {
    if (isOpen) {
      setYear(years.includes(appYear) ? appYear : contests[contest].defaultYear);
      setDirection('none');
      setMode('year');
    }
  }, [isOpen, appYear, contest, years]);

  const index = years.indexOf(year);
  const older = index >= 0 ? years[index + 1] : undefined;
  const newer = index > 0 ? years[index - 1] : undefined;

  // older years are to the left, as the arrows have them
  const step = useCallback((to: string | undefined, dir: SwapDirection) => {
    if (!to) return;
    setDirection(dir);
    setYear(to);
  }, []);

  // "All years" sits to the right of "This year"
  const changeMode = useCallback((to: Mode) => {
    setDirection(to === 'all' ? 'forward' : 'backward');
    setMode(to);
  }, []);

  // a year picked from the timeline opens its sheet
  const pickYear = useCallback((to: string) => {
    setDirection('backward');
    setYear(to);
    setMode('year');
  }, []);

  const allInfo = useAllContestInfo(isOpen);
  const contestInfo = allInfo[contest];
  const info = contestInfo?.get(year);
  const { sheet, failed } = useContestSheet(contest, year, isOpen, [older, newer]);

  // the details open over the sheet, which steps aside and keeps its year,
  // view and scroll, so their back button returns to exactly this
  const sheetLabel = `${contests[contest].label} ${year}`;
  const openSong = useCallback(
    (item: CountryContestant) =>
      openSongModalWithData(item, { modal: 'contestInfo', label: sheetLabel }),
    [openSongModalWithData, sheetLabel],
  );

  // ranking the year on screen works like picking it in the year picker: the
  // ranking moves to that year, and the sheet gets out of the way
  const rankYear = useCallback(
    (to: string) => {
      onClose();
      dispatch(setRankingYear(to));
    },
    [onClose, dispatch],
  );

  // an unsaved ranking asks first, right there in the footer: a dialog over
  // the sheet would be one modal too many for a yes or no
  const hasUnsavedRanking = useHasUnsavedRanking();
  const [confirmingYear, setConfirmingYear] = useState<string | null>(null);
  const askToRank = (to: string) => {
    if (hasUnsavedRanking) setConfirmingYear(to);
    else rankYear(to);
  };
  // the question is about the year it was asked on; moving on drops it
  const confirming = isOpen && mode === 'year' && confirmingYear === year;
  useEffect(() => {
    if (!isOpen) setConfirmingYear(null);
  }, [isOpen]);

  const foot: FootItem =
    mode === 'all'
      ? { kind: 'all' }
      : year === appYear
        ? { kind: 'current', year }
        : confirming
          ? { kind: 'confirm', year, rankingYear: appYear }
          : { kind: 'rank', year, rankingYear: appYear };
  const footKey = foot.kind === 'all' ? 'all' : `${foot.kind}-${foot.year}`;

  const renderFoot = (item: FootItem) => (
    <div className="flex h-9 items-center justify-between gap-3">
      {item.kind === 'all' ? (
        <span className="text-xs text-(--er-text-muted)">Pick a year to see its contest</span>
      ) : item.kind === 'current' ? (
        <>
          <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-(--er-text-muted)">
            <FontAwesomeIcon icon={faCheck} className="text-2xs" />
            <span className="truncate">You’re ranking {item.year}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className={classNames(
              footButton,
              'bg-white/8 text-(--er-text-secondary) hover:bg-white/14 hover:text-(--er-text-primary)',
            )}
          >
            Back to ranking
          </button>
        </>
      ) : item.kind === 'confirm' ? (
        <>
          <span className="min-w-0 text-xs leading-tight text-(--er-text-secondary)">
            Your {item.rankingYear} ranking isn’t saved.
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmingYear(null)}
              className={classNames(
                footButton,
                'px-3 text-(--er-text-tertiary) hover:bg-white/10 hover:text-(--er-text-primary)',
              )}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => rankYear(item.year)}
              data-umami-event="Rank year from contest sheet (confirmed)"
              className={classNames(
                footButton,
                'bg-(--er-button-primary) text-(--er-on-button-primary) hover:bg-(--er-button-primary-hover)',
              )}
            >
              Switch to {item.year}
            </button>
          </span>
        </>
      ) : (
        <>
          <span className="min-w-0 truncate text-xs text-(--er-text-muted)">
            Your ranking is for {item.rankingYear}
          </span>
          <button
            type="button"
            onClick={() => askToRank(item.year)}
            data-umami-event="Rank year from contest sheet"
            className={classNames(
              footButton,
              'bg-(--er-button-primary) text-(--er-on-button-primary) hover:bg-(--er-button-primary-hover)',
            )}
          >
            Rank {item.year}
            <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
          </button>
        </>
      )}
    </div>
  );

  const held = contestInfo
    ? [...contestInfo.values()].filter((i) => i.status === 'held').length
    : undefined;
  const firstYear = years[years.length - 1];

  const head: HeadItem = mode === 'all' ? { kind: 'all', held } : { kind: 'year', year, info };
  const headKey = head.kind === 'all' ? 'all' : `year-${year}`;

  // the sheet on screen stays until the next year's is ready, then they swap
  const body: BodyItem =
    mode === 'all'
      ? { kind: 'all' }
      : sheet?.year === year
        ? { kind: 'sheet', sheet }
        : failed
          ? { kind: 'failed' }
          : sheet
            ? { kind: 'sheet', sheet }
            : { kind: 'loading' };
  const bodyKey =
    body.kind === 'sheet' ? `sheet-${body.sheet.contest}-${body.sheet.year}` : body.kind;

  const renderHead = (item: HeadItem) =>
    item.kind === 'all' ? (
      <>
        <h2 className="m-0 truncate text-lg font-bold leading-tight text-(--er-text-primary)">
          Every {contests[contest].label}
        </h2>
        <div className="mt-0.5 h-4 text-xs text-(--er-text-tertiary)">
          {item.held ? `${item.held} contests since ${firstYear}` : null}
        </div>
      </>
    ) : (
      <>
        <h2 className="m-0 truncate text-lg font-bold leading-tight text-(--er-text-primary)">
          {contests[contest].label} {item.year}
        </h2>
        {/* one line, so every year's header is the same height */}
        <div className="mt-0.5 flex h-4 items-center justify-center gap-1.5 text-xs text-(--er-text-tertiary)">
          {item.info?.hostCity && (
            <>
              {item.info.hostCountryKey && (
                <LazyLoadedFlag
                  code={item.info.hostCountryKey}
                  className={`${flagClass} h-2.5 w-4`}
                />
              )}
              <span className="truncate" title={hostLine(item.info)}>
                {hostLine(item.info)}
              </span>
            </>
          )}
        </div>
      </>
    );

  const renderBody = (item: BodyItem) => {
    switch (item.kind) {
      case 'all':
        return (
          <div className="-mx-2">
            <ContestTimeline
              contest={contest}
              info={contestInfo}
              currentYear={year}
              onPick={pickYear}
            />
          </div>
        );
      case 'sheet':
        return <SheetBody sheet={item.sheet} onOpen={openSong} />;
      case 'failed':
        return (
          <p className="m-0 text-sm text-(--er-text-muted)">
            Couldn’t load this contest. Check your connection and try again.
          </p>
        );
      default:
        return <p className="fade-in-animation m-0 text-sm text-(--er-text-muted)">Loading…</p>;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      covered={covered}
      // a fixed height, so stepping between years or modes swaps the content
      // without the panel jumping to a new size
      className="z-50 gradient-background-modal h-[min(85vh,46rem)] px-4! pt-3! pb-0! sm:px-5!"
      closeBtnClassName="top-2! right-2!"
    >
      <div className="flex justify-center">
        <SegmentedControl
          ariaLabel="Show"
          value={mode}
          onChange={changeMode}
          options={MODE_OPTIONS}
          className="flex gap-0.5 rounded-full bg-black/25 p-0.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
          thumbClassName="rounded-full bg-(--er-button-primary) shadow-xs shadow-black/30"
          optionClassName={(selected) =>
            classNames(
              'h-7 whitespace-nowrap rounded-full px-3 text-xs font-semibold',
              selected
                ? 'text-(--er-on-button-primary)'
                : 'text-(--er-text-tertiary) hover:text-(--er-text-secondary)',
            )
          }
        />
      </div>

      {/* the arrows stay where they are (fading out for the timeline, which has
          no years to step through); only the title between them moves */}
      <div className="mt-2 flex h-11 items-center justify-center gap-2 px-1">
        <YearStep
          direction="older"
          year={older}
          concealed={mode === 'all'}
          onStep={() => step(older, 'backward')}
        />
        <SlideSwap
          item={head}
          itemKey={headKey}
          direction={direction}
          render={renderHead}
          className="min-w-0 flex-1 text-center"
          // a title travels less than the page under it
          style={{ '--er-swap-distance': '14px' } as React.CSSProperties}
        />
        <YearStep
          direction="newer"
          year={newer}
          concealed={mode === 'all'}
          onStep={() => step(newer, 'forward')}
        />
      </div>
      <div className={classNames(hairline, 'mt-3')} />

      <div
        ref={bodyRef}
        className={classNames(
          'custom-scrollbar -mx-4 min-h-0 flex-1 overflow-y-auto px-3 pt-4 pb-5 sm:-mx-5 sm:px-4',
          // room for the scrollbar is kept on both sides whether a year needs
          // one or not, so a long year and a short one line up exactly
          '[scrollbar-gutter:stable_both-edges]',
        )}
      >
        <SlideSwap
          item={body}
          itemKey={bodyKey}
          direction={direction}
          render={renderBody}
          scrollRef={bodyRef}
          // a little room inside the clip for focus rings at the edges
          className="px-1"
        />
      </div>

      {/* always there and always the same height, so the sheet above never
          changes size; what it offers crossfades with the year */}
      <div className="-mx-4 border-t border-white/8 px-4 py-3 sm:-mx-5 sm:px-5">
        <SlideSwap
          item={foot}
          itemKey={footKey}
          direction="none"
          render={renderFoot}
          className="-m-1 p-1"
        />
      </div>
    </Modal>
  );
};

export default ContestInfoModal;
