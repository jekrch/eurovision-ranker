import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { loadContestSheet } from './useContestSheet';

// Runs the sheet's whole pipeline over the CSVs the app actually ships, so a
// change to the data or to the parsing that breaks a fact sheet shows up here.
const publicDir = join(__dirname, '..', '..', '..', '..', 'public');

beforeAll(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const file = String(url).split('/').pop()!;
      return Promise.resolve({
        text: () => Promise.resolve(readFileSync(join(publicDir, file), 'utf-8')),
      });
    }),
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

const keys = (list: { item: { country: { key: string } } }[] | undefined) =>
  list?.map((e) => e.item.country.key);

describe('loadContestSheet', () => {
  it('builds 2019 from the shipped data', async () => {
    const sheet = await loadContestSheet('esc', '2019');
    expect(sheet.info?.hostCity).toBe('Tel Aviv');
    expect(sheet.info?.edition).toBe(64);
    expect(sheet.countries).toBe(41);
    expect(keys(sheet.results?.podium)).toEqual(['nl', 'it', 'ru']);
    expect(sheet.results?.podium[0]?.points).toBe(498);
    expect(sheet.results?.margin).toBe(26);
    expect(sheet.results?.televoteWinner?.entry.item.country.key).toBe('no');
    expect(sheet.results?.juryWinner?.entry.item.country.key).toBe('mk');
    expect(sheet.results?.finalists).toBe(26);
    expect(sheet.changes?.withdrawals.map((c) => c.key)).toEqual(['bg', 'ua']);
  });

  it('builds the 1969 four-way tie', async () => {
    const sheet = await loadContestSheet('esc', '1969');
    expect(sheet.results?.tie).toBe(true);
    expect(keys(sheet.results?.podium)?.sort()).toEqual(['es', 'fr', 'gb', 'nl']);
    expect(sheet.changes?.withdrawals.map((c) => c.key)).toEqual(['at']);
  });

  it('builds 1956, with two songs a country and only the winner known', async () => {
    const sheet = await loadContestSheet('esc', '1956');
    expect(sheet.countries).toBe(7);
    expect(sheet.entries.length).toBe(14);
    expect(keys(sheet.results?.podium)).toEqual(['ch']);
    expect(sheet.changes).toBeUndefined();
  });

  it('shows no results for the cancelled 2020 contest', async () => {
    const sheet = await loadContestSheet('esc', '2020');
    expect(sheet.info?.status).toBe('cancelled');
    expect(sheet.results).toBeUndefined();
    expect(sheet.countries).toBe(41);
  });

  it('measures 2021 against 2019, skipping the cancelled year', async () => {
    const sheet = await loadContestSheet('esc', '2021');
    expect(sheet.changes?.previousYear).toBe('2019');
  });

  it('names the 2024 winner from the placings the data has', async () => {
    const sheet = await loadContestSheet('esc', '2024');
    expect(sheet.results?.podium[0]?.item.country.key).toBe('ch');
  });

  it('measures 2026 against 2025', async () => {
    const sheet = await loadContestSheet('esc', '2026');
    expect(sheet.countries).toBe(35);
    expect(sheet.changes?.returns.map((c) => c.key)).toEqual(['bg', 'md', 'ro']);
    expect(sheet.changes?.withdrawals.map((c) => c.key)).toEqual(['is', 'ie', 'nl', 'si', 'es']);
  });
});
