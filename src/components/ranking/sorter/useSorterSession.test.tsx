// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { CountryContestant } from '../../../data/CountryContestant';
import { selectActiveRankedItems } from '../../../redux/rankingSelectors';
import { makeTestStore, storeWrapper } from '../../../test/storeHarness';
import { getSortedItems } from '../../../utilities/SorterUtils';
import { MAX_CACHED_STATES } from './sorterStateCodec';
import { useSorterSession } from './useSorterSession';

const contestant = (i: number): CountryContestant =>
  ({
    uid: `c${i}`,
    id: `c${i}`,
    country: { key: `k${i}`, name: `Country ${i}`, id: `c${i}`, icon: '' },
    contestant: { id: `c${i}`, artist: `Artist ${i}`, song: `Song ${i}`, year: '2024' },
  }) as CountryContestant;

const items = (count: number) => Array.from({ length: count }, (_, i) => contestant(i));

// enough items that the sort needs more choices than the cache holds
const MANY = items(24);
const FEW = items(4);
const ONE = items(1);

function renderSession(initialItems: CountryContestant[]) {
  const store = makeTestStore();
  const onClose = vi.fn();
  // every value the hook hands back, render-phase re-renders included
  const seenComputing: boolean[] = [];

  const hook = renderHook(
    () => {
      const session = useSorterSession(true, onClose, initialItems);
      seenComputing.push(session.isComputing);
      return session;
    },
    { wrapper: storeWrapper(store) },
  );

  return { ...hook, store, onClose, seenComputing };
}

type Session = ReturnType<typeof renderSession>['result'];

async function loaded(result: Session) {
  await waitFor(() => expect(result.current.isSessionLoaded).toBe(true));
}

describe('useSorterSession', () => {
  it('rebuilds a state that fell out of the cache without flipping isComputing', async () => {
    const { result, seenComputing } = renderSession(MANY);
    await loaded(result);
    expect(result.current.isComputing).toBe(false);

    // make more choices than the cache keeps, so the earliest steps get pruned
    const choices = MAX_CACHED_STATES + 5;
    for (let i = 0; i < choices; i++) {
      expect(result.current.currentSortState?.isComplete).toBe(false);
      act(() => result.current.handleChoice('left'));
    }
    expect(result.current.currentSortState?.totalComparisons).toBe(choices);

    // walk back to the first step; the early ones have to be replayed from step 0
    seenComputing.length = 0;
    for (let i = choices; i > 1; i--) {
      act(() => result.current.handleBack());
      expect(result.current.currentSortState?.totalComparisons).toBe(i - 1);
      expect(result.current.canInteract).toBe(true);
    }

    // replaying is synchronous, so the session never reports itself busy
    expect(seenComputing).not.toContain(true);

    // and the replayed history still leads forward to the same place
    for (let i = 1; i < choices; i++) {
      act(() => result.current.handleForward());
    }
    expect(result.current.currentSortState?.totalComparisons).toBe(choices);
    expect(result.current.canGoForward).toBe(false);
  });

  it('replays a repeated answer and branches on a different one', async () => {
    const { result } = renderSession(MANY);
    await loaded(result);
    expect(result.current.canGoBack).toBe(false);

    act(() => result.current.handleChoice('left'));
    act(() => result.current.handleChoice('right'));
    act(() => result.current.handleChoice('left'));
    expect(result.current.choiceLog.map((entry) => entry.choice)).toEqual([
      'left',
      'right',
      'left',
    ]);

    act(() => result.current.handleBack());
    act(() => result.current.handleBack());
    expect(result.current.currentSortState?.totalComparisons).toBe(1);
    expect(result.current.previousChoiceForThisStep).toBe('right');
    expect(result.current.canGoForward).toBe(true);

    // the same answer as before just steps forward through history
    act(() => result.current.handleChoice('right'));
    expect(result.current.lastNavigationAction).toBe('forward');
    expect(result.current.currentSortState?.totalComparisons).toBe(2);
    expect(result.current.choiceLog).toHaveLength(3);

    // a different one throws the later history away
    act(() => result.current.handleChoice('right'));
    expect(result.current.lastNavigationAction).toBe('choice');
    expect(result.current.currentSortState?.totalComparisons).toBe(3);
    expect(result.current.choiceLog.map((entry) => entry.choice)).toEqual([
      'left',
      'right',
      'right',
    ]);
    expect(result.current.canGoForward).toBe(false);
  });

  it('applies the finished ranking to the store and closes', async () => {
    const { result, store, onClose } = renderSession(FEW);
    await loaded(result);
    expect(result.current.progress).toBe(0);

    // applying before the sort is done does nothing
    act(() => result.current.handleApplyRanking());
    expect(onClose).not.toHaveBeenCalled();

    let lastProgress = result.current.progress;
    while (!result.current.currentSortState?.isComplete) {
      act(() => result.current.handleChoice('left'));
      expect(result.current.progress).toBeGreaterThan(lastProgress);
      lastProgress = result.current.progress;
    }
    expect(result.current.progress).toBe(100);
    expect(result.current.currentComparison).toBeFalsy();

    const finalOrder = getSortedItems(result.current.currentSortState!).map((item) => item.uid);
    act(() => result.current.handleApplyRanking());

    expect(onClose).toHaveBeenCalledTimes(1);
    const ranked = selectActiveRankedItems(store.getState()).map((item) => item.uid);
    expect(ranked).toEqual(finalOrder);
    expect([...ranked].sort()).toEqual(FEW.map((item) => item.uid).sort());
  });

  it('keeps the session while closed and starts over when reopened or given new items', async () => {
    const store = makeTestStore();
    const { result, rerender } = renderHook(
      ({ isOpen, initialItems }) => useSorterSession(isOpen, vi.fn(), initialItems),
      { wrapper: storeWrapper(store), initialProps: { isOpen: true, initialItems: MANY } },
    );
    await loaded(result);

    act(() => result.current.handleChoice('left'));
    act(() => result.current.handleChoice('left'));
    expect(result.current.currentSortState?.totalComparisons).toBe(2);

    // closing leaves the session as it was, but nothing can be chosen
    rerender({ isOpen: false, initialItems: MANY });
    expect(result.current.currentSortState?.totalComparisons).toBe(2);
    expect(result.current.canInteract).toBe(false);
    act(() => result.current.handleChoice('left'));
    expect(result.current.choiceLog).toHaveLength(2);

    // reopening starts a fresh sort
    rerender({ isOpen: true, initialItems: MANY });
    await waitFor(() => expect(result.current.lastNavigationAction).toBe('init'));
    expect(result.current.currentSortState?.totalComparisons).toBe(0);
    expect(result.current.choiceLog).toHaveLength(0);

    // and so do different items while open
    act(() => result.current.handleChoice('left'));
    rerender({ isOpen: true, initialItems: FEW });
    await waitFor(() => expect(result.current.choiceLog).toHaveLength(0));
    expect(result.current.currentSortState?.totalComparisons).toBe(0);
    expect(result.current.currentSortState?.allItems).toHaveLength(FEW.length);
  });

  it('does not start a session with fewer than two items', async () => {
    const { result } = renderSession(ONE);

    await waitFor(() => expect(result.current.isComputing).toBe(false));
    expect(result.current.isSessionLoaded).toBe(false);
    expect(result.current.currentSortState).toBeNull();
    expect(result.current.canInteract).toBe(false);

    act(() => result.current.handleChoice('left'));
    act(() => result.current.handleBack());
    expect(result.current.choiceLog).toHaveLength(0);
  });
});
