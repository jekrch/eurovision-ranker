// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { expect, it, vi } from 'vitest';

import { loginSuccess } from '../../../redux/rootSlice';
import { makeTestStore, storeWrapper } from '../../../test/storeHarness';
import JoinGroupModal from './JoinGroupModal';

const previewInvite = vi.hoisted(() => vi.fn());
vi.mock('../../../utilities/api/groups', () => ({ previewInvite, acceptInvite: vi.fn() }));

it('keeps the invite while the person signs in over it, then shows it', async () => {
  previewInvite.mockResolvedValue({ group_name: 'Schlager Friends', member_count: 3 });
  const onClose = vi.fn();
  const store = makeTestStore();
  const modal = (covered: boolean) => (
    <JoinGroupModal
      isOpen
      token="invite-1"
      covered={covered}
      onClose={onClose}
      onSignInRequired={vi.fn()}
      onJoined={vi.fn()}
    />
  );
  const { rerender } = render(modal(true), { wrapper: storeWrapper(store) });
  expect(screen.getByText(/You need an account to join/)).toBeTruthy();

  // a tap in the sign-in form lands outside the invite
  fireEvent.mouseDown(document.body);
  expect(onClose).not.toHaveBeenCalled();

  await act(async () => {
    store.dispatch(loginSuccess({ token: 't', user: { id: 'u1', email: 'me@example.com' } }));
  });
  rerender(modal(false));
  expect(previewInvite).toHaveBeenCalledWith('invite-1');
  expect(screen.getByText('Schlager Friends')).toBeTruthy();
});
