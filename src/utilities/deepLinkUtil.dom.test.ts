// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { isAuthDeepLink } from './deepLinkUtil';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('isAuthDeepLink', () => {
  it.each([
    ['/?signup', true],
    ['/?signup=beta', true],
    ['/complete-registration?token=t', true],
    ['/reset-password?token=t', true],
    ['/', false],
    ['/?r=abc', false],
  ])('%s is %s', (url, expected) => {
    window.history.replaceState(null, '', url);
    expect(isAuthDeepLink()).toBe(expected);
  });
});
