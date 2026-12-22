// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeTestStore, storeWrapper } from '../../../test/storeHarness';
import AuthModal from './AuthModal';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

const FULL = 'Sign-ups are at capacity right now. Please check back in the future.';

function respondWith(status: number, body: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    text: async () => body,
  } as Response;
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// answers the sign-up status check and the sign-up request
function api({ open, initiate }: { open: boolean; initiate?: Response }) {
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith('/auth/register/status')) return respondWith(200, JSON.stringify({ open }));
    if (url.endsWith('/auth/register/initiate')) return initiate ?? respondWith(200, '{}');
    return respondWith(404, '');
  });
}

function renderRegister(step: 1 | 2 = 1) {
  return render(
    <AuthModal
      isOpen
      onClose={() => {}}
      initialView={{ tab: 'register', step, token: step === 2 ? 'emailed-token' : undefined }}
    />,
    { wrapper: storeWrapper(makeTestStore()) },
  );
}

const capacityNotice = () => screen.queryByText(/we're at capacity/i);

describe('AuthModal sign-up at capacity', () => {
  it('says sign-ups are at capacity as soon as the sign-up form opens', async () => {
    api({ open: false });
    renderRegister();

    await waitFor(() => expect(capacityNotice()).not.toBeNull());
    expect(screen.queryByPlaceholderText('Email address')).toBeNull();
    expect(screen.getByText(/check back in the future/i)).toBeTruthy();
    expect(screen.queryByText(/save your rankings/i)).toBeNull();
  });

  it('shows the sign-up form while sign-ups are open', async () => {
    api({ open: true });
    renderRegister();

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByPlaceholderText('Email address')).toBeTruthy();
    expect(capacityNotice()).toBeNull();
  });

  it('says so when the cap is reached between opening the form and submitting it', async () => {
    api({ open: true, initiate: respondWith(403, FULL) });
    renderRegister();
    fireEvent.change(await screen.findByPlaceholderText('Email address'), {
      target: { value: 'new@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(capacityNotice()).not.toBeNull());
  });

  it('says so when finishing a sign-up after the cap was reached', async () => {
    fetchMock.mockResolvedValue(respondWith(403, FULL));
    renderRegister(2);
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'password123' } });
    fireEvent.change(screen.getByPlaceholderText('Confirm password'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(capacityNotice()).not.toBeNull());
  });
});

// answers each API path with a fixed response; anything else is a 404
function answer(routes: Record<string, Response | Error>) {
  fetchMock.mockImplementation(async (url: string) => {
    const path = Object.keys(routes).find((p) => url.endsWith(p));
    if (!path) return respondWith(404, '');
    const r = routes[path];
    if (r instanceof Error) throw r;
    return r;
  });
}

function renderModal(props: Partial<React.ComponentProps<typeof AuthModal>> = {}) {
  const onClose = vi.fn();
  const store = makeTestStore();
  render(<AuthModal isOpen onClose={onClose} {...props} />, { wrapper: storeWrapper(store) });
  return { onClose, store };
}

const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

const submit = (placeholder: string) =>
  fireEvent.submit(screen.getByPlaceholderText(placeholder).closest('form')!);

describe('AuthModal sign in', () => {
  it('signs in and closes', async () => {
    answer({ '/auth/login': respondWith(200, JSON.stringify({ token: 'not-a-jwt' })) });
    const { onClose, store } = renderModal();
    type('Email address', 'dana@example.com');
    type('Password', 'password123');
    submit('Password');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(store.getState().auth.token).toBe('not-a-jwt');
  });

  it.each([
    [
      'a wrong password',
      respondWith(401, 'invalid email or password'),
      'Invalid email or password.',
    ],
    ['too many attempts', respondWith(429, ''), 'Too many attempts. Try again in a minute.'],
    ['a server error', respondWith(500, 'Internal server error'), 'Internal server error'],
    ['no connection', new TypeError('Failed to fetch'), 'Failed to fetch'],
  ])('explains %s', async (_, reply, message) => {
    answer({ '/auth/login': reply });
    renderModal();
    type('Email address', 'dana@example.com');
    type('Password', 'password123');
    submit('Password');

    expect(await screen.findByText(message)).toBeTruthy();
  });

  it.each([
    ['the tab', 'Register'],
    ['the link under the form', 'Create an account'],
  ])('leads to sign-up from %s', async (_, label) => {
    api({ open: true });
    renderModal();
    fireEvent.click(screen.getByText(label));

    expect(await screen.findByRole('button', { name: 'Create Account' })).toBeTruthy();
    expect(screen.queryByPlaceholderText('Password')).toBeNull();
  });
});

describe('AuthModal password reset', () => {
  it('confirms the reset email was sent', async () => {
    answer({ '/auth/password/reset': respondWith(200, '{}') });
    renderModal();
    fireEvent.click(screen.getByText('Forgot password?'));
    type('Email address', 'dana@example.com');
    submit('Email address');

    expect(await screen.findByText(/we've sent a reset/i)).toBeTruthy();
  });

  it('refuses passwords that do not match', async () => {
    renderModal({ initialView: { tab: 'reset', step: 2, token: 'emailed-token' } });
    type('New password', 'password123');
    type('Confirm new password', 'password124');
    submit('New password');

    expect(await screen.findByText('Passwords do not match.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs in with the new password', async () => {
    answer({ '/auth/password/complete': respondWith(200, JSON.stringify({ token: 'new-token' })) });
    const { onClose } = renderModal({
      initialView: { tab: 'reset', step: 2, token: 'emailed-token' },
    });
    type('New password', 'password123');
    type('Confirm new password', 'password123');
    submit('New password');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('says sign-ups are at capacity when the link would finish an unfinished account', async () => {
    answer({ '/auth/password/complete': respondWith(403, FULL) });
    renderModal({ initialView: { tab: 'reset', step: 2, token: 'emailed-token' } });
    type('New password', 'password123');
    type('Confirm new password', 'password123');
    submit('New password');

    expect(await screen.findByText(/we're at capacity and can't take new sign-ups/i)).toBeTruthy();
  });
});

describe('AuthModal sign-up', () => {
  it('asks to check the inbox after sending the link', async () => {
    answer({
      '/auth/register/status': respondWith(200, JSON.stringify({ open: true })),
      '/auth/register/initiate': respondWith(200, '{}'),
    });
    renderModal({ initialView: { tab: 'register', step: 1 } });
    type('Email address', 'new@example.com');
    submit('Email address');

    expect(await screen.findByText(/for a verification link/i)).toBeTruthy();
  });

  it('explains when an address is not allowed to sign up', async () => {
    answer({
      '/auth/register/status': respondWith(200, JSON.stringify({ open: true })),
      '/auth/register/initiate': respondWith(
        403,
        'registration is currently limited to invited users',
      ),
    });
    renderModal({ initialView: { tab: 'register', step: 1 } });
    type('Email address', 'new@example.com');
    submit('Email address');

    expect(await screen.findByText(/can't create an account for this email/i)).toBeTruthy();
    expect(screen.getByPlaceholderText('Email address')).toBeTruthy();
  });

  it('still offers the form when the status check fails', async () => {
    answer({ '/auth/register/status': new TypeError('Failed to fetch') });
    renderModal({ initialView: { tab: 'register', step: 1 } });

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByPlaceholderText('Email address')).toBeTruthy();
  });

  it('signs in once the account is finished', async () => {
    answer({
      '/auth/register/complete': respondWith(200, JSON.stringify({ token: 'first-token' })),
    });
    const { onClose } = renderModal({
      initialView: { tab: 'register', step: 2, token: 'emailed-token' },
    });
    type('Password', 'password123');
    type('Confirm password', 'password124');
    submit('Password');
    expect(await screen.findByText('Passwords do not match.')).toBeTruthy();

    type('Confirm password', 'password123');
    submit('Password');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
