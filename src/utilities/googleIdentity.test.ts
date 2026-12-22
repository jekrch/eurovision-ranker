// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let load: typeof import('./googleIdentity').loadGoogleIdentity;

const scripts = () => document.head.querySelectorAll('script');

beforeEach(async () => {
  vi.resetModules();
  ({ loadGoogleIdentity: load } = await import('./googleIdentity'));
});

afterEach(() => {
  scripts().forEach((s) => s.remove());
  delete window.google;
});

it('loads the script once, however often it is asked for', async () => {
  const id = { initialize: vi.fn(), renderButton: vi.fn() };
  const both = Promise.all([load(), load()]);
  expect(scripts()).toHaveLength(1);
  window.google = { accounts: { id } };
  scripts()[0].dispatchEvent(new Event('load'));

  expect(await both).toEqual([id, id]);
});

it('can be tried again after a failed load', async () => {
  const first = load();
  scripts()[0].dispatchEvent(new Event('error'));
  await expect(first).rejects.toThrow();
  expect(scripts()).toHaveLength(0);

  void load();
  expect(scripts()).toHaveLength(1);
});
