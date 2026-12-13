import classNames from 'classnames';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type SegmentedOption<T extends string> = {
  value: T;
  label: React.ReactNode;
  /** extra attributes for this option's button (data-*, title, a tour class) */
  buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    [dataAttribute: `data-${string}`]: string;
  };
};

type SegmentedControlProps<T extends string> = {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  /** names the group for assistive tech */
  ariaLabel: string;
  /** the track: layout, padding, background */
  className?: string;
  /** the sliding highlight behind the selected option: fill, radius, shadow */
  thumbClassName: string;
  /** each option's button; the label color usually depends on `selected` */
  optionClassName: (selected: boolean) => string;
};

type Thumb = {
  left: number;
  top: number;
  width: number;
  height: number;
  /** slide to this place, rather than appear at it */
  animate: boolean;
};

/**
 * A row of options with one highlight that slides from the old choice to the
 * new one, the same motion as TabBar's underline and on the same timing
 * (.tab-indicator-animation in transitions.css, which reduced motion turns off).
 *
 * The highlight is a single absolutely positioned element measured from the
 * selected button, given its width outright and translated into place. As in
 * TabBar, only a change of selection animates: when the buttons move under it
 * (a web font arriving, the window resizing) it goes straight to its new place.
 * Layout offsets are used rather than rects so a scaling parent, like a modal
 * opening, can't skew them.
 */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  thumbClassName,
  optionClassName,
}: SegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<Thumb | null>(null);

  const measure = useCallback((animate: boolean) => {
    const selected = trackRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!selected || !selected.offsetWidth) {
      setThumb(null);
      return;
    }
    setThumb((prev) => {
      const next = {
        left: selected.offsetLeft,
        top: selected.offsetTop,
        width: selected.offsetWidth,
        height: selected.offsetHeight,
        animate,
      };
      if (
        prev &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.height === next.height
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  // before paint, so the highlight never shows in a stale place
  const lastValueRef = useRef<T | null>(null);
  useLayoutEffect(() => {
    const isNewSelection = lastValueRef.current !== null && lastValueRef.current !== value;
    lastValueRef.current = value;
    measure(isNewSelection);
  }, [measure, value, options.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure(false));
    observer.observe(track);
    track.querySelectorAll('button').forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [measure, options.length]);

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      className={classNames('relative', className)}
    >
      {thumb && (
        <span
          aria-hidden="true"
          className={classNames(
            'absolute left-0 top-0 pointer-events-none',
            thumbClassName,
            thumb.animate && 'tab-indicator-animation',
          )}
          style={{
            width: `${thumb.width}px`,
            height: `${thumb.height}px`,
            transform: `translate(${thumb.left}px, ${thumb.top}px)`,
          }}
        />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            {...option.buttonProps}
            className={classNames(
              'relative z-10 transition-colors duration-200',
              optionClassName(selected),
              option.buttonProps?.className,
            )}
            onClick={(event) => {
              option.buttonProps?.onClick?.(event);
              if (!selected) onChange(option.value);
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
