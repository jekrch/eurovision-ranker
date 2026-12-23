import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import Papa from 'papaparse';

import { asiaOnlyCountries, countries, escCountries } from './Countries';
import { supportedYears } from './Contestants';
import { convertRankingsStrToArray } from '../utilities/UrlUtil';

const root = join(__dirname, '..', '..');

function readCsv(file: string): Record<string, string>[] {
  const text = readFileSync(join(root, 'public', file), 'utf-8');
  const result = Papa.parse(text, { header: true, skipEmptyLines: true }) as {
    data: Record<string, string>[];
  };
  return result.data;
}

const duplicates = (values: string[]) =>
  values.filter((value, index) => values.indexOf(value) !== index);

describe('countries', () => {
  it('gives every country a unique id', () => {
    expect(duplicates(countries.map((c) => c.id))).toEqual([]);
  });

  it('gives every country a unique key', () => {
    expect(duplicates(countries.map((c) => c.key))).toEqual([]);
  });

  it('gives every country a unique name', () => {
    expect(duplicates(countries.map((c) => c.name))).toEqual([]);
  });

  it('ships a flag for every country', () => {
    const flags = readdirSync(join(root, 'src', 'assets', 'flags')).map((f) =>
      f.replace(/\.svg$/, ''),
    );
    expect(countries.map((c) => c.key).filter((key) => !flags.includes(key))).toEqual([]);
  });

  it('decodes a ranking of every country back to the same countries', () => {
    const ids = countries.map((c) => c.id);
    expect(convertRankingsStrToArray(ids.join(''))).toEqual(ids);
  });

  it('keeps the countries of the traditional contest separate from the Asia-only ones', () => {
    const escKeys = escCountries.map((c) => c.key);
    expect(asiaOnlyCountries.filter((c) => escKeys.includes(c.key))).toEqual([]);
  });
});

describe('contestant files', () => {
  const main = readCsv('main.csv');
  const mainCurrent = readCsv('mainCurrent.csv');
  const asia = readCsv('asia.csv');

  it('gives every song a uid no other file uses', () => {
    const uids = [...main, ...mainCurrent, ...asia].map((row) => row.id!);
    expect(duplicates(uids)).toEqual([]);
  });

  it('has a winner for every year the contest was held', () => {
    const rows = [...main, ...mainCurrent];
    const won = new Set(rows.filter((r) => r.place_final === '1').map((r) => r.year));
    const held = supportedYears.filter((y) => y !== '2020');
    expect(held.filter((y) => !won.has(y))).toEqual([]);
  });

  it('keeps Asia entries out of the traditional contest files', () => {
    const asiaUids = new Set(asia.map((row) => row.id));
    expect([...main, ...mainCurrent].filter((row) => asiaUids.has(row.id))).toEqual([]);
  });

  it('matches every Asia entry to a known country', () => {
    const keys = countries.map((c) => c.key);
    expect(asia.map((row) => row.to_country_id).filter((key) => !keys.includes(key!))).toEqual(
      [],
    );
  });

  it('uses the same columns for Asia as for the traditional contest', () => {
    const header = (file: string) =>
      readFileSync(join(root, 'public', file), 'utf-8').split('\n')[0]!.trim();
    expect(header('asia.csv')).toBe(header('main.csv'));
  });
});

describe('lyrics files', () => {
  const asia = readCsv('asia.csv');
  const asiaLyrics = readCsv('lyricsAsia.csv');

  it('uses the same columns for Asia as for the traditional contest', () => {
    const header = (file: string) =>
      readFileSync(join(root, 'public', file), 'utf-8').split('\n')[0]!.trim();
    expect(header('lyricsAsia.csv')).toBe(header('lyrics.csv'));
  });

  it('only holds Asia lyrics for Asia entries', () => {
    const asiaUids = asia.map((row) => row.id);
    expect(asiaLyrics.filter((row) => !asiaUids.includes(row.id))).toEqual([]);
  });

  it('holds at most one lyrics row per Asia entry', () => {
    expect(duplicates(asiaLyrics.map((row) => row.id!))).toEqual([]);
  });
});

describe('contest info', () => {
  const rows = readCsv('contestInfo.csv');
  const keys = countries.map((c) => c.key);

  it('has one row for every year of the traditional contest', () => {
    const years = rows.map((r) => r.year);
    expect(duplicates(years)).toEqual([]);
    expect(supportedYears.filter((y) => !years.includes(y))).toEqual([]);
  });

  it('names a known host country and city for every year', () => {
    expect(rows.filter((r) => !keys.includes(r.host_country_id ?? '')).map((r) => r.year)).toEqual(
      [],
    );
    expect(rows.filter((r) => !r.host_city).map((r) => r.year)).toEqual([]);
  });

  it('names a known country for every contest hosted on behalf of another', () => {
    const behalf = rows.filter((r) => r.on_behalf_of);
    expect(behalf.filter((r) => !keys.includes(r.on_behalf_of!))).toEqual([]);
  });

  it('writes every date as an ISO date in its own year', () => {
    const bad = rows.flatMap((r) =>
      ['sf1_date', 'sf2_date', 'final_date']
        .map((col) => r[col])
        .filter((d) => d && !new RegExp(`^${r.year}-\\d{2}-\\d{2}$`).test(d)),
    );
    expect(bad).toEqual([]);
  });

  it('marks only known statuses', () => {
    expect(rows.filter((r) => !['held', 'cancelled'].includes(r.status ?? ''))).toEqual([]);
  });
});
