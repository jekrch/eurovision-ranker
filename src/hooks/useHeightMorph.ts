import { useEffect, useLayoutEffect, useRef } from 'react';

import { prefersReducedMotion } from './useRankedExit';

// the ease the app's other layout changes use (see useWidthMorph)
const MORPH_MS = 280;
const MORPH_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Lets an element's height travel to its new size when its content is swapped
 * for something taller or shorter, like the forms behind a modal's tabs. The
 * parent has to clip its overflow, since the new content is laid out at full
 * height from the start.
 *
 * @param changeKey names the content; a change of height only animates when
 *   this changes with it
 * @returns a ref for the element whose height moves
 */
export function useHeightMorph<T extends HTMLElement>(changeKey: string) {
  const ref = useRef<T>(null);
  const lastHeight = useRef<number | null>(null);
  const morph = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== 'function') return;

    // from wherever it is now, including partway through an earlier change
    const from = lastHeight.current;
    morph.current?.cancel();
    const to = el.offsetHeight;
    lastHeight.current = to;
    if (from === null || Math.abs(to - from) < 1 || prefersReducedMotion()) return;

    morph.current = el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: MORPH_MS,
      easing: MORPH_EASE,
    });
  }, [changeKey]);

  // a resize observer reports after layout, so the effect above still sees the
  // height from before the change
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      lastHeight.current = el.offsetHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
    // the element comes and goes with the modal, so find it again on a change
  }, [changeKey]);

  useEffect(() => () => morph.current?.cancel(), []);

  return ref;
}
