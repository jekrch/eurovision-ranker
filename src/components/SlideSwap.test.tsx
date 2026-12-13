// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import React from 'react';

import { SlideSwap, SwapDirection } from './SlideSwap';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const show = (year: string, direction: SwapDirection = 'forward') => (
  <SlideSwap item={year} itemKey={year} direction={direction} render={(y) => <p>sheet {y}</p>} />
);

const outgoing = (container: HTMLElement) => container.querySelector('[inert]');

describe('SlideSwap', () => {
  it('shows its content without any animation at first', () => {
    const { container, getByText } = render(show('2019'));

    expect(getByText('sheet 2019').parentElement!.className).toBe('');
    expect(outgoing(container)).toBeNull();
  });

  it('keeps the old content on screen, leaving, while the new arrives', () => {
    const { container, rerender, getByText } = render(show('2019'));
    rerender(show('2018', 'backward'));

    expect(outgoing(container)?.textContent).toBe('sheet 2019');
    expect(outgoing(container)?.className).toContain('swap-leave-backward');
    expect(getByText('sheet 2018').parentElement!.className).toBe('swap-enter-backward');
  });

  it('lets the old content go once it has left, without cutting the arrival short', () => {
    const { container, rerender, getByText } = render(show('2019'));
    rerender(show('2020'));
    act(() => void vi.advanceTimersByTime(300));

    expect(outgoing(container)).toBeNull();
    expect(getByText('sheet 2020').parentElement!.className).toBe('swap-enter-forward');
  });

  it('updates the content in place when the key stays the same', () => {
    const { container, rerender, getByText } = render(
      <SlideSwap item="a" itemKey="k" direction="none" render={(t) => <p>{t}</p>} />,
    );
    rerender(<SlideSwap item="b" itemKey="k" direction="none" render={(t) => <p>{t}</p>} />);

    expect(getByText('b')).toBeTruthy();
    expect(outgoing(container)).toBeNull();
  });
});
