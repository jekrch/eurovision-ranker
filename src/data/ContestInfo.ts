/**
 * The curated facts about one contest year, from `contestInfo.csv`. Results,
 * participation and other figures that can be worked out from the contestant
 * and vote data are not stored here; see `contestStats.ts`.
 */
export interface ContestInfo {
  year: string;
  /** Ordinal of the contest (1956 is 1). Missing for a contest that wasn't held. */
  edition?: number;
  status: 'held' | 'cancelled';
  /** Country key (lowercase alpha-2) of the host. */
  hostCountryKey?: string;
  hostCity?: string;
  venue?: string;
  /** ISO dates, in order. Empty for years with a single show. */
  semiFinalDates: string[];
  finalDate?: string;
  presenters: string[];
  slogan?: string;
  broadcasters: string[];
  /** Country key of the winner a host staged the contest for (2023: ua). */
  onBehalfOfKey?: string;
  notes: string[];
  source?: string;
}

/** A row of `contestInfo.csv`; every cell is a string. */
export interface ContestInfoCsvRow {
  year: string;
  edition?: string;
  status?: string;
  host_country_id?: string;
  host_city?: string;
  venue?: string;
  sf1_date?: string;
  sf2_date?: string;
  final_date?: string;
  presenters?: string;
  slogan?: string;
  broadcaster?: string;
  on_behalf_of?: string;
  notes?: string;
  source?: string;
}

/** a `;` separated cell as a list, blanks dropped */
function list(cell: string | undefined): string[] {
  return (cell ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

function text(cell: string | undefined): string | undefined {
  const value = cell?.trim();
  return value ? value : undefined;
}

export function parseContestInfoRow(row: ContestInfoCsvRow): ContestInfo {
  const edition = parseInt(row.edition ?? '', 10);
  return {
    year: row.year.trim(),
    edition: Number.isNaN(edition) ? undefined : edition,
    status: row.status?.trim() === 'cancelled' ? 'cancelled' : 'held',
    hostCountryKey: text(row.host_country_id)?.toLowerCase(),
    hostCity: text(row.host_city),
    venue: text(row.venue),
    semiFinalDates: [row.sf1_date, row.sf2_date].map(text).filter((d): d is string => !!d),
    finalDate: text(row.final_date),
    presenters: list(row.presenters),
    slogan: text(row.slogan),
    broadcasters: list(row.broadcaster),
    onBehalfOfKey: text(row.on_behalf_of)?.toLowerCase(),
    notes: list(row.notes),
    source: text(row.source),
  };
}
