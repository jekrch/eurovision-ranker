import { useEffect, useState } from 'react';

import { ContestId } from '../../../../data/Contests';
import { CountryContestant } from '../../../../data/CountryContestant';
import { fetchCountryContestantsByYear } from '../../../../utilities/ContestantRepository';
import { logger } from '../../../../utilities/logger';

/** A year's entries. `entries` is undefined until they have loaded. */
export function useContestEntries(contest: ContestId | undefined, year: string | undefined) {
  const key = contest && year ? `${contest}:${year}` : '';
  const [loaded, setLoaded] = useState<{ key: string; entries?: CountryContestant[] }>();

  useEffect(() => {
    if (!contest || !year) return;
    let current = true;
    fetchCountryContestantsByYear(year, '', contest)
      .then((entries) => current && setLoaded({ key, entries }))
      .catch((e) => {
        logger.error('Failed to load entries:', e);
        if (current) setLoaded({ key });
      });
    return () => {
      current = false;
    };
  }, [contest, year, key]);

  const settled = !!key && loaded?.key === key;
  return {
    entries: settled ? loaded.entries : undefined,
    failed: settled && !loaded.entries,
  };
}
