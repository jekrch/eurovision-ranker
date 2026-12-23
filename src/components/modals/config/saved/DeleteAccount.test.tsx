// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../../../utilities/api/types';
import DeleteAccount from './DeleteAccount';

const { deleteAccount } = vi.hoisted(() => ({ deleteAccount: vi.fn() }));
vi.mock('../../../../utilities/api/me', () => ({ deleteAccount }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const onDeleted = vi.fn();
const submit = () => screen.getByRole('button', { name: 'Delete my account' }) as HTMLButtonElement;

const open = (typed: string) => {
  render(<DeleteAccount email="me@example.com" onDeleted={onDeleted} />);
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
  fireEvent.change(screen.getByLabelText('Type your email to confirm'), {
    target: { value: typed },
  });
};

beforeEach(() => vi.clearAllMocks());

describe('DeleteAccount', () => {
  it('needs the email typed out first', () => {
    open('someone@example.com');
    expect(submit().disabled).toBe(true);
    fireEvent.submit(submit().closest('form')!);
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes the account and signs out', async () => {
    deleteAccount.mockResolvedValue({ message: 'ok' });
    open(' ME@example.com ');
    fireEvent.click(submit());
    await act(async () => {});
    expect(deleteAccount).toHaveBeenCalledWith('ME@example.com');
    expect(onDeleted).toHaveBeenCalled();
  });

  it("shows why the account can't be deleted yet and stays signed in", async () => {
    deleteAccount.mockRejectedValue(
      new ApiError('conflict', 409, 'unknown', 'Make someone else the owner first'),
    );
    open('me@example.com');
    fireEvent.click(submit());
    await act(async () => {});
    expect(screen.getByText('Make someone else the owner first')).toBeTruthy();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
