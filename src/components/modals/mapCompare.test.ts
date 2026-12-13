import { CountryContestant } from '../../data/CountryContestant';
import {
  describeDifference,
  describeNoPlacing,
  differenceColor,
  differenceScale,
  hasResults,
  ordinal,
  rankDifference,
} from './mapCompare';

const entry = (contestRank?: number) =>
  ({ contestant: contestRank === undefined ? null : { contestRank } }) as CountryContestant;

describe('ordinal', () => {
  it.each([
    [1, '1st'],
    [2, '2nd'],
    [3, '3rd'],
    [4, '4th'],
    [11, '11th'],
    [12, '12th'],
    [13, '13th'],
    [21, '21st'],
    [22, '22nd'],
    [111, '111th'],
  ])('%i -> %s', (n, expected) => expect(ordinal(n)).toBe(expected));
});

describe('hasResults', () => {
  it('needs at least two placed entries', () => {
    expect(hasResults([entry(1), entry()])).toBe(false);
    expect(hasResults([entry(1), entry(2)])).toBe(true);
  });

  it('is false for a contest that has not happened', () => {
    expect(hasResults([entry(), entry(), entry()])).toBe(false);
  });
});

describe('rankDifference', () => {
  it('is positive when you ranked an entry above its placing', () => {
    expect(rankDifference(2, 10)).toBe(8);
    expect(rankDifference(10, 2)).toBe(-8);
  });

  it('is undefined without a placing', () => {
    expect(rankDifference(3, undefined)).toBeUndefined();
  });
});

describe('differenceScale', () => {
  it('is the largest gap, but never under five places', () => {
    expect(differenceScale([1, -2, undefined])).toBe(5);
    expect(differenceScale([3, -12, 7])).toBe(12);
  });
});

describe('differenceColor', () => {
  it('is neutral where you agree with the result', () => {
    expect(differenceColor(0, 10)).toBe('var(--map-agree)');
  });

  it('marks an entry with no placing apart from agreement', () => {
    expect(differenceColor(undefined, 10)).toBe('var(--map-no-result)');
  });

  it('runs to amber for entries you liked more and blue for ones you liked less', () => {
    expect(differenceColor(10, 10)).toBe(
      'color-mix(in oklab, var(--map-more) 100%, var(--map-agree))',
    );
    expect(differenceColor(-5, 10)).toBe(
      'color-mix(in oklab, var(--map-less) 50%, var(--map-agree))',
    );
  });

  it('caps at the full colour', () => {
    expect(differenceColor(30, 10)).toContain('100%');
  });
});

describe('describeDifference', () => {
  it('says which way and by how much', () => {
    expect(describeDifference(8)).toBe('You ranked it 8 places higher');
    expect(describeDifference(-1)).toBe('You ranked it 1 place lower');
    expect(describeDifference(0)).toBe('Same as the result');
  });
});

describe('describeNoPlacing', () => {
  const contestant = (data: object) => ({ contestant: data }) as CountryContestant;

  it('names the semi-final an entry went out in', () => {
    expect(describeNoPlacing(contestant({ semiFinalsRank: 12 }))).toBe(
      'Out in the semi-final, 12th there',
    );
  });

  it('says nothing for a placed entry or one with no results at all', () => {
    expect(describeNoPlacing(contestant({ contestRank: 4, semiFinalsRank: 2 }))).toBeUndefined();
    expect(describeNoPlacing(contestant({}))).toBeUndefined();
    expect(describeNoPlacing({ contestant: null } as CountryContestant)).toBeUndefined();
  });
});
