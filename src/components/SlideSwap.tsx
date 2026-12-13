import classNames from 'classnames';
import React, {
  CSSProperties,
  RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

export type SwapDirection = 'forward' | 'backward' | 'none';

/** how long the outgoing layer is kept: its leave animation plus a frame */
const LEAVE_MS = 260;

type SlideSwapProps<T> = {
  /** what to show; a new key swaps it in, a new item with the same key just updates it */
  item: T;
  itemKey: string;
  render: (item: T) => React.ReactNode;
  /**
   * Which way the content travels on a swap: 'forward' moves it to the left
   * (the next thing comes in from the right), 'backward' to the right, 'none'
   * crossfades in place.
   */
  direction: SwapDirection;
  /**
   * The scroll container the content sits in, if any. The outgoing content is
   * held where it was scrolled to while it leaves, and the incoming content
   * starts at the top.
   */
  scrollRef?: RefObject<HTMLElement | null>;
  className?: string;
  style?: CSSProperties;
};

type Outgoing<T> = { key: string; item: T; direction: SwapDirection; offset: number };

/**
 * Swaps one piece of content for another with both on screen at once: the old
 * one eases out the way the content is travelling while the new one eases in
 * from the other side, so the change reads as one continuous movement rather
 * than a cut. See the CONTENT SWAP section of transitions.css for the motion.
 */
export function SlideSwap<T>({
  item,
  itemKey,
  render,
  direction,
  scrollRef,
  className,
  style,
}: SlideSwapProps<T>) {
  // the content on screen, and how it arrived. The arrival belongs to the
  // content, not to the outgoing layer: that layer is removed as soon as it has
  // faded, while the arrival may still be settling, and cutting it short there
  // would snap the content into place.
  const [shown, setShown] = useState<{ key: string; item: T; enter?: SwapDirection }>({
    key: itemKey,
    item,
  });
  const [outgoing, setOutgoing] = useState<Outgoing<T> | null>(null);

  // a new key: the content on screen becomes the outgoing layer
  if (itemKey !== shown.key) {
    setOutgoing({ key: shown.key, item: shown.item, direction, offset: 0 });
    setShown({ key: itemKey, item, enter: direction });
  } else if (item !== shown.item) {
    setShown({ ...shown, item });
  }

  // the scroll position as it was before the latest swap, kept from scroll
  // events. Reading it at swap time is too late: by the time the layout effect
  // runs, the browser may already have clamped it to the new content's height.
  const lastScroll = useRef(0);
  useEffect(() => {
    const el = scrollRef?.current;
    if (!el) return;
    const onScroll = () => (lastScroll.current = el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [scrollRef]);

  // before the swap is painted, settle the scroll for the incoming content (its
  // top, or centred on the element it marks with data-swap-anchor) and pin the
  // outgoing layer so it stays exactly where it was on screen while it leaves
  const incomingRef = useRef<HTMLDivElement>(null);
  const outgoingKey = outgoing?.key;
  useLayoutEffect(() => {
    const el = scrollRef?.current;
    if (!outgoingKey || !el) return;
    const before = lastScroll.current;
    el.scrollTop = 0;
    incomingRef.current?.querySelector('[data-swap-anchor]')?.scrollIntoView({ block: 'center' });
    const after = el.scrollTop;
    lastScroll.current = after;
    const offset = before - after;
    if (offset) setOutgoing((o) => (o && o.key === outgoingKey ? { ...o, offset } : o));
  }, [outgoingKey, itemKey, scrollRef]);

  useEffect(() => {
    if (!outgoingKey) return;
    const id = window.setTimeout(() => setOutgoing(null), LEAVE_MS);
    return () => window.clearTimeout(id);
  }, [outgoingKey, itemKey]);

  return (
    // clipped sideways so content sliding past the edges never adds a
    // horizontal scrollbar; vertical overflow is left alone
    <div className={classNames('relative overflow-x-clip', className)} style={style}>
      {outgoing && (
        <div
          key={`out-${outgoing.key}`}
          aria-hidden="true"
          inert
          className={classNames(
            'pointer-events-none absolute inset-x-0',
            `swap-leave-${outgoing.direction}`,
          )}
          style={{ top: -outgoing.offset }}
        >
          {render(outgoing.item)}
        </div>
      )}
      <div
        key={shown.key}
        ref={incomingRef}
        className={shown.enter ? `swap-enter-${shown.enter}` : undefined}
      >
        {render(item)}
      </div>
    </div>
  );
}

export default SlideSwap;
