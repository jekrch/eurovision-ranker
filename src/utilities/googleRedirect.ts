import { getGoogleClientId } from './googleIdentity';

// Google sign-in by leaving the page and coming back. Google's popup can't
// hand its result to the page on iOS, where it's left blank after an account is
// picked, and Google asks for a redirect there instead:
// https://developers.google.com/identity/siwg/supported-browsers
//
// Google returns to the site root with the ID token in the URL's fragment. A
// script in index.html takes it out of the URL before anything else runs, checks
// it belongs to a sign-in this browser started, and puts back the URL the person
// left from. It leaves what it found on window.__googleReturn.

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

/** also read by the script in index.html */
export const PENDING_KEY = 'googleSignIn';

export interface PendingGoogleSignIn {
  state: string;
  nonce: string;
  returnTo: string;
  startedAt: number;
}

interface GoogleReturn {
  credential?: string | null;
  /** what the token must carry to be from the sign-in we started */
  nonce?: string;
  /** Google's error code, or ours when the return can't be trusted */
  error?: string | null;
}

declare global {
  interface Window {
    __googleReturn?: GoogleReturn;
  }
}

export function needsGoogleRedirect(): boolean {
  const { userAgent, platform, maxTouchPoints } = navigator;
  // iPads call themselves Macs, but no Mac has a touch screen
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

const random = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');

/**
 * Remembers where the person is and returns the Google address to send them to.
 * An invite they were about to accept is no longer in the URL, so it's passed in
 * and put back for their return.
 */
export function prepareGoogleRedirect(joinToken?: string | null): string {
  const returnTo = new URL(window.location.href);
  returnTo.hash = '';
  if (joinToken) returnTo.searchParams.set('join', joinToken);

  const pending: PendingGoogleSignIn = {
    state: random(),
    nonce: random(),
    returnTo: returnTo.pathname + returnTo.search,
    startedAt: Date.now(),
  };
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending));

  const params = new URLSearchParams({
    client_id: getGoogleClientId(),
    redirect_uri: `${window.location.origin}/`,
    response_type: 'id_token',
    scope: 'openid email',
    state: pending.state,
    nonce: pending.nonce,
    prompt: 'select_account',
  });
  return `${AUTHORIZE_URL}?${params}`;
}

export const hasGoogleReturn = (): boolean => !!window.__googleReturn;

function nonceOf(idToken: string): unknown {
  try {
    const payload = idToken.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).nonce;
  } catch {
    return undefined;
  }
}

/** What came back from Google, once: a credential, or why there isn't one. */
export function takeGoogleReturn():
  { credential: string } | { failed: 'cancelled' | 'error' } | undefined {
  const result = window.__googleReturn;
  if (!result) return undefined;
  delete window.__googleReturn;

  if (result.error === 'access_denied') return { failed: 'cancelled' };
  const { credential, nonce } = result;
  if (!credential || !nonce || nonceOf(credential) !== nonce) return { failed: 'error' };
  return { credential };
}
