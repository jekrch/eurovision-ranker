import { faChartLine, faListOl, faPlus } from '@fortawesome/free-solid-svg-icons';
import React, { useState } from 'react';

import SettingsSection, { settingsIntro } from './SettingsSection';
import { escCountries } from '../../../data/Countries';
import { Country } from '../../../data/Country';
import { CountryContestant } from '../../../data/CountryContestant';
import { useAppDispatch, useAppSelector } from '../../../hooks/stateHooks';
import { selectActiveRankedItems } from '../../../redux/rankingSelectors';
import { setShowComparison, setCategoryRankingAtSlot } from '../../../redux/rootSlice';
import { AppState } from '../../../redux/store';
import { saveCategories } from '../../../utilities/CategoryUtil';
import { fetchCountryContestantsByYear } from '../../../utilities/ContestantRepository';
import {
  RankingComparison,
  findMostDissimilarLists,
  findMostSimilarLists,
} from '../../../utilities/RankAnalyzer';
import { getUrlParams, orderContestantsByRankingStr } from '../../../utilities/UrlUtil';
import { sortByVotes } from '../../../utilities/VoteProcessor';
import {
  getSourceCountryKey,
  getVoteTypeCodeFromOption,
  getVoteTypeOptionsByYear,
} from '../../../utilities/VoteUtil';
import BetaBadge from '../../BetaBadge';
import { Button } from '../../Button';
import Checkbox from '../../Checkbox';
import Dropdown from '../../Dropdown';
import TooltipHelp from '../../TooltipHelp';

