import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Papa from 'papaparse';

import { getContestInfo, getYearSummaries } from './ContestInfoRepository';

// Reads the CSVs the app ships, so the timeline's winners are checked against
// the real data.
const publicDir = join(__dirname, '..', '..', 'public');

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

describe('getContestInfo', () => {
  it('parses a year of the info file', async () => {
    const info = (await getContestInfo('esc')).get('2023')!;
    expect(info.hostCity).toBe('Liverpool');
    expect(info.onBehalfOfKey).toBe('ua');
    expect(info.semiFinalDates).toEqual(['2023-05-09', '2023-05-11']);
    expect(info.presenters.length).toBe(4);
  });

  it('has nothing for a contest without an info file', async () => {
    expect((await getContestInfo('asia')).size).toBe(0);
  });
});

describe('getYearSummaries', () => {
  it('covers every year of the contestant data', async () => {
    const summaries = await getYearSummaries('esc');
    expect(summaries.size).toBe(71);
    expect(summaries.get('2019')?.countries.size).toBe(41);
    expect(summaries.get('1956')?.countries.size).toBe(7);
  });

  it('names the winners from the placings', async () => {
    const summaries = await getYearSummaries('esc');
    expect(summaries.get('2019')?.winners).toEqual([
      { countryKey: 'nl', artist: 'Duncan Laurence', song: 'Arcade' },
    ]);
    expect(summaries.get('1956')?.winners.map((w) => w.song)).toEqual(['Refrain']);
    expect(
      summaries
        .get('1969')
        ?.winners.map((w) => w.countryKey)
        .sort(),
    ).toEqual(['es', 'fr', 'gb', 'nl']);
    expect(summaries.get('2024')?.winners.map((w) => w.countryKey)).toEqual(['ch']);
    expect(summaries.get('2024')?.winnersFromPoints).toBe(false);
  });

  it('has no winner for the cancelled 2020 contest', async () => {
    expect((await getYearSummaries('esc')).get('2020')?.winners).toEqual([]);
  });

  it('falls back to final points for a year with no placings yet', async () => {
    // the shipped data with 2026's placings taken out
    vi.resetModules();
    const { fetchContestantCsv } = await import('./CsvCache');
    const { getYearSummaries: freshSummaries } = await import('./ContestInfoRepository');
    const blankPlaces = (csv: string) => {
      const { data, meta } = Papa.parse(csv, { header: true }) as {
        data: Record<string, string>[];
        meta: { fields: string[] };
      };
      const rows = data.map((r) =>
        r.year === '2026' ? { ...r, place_final: '', place_contest: '' } : r,
      );
      return Papa.unparse({ fields: meta.fields, data: rows });
    };
    const original = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string) => {
      const text = await (await original(url)).text();
      return { text: async () => (url.includes('main') ? blankPlaces(text) + '\n' : text) };
    });
    await fetchContestantCsv('', 'esc');
    vi.stubGlobal('fetch', original);

    const summary = (await freshSummaries('esc')).get('2026')!;
    expect(summary.winnersFromPoints).toBe(true);
    expect(summary.winners).toHaveLength(1);
    expect(summary.winners[0]!.song).toBe('Bangaranga');
  });
});
