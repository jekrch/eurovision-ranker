import classNames from 'classnames';
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Tooltip as ReactTooltip, type TooltipRefProps } from 'react-tooltip';

import {
  differenceColor,
  differenceScale,
  hasResults,
  MapMode,
  rankDifference,
  resultRank,
} from './mapCompare';
import MapCountryCard from './MapCountryCard';
import Modal from './Modal';
import { useModalController } from './ModalControllerContext';
import { hairline } from './modalStyles';
import { CountryContestant } from '../../data/CountryContestant';
import { useAppSelector } from '../../hooks/stateHooks';
import { selectActiveRankedItems } from '../../redux/rankingSelectors';
import { SegmentedControl } from '../SegmentedControl';

const LazyMapContent = React.lazy(() => import('./MapContent'));

interface MapModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** song details are open over the map */
  covered?: boolean;
}

const MODE_OPTIONS: { value: MapMode; label: string }[] = [
  { value: 'ranking', label: 'My ranking' },
  { value: 'results', label: 'vs. result' },
];

/** a legend's colour bar */
const LegendBar: React.FC<{ background: string }> = ({ background }) => (
  <span className="h-2 w-28 shrink-0 rounded-full" style={{ background }} />
);

/**
 * Modal displaying a heat map of the users ranking.
 * Opened from the ranked items header menu
 */