const AnalyzeTab: React.FC = () => {
  const dispatch = useAppDispatch();
  const year = useAppSelector((state: AppState) => state.root.year);
  const categories = useAppSelector((state: AppState) => state.root.categories);
  const activeCategory = useAppSelector((state: AppState) => state.root.activeCategory);
  const [voteType, setVoteType] = useState(
    // if we have all 3 vote types for this year, use Televote as the default, else use Total
    getVoteTypeOptionsByYear(year)?.length > 1 ? 'Televote' : 'Total',
  );
  const [mostSimilarComparisons, setMostSimilarComparisons] = useState<RankingComparison[]>([]);
  const [mostDissimilarComparisons, setMostDissimilarComparisons] = useState<RankingComparison[]>(
    [],
  );
  const [codeCountryNameMap, setCodeCountryNameMap] = useState<Map<string, Country[]>>(new Map());
  const showComparison = useAppSelector((state: AppState) => state.root.showComparison);
  const globalSearch = useAppSelector((state: AppState) => state.root.globalSearch);
  const contestants = useAppSelector((state: AppState) => state.root.contestants);
  const rankedItems = useAppSelector(selectActiveRankedItems);

  /**
   * Get all country rank codes for the selected year and vote type
   *
   * @param voteType
   * @param round
   * @param voteYear
   * @returns
   */
  const getAllCountryRankCodes = async (globalMode: boolean, round: string, voteYear: string) => {
    const codeCountryNameMap = new Map<string, Country[]>();

    const countryContestants = await fetchCountryContestantsByYear(voteYear, '');

    for (const country of escCountries) {
      const concatenatedIds = await getRankingIds(
        globalMode,
        voteType,
        'final',
        countryContestants,
        country.key,
      );

      if (codeCountryNameMap.has(concatenatedIds)) {
        codeCountryNameMap.get(concatenatedIds)?.push(country);
      } else {
        codeCountryNameMap.set(concatenatedIds, [country]);
      }
    }

    return codeCountryNameMap;
  };

  /**
   * Get ranking IDs based on the selected vote year, vote type, round, and source country key
   *
   * @param voteYear
   * @param voteType
   * @param round
   * @param countryContestants
   * @param sourceCountryKey
   * @returns
   */
  const getRankingIds = async (
    globalMode: boolean,
    voteType: string,
    round: string,
    countryContestants: CountryContestant[],
    sourceCountryKey: string,
  ) => {
    countryContestants = await sortByVotes(countryContestants, voteType, round, sourceCountryKey);

    const sortedContestants = countryContestants.filter(
      (cc) => cc?.contestant?.votes !== undefined,
    );

    return sortedContestants
      .map((cc) => {
        return globalMode ? cc.uid : cc?.id;
      })
      .join('');
  };

  // Find the most similar vote by country for the current ranking
  const findMostSimilarVoteByCountry = async () => {
    const extractedParams = getUrlParams(activeCategory);
    const currentRankingCode = extractedParams.rankings;
    const codeCountryMap: Map<string, Country[]> = await getAllCountryRankCodes(
      globalSearch,
      'final',
      year,
    );
    setCodeCountryNameMap(codeCountryMap);
    const codeArrays = Array.from(codeCountryMap.keys());
    const similarComparisons = await findMostSimilarLists(year, currentRankingCode!, codeArrays);
    setMostSimilarComparisons(similarComparisons);
  };

  // Find the most dissimilar vote by country for the current ranking
  const findMostDissimilarVoteByCountry = async () => {
    const extractedParams = getUrlParams(activeCategory);
    const currentRankingCode = extractedParams.rankings;
    const codeCountryMap: Map<string, Country[]> = await getAllCountryRankCodes(
      globalSearch,
      'final',
      year,
    );
    setCodeCountryNameMap(codeCountryMap);
    const codeArrays = Array.from(codeCountryMap.keys());
    const dissimilarComparisons = await findMostDissimilarLists(
      year,
      currentRankingCode!,
      codeArrays,
    );
    setMostDissimilarComparisons(dissimilarComparisons);
  };

  function getCountryNamesFromComparisons(
    mostSimilarComparisons: RankingComparison[],
    codeCountryNameMap: Map<string, Country[]>,
  ): string[] {
    const countries = mostSimilarComparisons
      .flatMap((comparison) => codeCountryNameMap.get(comparison.list2Code) ?? [])
      .map((country) => country.name);

    return countries.sort((a, b) => a?.localeCompare(b));
  }

  // Get the title for the ranking link based on the vote type and country name
  const getRankingTitle = (voteType: string, countryName: string) => {
    return `${voteType.charAt(0).toUpperCase() + voteType.slice(1)}: ${countryName}`;
  };

  // Get the URL for the ranking link based on the comparison, year, vote type, and country name
  const getRankingUrl = (comparison: RankingComparison, countryName: string) => {
    return (
      `?r=${comparison.list2Code}` +
      `&y=${year.substring(2, 4)}` +
      `&n=${getRankingTitle(voteType, countryName).replaceAll(' ', '+')}` +
      `&v=f-${getVoteTypeCodeFromOption(voteType)}-${getSourceCountryKey(countryName)}`
    );
  };

  // Format the percent similarity to the nearest tenth percent or percent if it's .0
  const formatPercentSimilarity = (percent: number) => {
    const roundedPercent = Math.round(percent * 10) / 10;
    return roundedPercent % 1 === 0 ? roundedPercent.toFixed(0) : roundedPercent.toFixed(1);
  };

  const addRankingAsCategory = async (rankingCode: string, rankingTitle: string) => {
    // An uncategorized ranking (no categories defined yet, but a ranking exists)
    // is preserved as its own "Original" category.
    const hasUncategorizedRanking = categories.length === 0 && rankedItems.length > 0;

    let updatedCategories = [...categories];

    if (hasUncategorizedRanking) {
      const originalRanking = {
        name: 'Original',
        weight: 5,
      };
      updatedCategories = [...updatedCategories, originalRanking];
    }

    // comparison categories should have no weight so that the total
    // ranking reflect the original
    const newCategory = {
      name: rankingTitle,
      weight: 0,
    };

    const categoriesWithNewRanking = [...updatedCategories, newCategory];
    // Seeds every new category slot from the active ranking; the comparison slot
    // is then overwritten with the analyzed ranking below.
    saveCategories(categoriesWithNewRanking, dispatch, updatedCategories, activeCategory);

    // Resolve the comparison ranking string into contestants and store it in the
    // new category's slot; the single URL writer projects it to `rN`.
    const newSlot = categoriesWithNewRanking.length - 1;
    const { rankedCountries } = await orderContestantsByRankingStr(
      rankingCode,
      contestants,
      globalSearch,
    );
    dispatch(setCategoryRankingAtSlot({ index: newSlot, ranking: rankedCountries }));
  };

  /**
   * Handle check even on show category comparison checkbox
   * @param checked
   */
  const onShowComparisonChange = (checked: boolean) => {
    dispatch(setShowComparison(checked === true));
  };

  const renderComparisonList = (comparisons: RankingComparison[], title: string) => (
    <SettingsSection
      icon={faListOl}
      title={`${title} ${voteType} rankings`}
      bodyClassName="px-4 py-1"
      className="view-enter-animation"
    >
      <ul className="divide-y divide-white/5">
        {comparisons.flatMap((comparison) =>
          getCountryNamesFromComparisons([comparison], codeCountryNameMap).map((country, index) => (
            <li
              key={`${comparison.list2Code}-${index}`}
              className="flex items-center justify-between gap-3 py-2"
            >
              <a
                href={getRankingUrl(comparison, country)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 truncate text-(--er-interactive-primary) hover:underline"
                title={getRankingTitle(voteType, country)}
              >
                {country}{' '}
                <span className="tabular-nums text-(--er-text-subtle)">
                  {formatPercentSimilarity(comparison.percentSimilarity)}%
                </span>
              </a>
              <Button
                variant="neutral"
                size="sm"
                icon={faPlus}
                className="shrink-0"
                onClick={() =>
                  addRankingAsCategory(comparison.list2Code, getRankingTitle(voteType, country))
                }
              >
                Add as category
              </Button>
            </li>
          )),
        )}
      </ul>
    </SettingsSection>
  );

  return (
    <div className="text-sm space-y-4">
      <div className="flex items-start gap-2.5">
        <BetaBadge className="shrink-0" />
        <p className={settingsIntro}>
          Compare your current ranking with the jury or televote from each participating country.
        </p>
      </div>

      <SettingsSection
        icon={faChartLine}
        title="Compare with the votes"
        help="Find the countries whose jury or televote ranking was closest to, or furthest from, your ranking"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Dropdown
            key="vote-type-selector"
            className="z-50"
            menuClassName="w-auto"
            value={voteType}
            onChange={(v) => {
              setVoteType(v);
              setMostSimilarComparisons([]);
              setMostDissimilarComparisons([]);
            }}
            options={getVoteTypeOptionsByYear(year)}
            showSearch={false}
          />
          <Button
            variant="primary"
            size="sm"
            onClick={async () => await findMostSimilarVoteByCountry()}
          >
            Most similar
          </Button>
          <Button
            variant="neutral"
            size="sm"
            onClick={async () => await findMostDissimilarVoteByCountry()}
          >
            Most dissimilar
          </Button>
        </div>
        <div className="mt-2 flex items-center -ml-3 -mb-1.5">
          <Checkbox
            id="total-checkbox"
            checked={showComparison}
            onChange={(c) => onShowComparisonChange(c)}
            label="Show category comparisons"
          />
          <TooltipHelp content="When viewing a category ranking, also display the contestant's rank in each other category" />
        </div>
      </SettingsSection>

      {mostSimilarComparisons.length > 0 &&
        renderComparisonList(mostSimilarComparisons, 'Most similar')}
      {mostDissimilarComparisons.length > 0 &&
        renderComparisonList(mostDissimilarComparisons, 'Most dissimilar')}
    </div>
  );
};

export default AnalyzeTab;
