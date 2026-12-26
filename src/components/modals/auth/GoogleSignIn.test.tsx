// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeTestStore, storeWrapper } from '../../../test/storeHarness';
import AuthModal from './AuthModal';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

const loadGoogleIdentity = vi.hoisted(() => vi.fn());
vi.mock('../../../utilities/googleIdentity', async (original) => ({
  ...(await original<typeof import('../../../utilities/googleIdentity')>()),
  loadGoogleIdentity,
}));

const FULL = 'Sign-ups are at capacity right now. Please check back in the future.';

// stands in for Google's script: a plain button that hands back a credential
function fakeGoogle() {
  let callback: (r: { credential: string }) => void = () => {};
  return {
    initialize: vi.fn((config: { callback: typeof callback }) => {
      callback = config.callback;
    }),
    renderButton: vi.fn((parent: HTMLElement, { text }: { text: string }) => {
      const button = document.createElement('button');
      button.textContent = text;
      button.onclick = () => callback({ credential: 'google-id-token' });
      parent.appendChild(button);
    }),
  };
}

const fetchMock = vi.fn();
let google: ReturnType<typeof fakeGoogle>;

function reply(status: number, body: string) {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/auth/register/status')
      ? { ok: true, status: 200, statusText: '', text: async () => '{"open":true}' }
      : { ok: status < 300, status, statusText: '', text: async () => body },
  );
}

beforeEach(() => {
  google = fakeGoogle();
  loadGoogleIdentity.mockReset().mockResolvedValue(google);
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'our-client');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function renderModal(tab: 'login' | 'register' = 'login') {
  const onClose = vi.fn();
  const store = makeTestStore();
  render(
    <AuthModal
      isOpen
      onClose={onClose}
      initialView={tab === 'login' ? { tab } : { tab, step: 1 }}
    />,
    { wrapper: storeWrapper(store) },
  );
  return { onClose, store };
}

describe('signing in with Google', () => {
  it('sends the credential to the API, signs in and closes', async () => {
    reply(200, JSON.stringify({ token: 'api-token' }));
    const { onClose, store } = renderModal();
    fireEvent.click(await screen.findByText('continue_with'));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(store.getState().auth.token).toBe('api-token');
    expect(google.initialize.mock.calls[0][0]).toMatchObject({ client_id: 'our-client' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/google$/);
    expect(JSON.parse(init.body)).toEqual({ credential: 'google-id-token' });
  });

  it.each([
    ['a rejected credential', 401, 'google sign-in failed', /google sign-in didn't work/i],
    ['an account that needs its password', 409, 'x', /sign in with your password/i],
    [
      'an address not allowed to sign up',
      403,
      'registration is limited',
      /can't create an account/i,
    ],
    ['sign-ups at capacity', 403, FULL, /we're at capacity/i],
    ['too many attempts', 429, '', /too many attempts/i],
  ])('explains %s', async (_, status, body, message) => {
    reply(status, body);
    const { onClose } = renderModal();
    fireEvent.click(await screen.findByText('continue_with'));

    expect(await screen.findByText(message)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('creates an account from the sign-up form', async () => {
    reply(200, JSON.stringify({ token: 'api-token' }));
    const { onClose, store } = renderModal('register');
    expect(screen.getByPlaceholderText('Email address')).toBeTruthy();
    fireEvent.click(await screen.findByText('continue_with'));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(store.getState().auth.token).toBe('api-token');
  });

  it('offers it on the sign-up form, until sign-ups turn out to be full', async () => {
    reply(403, FULL);
    renderModal('register');
    fireEvent.click(await screen.findByText('continue_with'));

    expect(await screen.findByText(/we're at capacity/i)).toBeTruthy();
    expect(screen.queryByText('continue_with')).toBeNull();
  });

  it('is there before the Google script arrives, and stays put between tabs', async () => {
    let arrive: (g: typeof google) => void = () => {};
    loadGoogleIdentity.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    renderModal();
    expect(screen.getByText('Continue with Google')).toBeTruthy();

    await act(async () => arrive(google));
    fireEvent.click(screen.getByText('Register'));
    expect(screen.getByText('Continue with Google')).toBeTruthy();
    expect(google.renderButton).toHaveBeenCalledTimes(1);
  });

  it('is left out of the password reset form', async () => {
    renderModal();
    await screen.findByText('continue_with');
    fireEvent.click(screen.getByText('Forgot password?'));

    expect(screen.queryByText('continue_with')).toBeNull();
  });

  it('is left out when no client ID is configured', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    renderModal();
    await act(async () => {});

    expect(loadGoogleIdentity).not.toHaveBeenCalled();
    expect(screen.queryByText('or')).toBeNull();
  });

  it('keeps the email form usable when the Google script is blocked', async () => {
    loadGoogleIdentity.mockRejectedValue(new Error('blocked'));
    renderModal();
    await act(async () => {});

    expect(screen.queryByText('or')).toBeNull();
    expect(screen.getByPlaceholderText('Password')).toBeTruthy();
  });

  it('finishes a sign-in that comes back from the Google page', async () => {
    reply(200, JSON.stringify({ token: 'api-token' }));
    const credential = `h.${btoa('{"nonce":"n1"}')}.s`;
    window.__googleReturn = { credential, nonce: 'n1' };
    const { onClose, store } = renderModal();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(store.getState().auth.token).toBe('api-token');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ credential });
  });

  it('explains a return from Google that cannot be trusted', async () => {
    window.__googleReturn = { error: 'unexpected' };
    renderModal();

    expect(await screen.findByText(/google sign-in didn't work/i)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses its own button on an iPhone, without Google's script", async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone)');
    renderModal();
    await act(async () => {});

    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(loadGoogleIdentity).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
