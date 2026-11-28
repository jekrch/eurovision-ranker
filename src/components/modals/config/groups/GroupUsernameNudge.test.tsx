// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import GroupUsernameNudge from './GroupUsernameNudge';
import { patchUser } from '../../../../redux/rootSlice';
import { makeTestStore, storeWrapper } from '../../../../test/storeHarness';

const renderNudge = (user: { id: string; email: string; username?: string } | null) => {
  const store = makeTestStore({ auth: { user } });
  const { container } = render(<GroupUsernameNudge />, { wrapper: storeWrapper(store) });
  return { store, container };
};

describe('GroupUsernameNudge', () => {
  it('asks a signed-in user without a username to set one', () => {
    renderNudge({ id: 'u1', email: 'a@b.c' });
    expect(screen.getByText(/never shown to them/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /set username/i })).toBeTruthy();
  });

  it('stays out of the way once a username is set', () => {
    const { container } = renderNudge({ id: 'u1', email: 'a@b.c', username: 'sigrit' });
    expect(container.innerHTML).toBe('');
  });

  it('renders nothing when signed out', () => {
    const { container } = renderNudge(null);
    expect(container.innerHTML).toBe('');
  });

  it('disappears as soon as a username is saved', () => {
    const { store, container } = renderNudge({ id: 'u1', email: 'a@b.c' });
    act(() => {
      store.dispatch(patchUser({ username: 'sigrit' }));
    });
    expect(container.innerHTML).toBe('');
  });
});
