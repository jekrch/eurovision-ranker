// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import MapCountryCard from './MapCountryCard';
import { CountryContestant } from '../../data/CountryContestant';

const france = (results: object = { contestRank: 7 }) =>
  ({
    id: 'f',
    country: { id: 'f', key: 'fr', name: 'France' },
    contestant: { artist: 'Louane', song: 'Maman', ...results },
  }) as unknown as CountryContestant;

describe('the heat map country card', () => {
  it('shows the rank, the entry and how the contest placed it', () => {
    render(<MapCountryCard item={france()} rank={4} pinned={false} onOpenDetails={vi.fn()} />);

    expect(screen.getByText('France')).toBeTruthy();
    expect(screen.getByText('Louane')).toBeTruthy();
    expect(screen.getByText('Maman')).toBeTruthy();
    expect(screen.getByText(/You ranked it 3 places higher/)).toBeTruthy();
  });

  it('says where an entry went out in the semi-final', () => {
    render(
      <MapCountryCard
        item={france({ semiFinalsRank: 12 })}
        rank={4}
        pinned={false}
        onOpenDetails={vi.fn()}
      />,
    );

    expect(screen.getByText('Out in the semi-final, 12th there')).toBeTruthy();
    expect(screen.queryByText(/You ranked it/)).toBeNull();
  });

  it('offers the song details only once pinned', () => {
    const onOpenDetails = vi.fn();
    const item = france();
    const { rerender } = render(
      <MapCountryCard item={item} rank={4} pinned={false} onOpenDetails={onOpenDetails} />,
    );
    expect(screen.queryByRole('button', { name: /Song details/ })).toBeNull();

    rerender(<MapCountryCard item={item} rank={4} pinned onOpenDetails={onOpenDetails} />);
    fireEvent.click(screen.getByRole('button', { name: /Song details/ }));

    expect(onOpenDetails).toHaveBeenCalledWith(item);
  });
});
