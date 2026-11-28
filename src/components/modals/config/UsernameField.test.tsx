// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import UsernameField from './UsernameField';
import { makeTestStore, storeWrapper } from '../../../test/storeHarness';
import { ApiError } from '../../../utilities/api/types';

const { updateUsername, toastSuccess } = vi.hoisted(() => ({
  updateUsername: vi.fn(),
  toastSuccess: vi.fn(),
}));
vi.mock('../../../utilities/api/me', () => ({ updateUsername }));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: toastSuccess } }));

const renderField = (username?: string) => {
  const store = makeTestStore({ auth: { user: { id: 'u1', email: 'a@b.c', username } } });
  render(<UsernameField />, { wrapper: storeWrapper(store) });
  return store;
};

const startEditing = (label: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name: label }));
  return screen.getByRole('textbox') as HTMLInputElement;
};

beforeEach(() => {
  updateUsername.mockReset();
  toastSuccess.mockReset();
});

describe('UsernameField', () => {
  it('shows "Not set" until a username is chosen', () => {
    renderField();
    expect(screen.getByText('Not set')).toBeTruthy();
  });

  it('saves a new username to the store', async () => {
    updateUsername.mockResolvedValue({ id: 'u1', email: 'a@b.c', username: 'sigrit' });
    const store = renderField();
    const input = startEditing(/set username/i);
    fireEvent.change(input, { target: { value: '  sigrit ' } });
    fireEvent.click(screen.getByTitle('Save username'));

    await waitFor(() => expect(store.getState().auth.user?.username).toBe('sigrit'));
    expect(updateUsername).toHaveBeenCalledWith('sigrit');
    expect(toastSuccess).toHaveBeenCalled();
    expect(screen.getByText('@sigrit')).toBeTruthy();
  });

  it('saves on Enter and starts from the current name when changing it', async () => {
    updateUsername.mockResolvedValue({ id: 'u1', email: 'a@b.c', username: 'newname' });
    renderField('oldname');
    const input = startEditing(/change/i);
    expect(input.value).toBe('oldname');
    fireEvent.change(input, { target: { value: 'newname' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(updateUsername).toHaveBeenCalledWith('newname'));
  });

  it("shows the server's reason when a name is refused", async () => {
    updateUsername.mockRejectedValue(new ApiError('Conflict', 409, 'unknown', 'Username taken\n'));
    renderField();
    fireEvent.change(startEditing(/set username/i), { target: { value: 'taken' } });
    fireEvent.click(screen.getByTitle('Save username'));
    expect(await screen.findByText('Username taken')).toBeTruthy();
  });

  it('falls back to a generic message for API errors without a body', async () => {
    updateUsername.mockRejectedValue(new ApiError('', 500, 'server', ''));
    renderField();
    fireEvent.change(startEditing(/set username/i), { target: { value: 'x_name' } });
    fireEvent.click(screen.getByTitle('Save username'));
    expect(await screen.findByText('Could not set username.')).toBeTruthy();
  });

  it('shows a generic message when the request fails outright', async () => {
    updateUsername.mockRejectedValue(new Error('offline'));
    renderField();
    fireEvent.change(startEditing(/set username/i), { target: { value: 'x_name' } });
    fireEvent.click(screen.getByTitle('Save username'));
    expect(await screen.findByText('Could not set username.')).toBeTruthy();
  });

  it('cancels with Escape or the cancel button', () => {
    renderField();
    fireEvent.keyDown(startEditing(/set username/i), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    startEditing(/set username/i);
    fireEvent.click(screen.getByTitle('Cancel'));
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
