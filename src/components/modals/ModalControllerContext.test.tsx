// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import React from 'react';

import { countries } from '../../data/Countries';
import { CountryContestant } from '../../data/CountryContestant';
import { makeTestStore, storeWrapper } from '../../test/storeHarness';
import { ModalControllerProvider, useModalController } from './ModalControllerContext';

vi.mock('../video/VideoPipContext', () => ({
  VideoPipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const song = { id: 'v', country: countries[0]!, contestant: null } as CountryContestant;

const setup = () => {
  const StoreProvider = storeWrapper(makeTestStore());
  return renderHook(() => useModalController(), {
    wrapper: ({ children }) => (
      <StoreProvider>
        <ModalControllerProvider>{children}</ModalControllerProvider>
      </StoreProvider>
    ),
  });
};

describe('song details opened from another modal', () => {
  it('open over it, remembering the way back', () => {
    const { result } = setup();
    act(() => result.current.openModal('map'));
    act(() => result.current.openSongModalWithData(song, { modal: 'map', label: 'Heat map' }));

    expect(result.current.modalState.song.isOpen).toBe(true);
    expect(result.current.modalState.map.isOpen).toBe(true);
    expect(result.current.songOrigin).toEqual({ modal: 'map', label: 'Heat map' });
  });

  it('go back to the modal they came from', () => {
    const { result } = setup();
    act(() => result.current.openModal('contestInfo'));
    act(() =>
      result.current.openSongModalWithData(song, {
        modal: 'contestInfo',
        label: 'Eurovision 2019',
      }),
    );
    act(() => result.current.backFromSong());

    expect(result.current.modalState.song.isOpen).toBe(false);
    expect(result.current.modalState.contestInfo.isOpen).toBe(true);
    expect(result.current.songExit).toBe('back');
  });

  it('close it along with them when dismissed', () => {
    const { result } = setup();
    act(() => result.current.openModal('map'));
    act(() => result.current.openSongModalWithData(song, { modal: 'map', label: 'Heat map' }));
    act(() => result.current.closeSongModal());

    expect(result.current.modalState.song.isOpen).toBe(false);
    expect(result.current.modalState.map.isOpen).toBe(false);
    expect(result.current.songExit).toBe('dismiss');
  });
});

describe('song details opened on their own', () => {
  it('have nowhere to go back to', () => {
    const { result } = setup();
    act(() => result.current.openSongModalWithData(song));

    expect(result.current.songOrigin).toBeNull();
  });
});
