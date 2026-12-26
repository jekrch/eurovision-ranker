// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  hasGoogleReturn,
  needsGoogleRedirect,
  PENDING_KEY,
  prepareGoogleRedirect,
  takeGoogleReturn,
} from './googleRedirect';

const html = readFileSync(join(__dirname, '..', '..', 'index.html'), 'utf-8');
const returnScript = html
  .split('<script>')
  .map((part) => part.split('</script>')[0]!)
  .find((script) => script.includes('__googleReturn'))!;

/** loads the page at a URL, as far as the script in index.html goes */
function arriveAt(url: string) {
  window.history.replaceState(null, '', url);
  new Function(returnScript)();
}

const idToken = (nonce: string) => `h.${btoa(JSON.stringify({ nonce }))}.s`;
const here = () => window.location.pathname + window.location.search + window.location.hash;

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'our-client');
  window.history.replaceState(null, '', '/?r=abc&t=m');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
  delete window.__googleReturn;
});

function leave(joinToken?: string) {
  const url = new URL(prepareGoogleRedirect(joinToken));
  return { url, state: url.searchParams.get('state')!, nonce: url.searchParams.get('nonce')! };
}

describe('leaving for Google', () => {
  it('asks for an ID token to be sent to the site root', () => {
    const { url, state, nonce } = leave();
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'our-client',
      redirect_uri: `${window.location.origin}/`,
      response_type: 'id_token',
    });
    expect(state).not.toBe(nonce);
    expect(leave().state).not.toBe(state);
  });
});

describe('coming back from Google', () => {
  it('signs in once, on the page the person left', () => {
    const { state, nonce } = leave();
    arriveAt(`/#state=${state}&id_token=${idToken(nonce)}`);
    expect(here()).toBe('/?r=abc&t=m');
    expect(hasGoogleReturn()).toBe(true);
    expect(takeGoogleReturn()).toEqual({ credential: idToken(nonce) });
    expect(takeGoogleReturn()).toBeUndefined();
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('brings back the invite being accepted', () => {
    const { state, nonce } = leave('invite-1');
    arriveAt(`/#state=${state}&id_token=${idToken(nonce)}`);
    expect(here()).toBe('/?r=abc&t=m&join=invite-1');
  });

  it('treats a cancelled sign-in as no error', () => {
    const { state } = leave();
    arriveAt(`/#error=access_denied&state=${state}`);
    expect(here()).toBe('/?r=abc&t=m');
    expect(takeGoogleReturn()).toEqual({ failed: 'cancelled' });
  });

  it('refuses a reply this browser never asked for, and clears it from the URL', () => {
    arriveAt(`/?r=abc#state=forged&id_token=${idToken('x')}`);
    expect(here()).toBe('/?r=abc');
    expect(takeGoogleReturn()).toEqual({ failed: 'error' });
  });

  it('refuses a reply with the wrong state, a stale one, and a token from another sign-in', () => {
    const wrong = leave();
    arriveAt(`/#state=other&id_token=${idToken(wrong.nonce)}`);
    expect(takeGoogleReturn()).toEqual({ failed: 'error' });

    vi.useFakeTimers();
    const stale = leave();
    vi.advanceTimersByTime(61 * 60 * 1000);
    arriveAt(`/#state=${stale.state}&id_token=${idToken(stale.nonce)}`);
    expect(takeGoogleReturn()).toEqual({ failed: 'error' });

    for (const token of [idToken('another'), 'garbage']) {
      const { state } = leave();
      arriveAt(`/#state=${state}&id_token=${token}`);
      expect(takeGoogleReturn()).toEqual({ failed: 'error' });
    }
  });

  it('leaves every other URL alone', () => {
    arriveAt('/?r=abc#state=1');
    expect(here()).toBe('/?r=abc#state=1');
    expect(takeGoogleReturn()).toBeUndefined();
  });

  it('is handled before analytics can record the URL', () => {
    expect(html.indexOf('__googleReturn')).toBeLessThan(html.indexOf('/script.js'));
  });
});

describe('which devices redirect', () => {
  it.each([
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)', 'iPhone', 5, true],
    ['Chrome on iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1) CriOS/140', 'iPhone', 5, true],
    ['iPad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5, true],
    ['Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0, false],
    ['Android', 'Mozilla/5.0 (Linux; Android 16)', 'Linux armv8l', 5, false],
  ])('%s', (_, userAgent, platform, maxTouchPoints, expected) => {
    vi.stubGlobal('navigator', { userAgent, platform, maxTouchPoints });
    expect(needsGoogleRedirect()).toBe(expected);
    vi.unstubAllGlobals();
  });
});