const MapModal: React.FC<MapModalProps> = ({ isOpen, onClose, covered = false }) => {
  const rankedItems = useAppSelector(selectActiveRankedItems);
  const { openSongModalWithData } = useModalController();
  // a country under the mouse, and one tapped or clicked: its card stays open
  // until another tap, a tap on the sea, a pan or closing the map
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [chosenMode, setChosenMode] = useState<MapMode>('ranking');

  const rankingKey = rankedItems.map((i) => i.country.key.toUpperCase()).join(',');
  const countryCodes = useMemo(() => (rankingKey ? rankingKey.split(',') : []), [rankingKey]);

  // the comparison needs a contest that has happened; a ranking for one that
  // hasn't shows the plain heat map whatever was chosen before
  const canCompare = useMemo(() => hasResults(rankedItems), [rankedItems]);
  const mode: MapMode = canCompare ? chosenMode : 'ranking';

  // each ranked country's gap to its placing, and the gap that takes the full
  // colour
  const differences = useMemo(
    () => rankedItems.map((item, index) => rankDifference(index + 1, resultRank(item))),
    [rankedItems],
  );
  const scale = useMemo(() => differenceScale(differences), [differences]);

  // stable across hovers and taps, so the map's memoised layers don't redraw
  const isHighlighted = useCallback(
    (countryCode: string) => countryCodes.includes(countryCode),
    [countryCodes],
  );

  const getColorByIndex = useCallback(
    (countryCode: string) => {
      const index = countryCodes.indexOf(countryCode);
      const totalCountries = countryCodes.length;
      if (index === -1 || totalCountries === 0) {
        return 'var(--er-surface-tertiary)';
      }
      if (mode === 'results') {
        return differenceColor(differences[index], scale);
      }
      // Ramp top-ranked countries toward the bright theme accent and
      // lower-ranked ones toward the deep interactive blue, so the heat
      // gradient tracks whichever theme is active.
      const intensity = 1 - index / totalCountries;
      const pct = Math.round(intensity * 100);
      return `color-mix(in srgb, var(--er-accent-blue) ${pct}%, var(--er-interactive-dark))`;
    },
    [countryCodes, mode, differences, scale],
  );

  const handleSelect = useCallback(
    (code: string | null) => setSelectedCode((current) => (code === current ? null : code)),
    [],
  );
  const handleMove = useCallback(() => setSelectedCode(null), []);

  useEffect(() => {
    if (!isOpen) {
      setSelectedCode(null);
      setHoveredCode(null);
    }
  }, [isOpen]);

  // the song details open over the map, which steps aside for them and keeps
  // its pinned card, so the details' back button finds it as it was
  const openDetails = useCallback(
    (item: CountryContestant) => openSongModalWithData(item, { modal: 'map', label: 'Heat map' }),
    [openSongModalWithData],
  );

  // the card shows what the mouse is over, or else what was tapped; only a
  // ranked country has one, anchored to its rank badge
  const activeCode = hoveredCode ?? selectedCode;
  const activeIndex = activeCode ? countryCodes.indexOf(activeCode) : -1;
  const activeItem = activeIndex >= 0 ? rankedItems[activeIndex] : undefined;
  const pinned = !!activeCode && activeCode === selectedCode;

  // the card is opened and closed from here, not by hovering its anchor, so a
  // tap on a touch screen keeps it open. (Driving react-tooltip's isOpen prop
  // instead drops every other open when the anchor changes with it.)
  const tooltipRef = useRef<TooltipRefProps>(null);
  useEffect(() => {
    const tooltip = tooltipRef.current;
    if (!tooltip) return;
    if (activeCode && activeItem) {
      tooltip.open({
        anchorSelect: `[data-map-anchor="${activeCode}"]`,
        content: (
          <MapCountryCard
            item={activeItem}
            rank={activeIndex + 1}
            pinned={pinned}
            onOpenDetails={openDetails}
          />
        ),
      });
    } else {
      tooltip.close();
    }
  }, [activeCode, activeItem, activeIndex, pinned, openDetails]);

  return (
    <Modal
      className="fixed inset-0 z-10 overflow-y-auto pb-2 pt-5 px-2 min-w-[80vw] max-h-[80vh]"
      closeBtnClassName="top-1! right-2!"
      isOpen={isOpen}
      onClose={onClose}
      covered={covered}
    >
      <div className="-mt-3 mb-3">
        <div className="w-full text-sm font-semibold text-center text-(--er-text-primary)">
          Ranking heat map
        </div>
        <div className={`${hairline} mt-3`}></div>
      </div>
      <div className="map-palette">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {canCompare && (
            <SegmentedControl
              ariaLabel="Colour the map by"
              value={mode}
              onChange={setChosenMode}
              options={MODE_OPTIONS}
              className="flex gap-0.5 p-0.5 rounded-full bg-black/25 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
              thumbClassName="rounded-full bg-(--er-button-primary) shadow-xs shadow-black/30"
              optionClassName={(selected) =>
                classNames(
                  'px-3 h-7 rounded-full text-xs font-semibold whitespace-nowrap',
                  selected
                    ? 'text-(--er-on-button-primary)'
                    : 'text-(--er-text-tertiary) hover:text-(--er-text-secondary)',
                )
              }
            />
          )}
          {/* each legend fades in as its mode arrives, on one line in both so
              the map below doesn't shift; the ramp's ends carry what they
              stand for */}
          <div
            key={mode}
            className="fade-in-animation flex items-center justify-center gap-2 text-2xs uppercase tracking-wider text-(--er-text-muted)"
          >
            {mode === 'results' ? (
              <>
                <span className="text-(--er-text-subtle)">You ranked it</span>
                <span>Lower</span>
                <LegendBar background="linear-gradient(to right, var(--map-less), var(--map-agree), var(--map-more))" />
                <span>Higher</span>
              </>
            ) : (
              <>
                <span>
                  Lower
                  {countryCodes.length > 1 && (
                    <span className="ml-1 tabular-nums">#{countryCodes.length}</span>
                  )}
                </span>
                <LegendBar background="linear-gradient(to right, var(--er-interactive-dark), var(--er-accent-blue))" />
                <span>
                  {countryCodes.length > 1 && <span className="mr-1 tabular-nums">#1</span>}
                  Higher
                </span>
              </>
            )}
          </div>
        </div>
        <Suspense fallback={<div>Loading map...</div>}>
          <LazyMapContent
            countryCodes={countryCodes}
            isHighlighted={isHighlighted}
            getColorByIndex={getColorByIndex}
            selectedCode={selectedCode}
            onHover={setHoveredCode}
            onSelect={handleSelect}
            onMove={handleMove}
          />
        </Suspense>
        <ReactTooltip
          id="country-tooltip"
          ref={tooltipRef}
          imperativeModeOnly
          // a pinned card holds a button
          clickable
          // above the badge, clear of a fingertip
          place="top"
          className="er-tooltip er-tooltip--compact"
          border="1px solid var(--er-border-tertiary)"
          opacity={1}
        />
      </div>
    </Modal>
  );
};

export default MapModal;
