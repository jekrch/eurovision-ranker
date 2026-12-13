// @vitest-environment jsdom
import { render } from '@testing-library/react';
import React from 'react';

import MapContent from './MapContent';

function renderMap(countryCodes: string[] = ['SE', 'FI']) {
  return render(
    <MapContent
      countryCodes={countryCodes}
      isHighlighted={(code) => countryCodes.includes(code)}
      getColorByIndex={() => '#123456'}
      onHover={vi.fn()}
      onLeave={vi.fn()}
    />,
  );
}

describe('the heat map', () => {
  it('draws the zoomable map of countries', () => {
    const { container } = renderMap();

    expect(container.querySelectorAll('.map-geography').length).toBeGreaterThan(0);
  });

  it('opens centred on the ranking, not panned away from it', () => {
    const { container } = renderMap();

    // the projection is fitted around the ranking; any starting pan moves it
    // off screen (a hair of floating point is fine)
    const transform = container.querySelector('.rsm-zoomable-group')?.getAttribute('transform');
    const [x, y, scale] = (transform?.match(/-?\d[\d.]*(?:e-?\d+)?/g) ?? []).map(Number);

    expect(Math.abs(x)).toBeLessThan(1e-6);
    expect(Math.abs(y)).toBeLessThan(1e-6);
    expect(scale).toBe(1);
  });

  it('fills a ranked country with its rank colour', () => {
    const { container } = renderMap(['SE']);

    const ranked = container.querySelectorAll<SVGPathElement>('.map-geography--ranked');

    expect(ranked.length).toBeGreaterThan(0);
    ranked.forEach((path) =>
      expect(path.style.getPropertyValue('--map-geography-fill')).toBe('#123456'),
    );
  });

  it('puts a rank badge on every ranked country, in rank order', () => {
    const { container } = renderMap(['SE', 'FI', 'FR']);

    const labels = [...container.querySelectorAll('.map-badge__label')].map((l) => l.textContent);

    // drawn lowest rank first, so the higher rank sits on top where they overlap
    expect(labels).toEqual(['3', '2', '1']);
  });

  it('marks a ranked microstate the outlines leave out', () => {
    const { container } = renderMap(['MT', 'SE']);

    const microstates = container.querySelectorAll('.map-badge__disc--microstate');

    expect(microstates).toHaveLength(1);
    expect(container.querySelectorAll('.map-badge')).toHaveLength(2);
  });

  it('badges Australia in its inset, not on the main map', () => {
    const { container } = renderMap(['AU', 'SE']);

    expect(container.querySelectorAll('.map-badge-inset .map-badge')).toHaveLength(1);
    expect(container.querySelectorAll('.map-badge')).toHaveLength(2);
  });

  it('still draws a map with nothing ranked', () => {
    const { container } = renderMap([]);

    expect(container.querySelectorAll('.map-geography').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.map-badge')).toHaveLength(0);
  });
});
