import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiErrToast, shortDate, timeUntil, yearToNumber } from './helpers';
import { ApiError } from '../../../../utilities/api/types';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { error: toastError } }));

describe('apiErrToast', () => {
  beforeEach(() => toastError.mockReset());

  it("prefers the server's message", () => {
    apiErrToast(new ApiError('Bad', 400, 'bad_request', ' Name too long \n'), 'fallback');
    expect(toastError).toHaveBeenCalledWith('Name too long');
  });

  it('falls back for an empty body or a non-API error', () => {
    apiErrToast(new ApiError('Bad', 400, 'bad_request', ''), 'fallback');
    apiErrToast(new Error('boom'), 'fallback');
    expect(toastError.mock.calls).toEqual([['fallback'], ['fallback']]);
  });
});

describe('shortDate', () => {
  it('is empty for a missing or unparseable date', () => {
    expect(shortDate()).toBe('');
    expect(shortDate('not a date')).toBe('');
  });

  it('formats a valid date', () => {
    expect(shortDate('2026-05-28T19:00:00Z')).toBe(
      new Date('2026-05-28T19:00:00Z').toLocaleDateString(),
    );
  });
});

describe('timeUntil', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('counts down in the largest whole unit', () => {
    expect(timeUntil('2026-01-03T01:00:00Z')).toBe('2d');
    expect(timeUntil('2026-01-01T05:30:00Z')).toBe('5h');
    expect(timeUntil('2026-01-01T00:12:00Z')).toBe('12m');
  });

  it('says expired once the time has passed, and nothing for no time', () => {
    expect(timeUntil('2025-12-31T23:00:00Z')).toBe('expired');
    expect(timeUntil()).toBe('');
  });
});

describe('yearToNumber', () => {
  it('parses all-digit years only', () => {
    expect(yearToNumber('2026')).toBe(2026);
    expect(yearToNumber('26a')).toBeUndefined();
    expect(yearToNumber(undefined)).toBeUndefined();
  });
});
