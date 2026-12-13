import { CountryContestant } from '../../data/CountryContestant';

/** what the heat map colours by: your ranking, or how it differs from the result */
export type MapMode = 'ranking' | 'results';

/** 1 -> "1st", 12 -> "12th", 22 -> "22nd" */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** the contest placing an entry ended with, when the contest has happened */
export function resultRank(item: CountryContestant | undefined): number | undefined {
  return item?.contestant?.contestRank;
}

/**
 * Whether a ranking can be compared with a result: it takes at least two
 * entries with a placing (a contest that hasn't happened has none).
 */
export function hasResults(items: CountryContestant[]): boolean {
  return items.filter((item) => resultRank(item) !== undefined).length >= 2;
}

/**
 * How many places higher you ranked an entry than the contest placed it:
 * positive when you liked it more, negative when the contest did.
 */
export function rankDifference(yourRank: number, contestRank: number | undefined) {
  return contestRank === undefined ? undefined : contestRank - yourRank;
}

/**
 * The difference that takes the full colour. The largest in the ranking, but
 * at least a few places, so a ranking close to the result stays mostly
 * neutral instead of every small gap reading as a strong one.
 */
export function differenceScale(differences: (number | undefined)[]): number {
  const largest = Math.max(0, ...differences.map((d) => Math.abs(d ?? 0)));
  return Math.max(5, largest);
}

/**
 * The fill for a difference: amber where you ranked the entry higher than the
 * contest did, blue where the contest ranked it higher, fading to neutral as
 * the two agree. Blue and amber stay distinct with the common colour vision
 * deficiencies, as red and green would not. The colours are the
 * --map-more, --map-less, --map-agree and --map-no-result properties in
 * index.css.
 */
export function differenceColor(difference: number | undefined, scale: number): string {
  // no placing to compare with (out in a semi-final): its own quiet fill, so
  // it doesn't read as agreement
  if (difference === undefined) return 'var(--map-no-result)';
  if (difference === 0) return 'var(--map-agree)';
  const pct = Math.round(Math.min(1, Math.abs(difference) / scale) * 100);
  const end = difference > 0 ? 'var(--map-more)' : 'var(--map-less)';
  return `color-mix(in oklab, ${end} ${pct}%, var(--map-agree))`;
}

/** a difference in words, for the country card */
export function describeDifference(difference: number): string {
  if (difference === 0) return 'Same as the result';
  const places = Math.abs(difference) === 1 ? 'place' : 'places';
  return difference > 0
    ? `You ranked it ${difference} ${places} higher`
    : `You ranked it ${-difference} ${places} lower`;
}

/**
 * What the card says for an entry the contest gave no overall placing: one
 * knocked out in a semi-final, with where it finished there when known.
 */
export function describeNoPlacing(item: CountryContestant): string | undefined {
  const contestant = item.contestant;
  if (!contestant || resultRank(item) !== undefined) return undefined;
  if (contestant.finalsRank === undefined && contestant.semiFinalsRank !== undefined) {
    return `Out in the semi-final, ${ordinal(contestant.semiFinalsRank)} there`;
  }
  return undefined;
}
