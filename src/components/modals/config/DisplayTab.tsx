import {
  faCopy,
  faDownload,
  faIceCream,
  faIdCard,
  faLink,
  faMoon,
  faPalette,
  faRainbow,
  faShareNodes,
  faSquarePollVertical,
  faStar,
  faSun,
  faTree,
  faWater,
  faWheatAwn,
} from '@fortawesome/free-solid-svg-icons';
import classNames from 'classnames';
import React, { useEffect, useState } from 'react';

import SettingsSection, { settingsFieldLabel, settingsIntro } from './SettingsSection';
import { contests } from '../../../data/Contests';
import { countries, escCountries } from '../../../data/Countries';
import { CountryContestant } from '../../../data/CountryContestant';
import { Vote } from '../../../data/Vote';
import { useAppDispatch, useAppSelector } from '../../../hooks/stateHooks';
import { selectActiveRankedItems } from '../../../redux/rankingSelectors';
import {
  setTheme,
  setVote,
  setShowComparison,
  setRankedItems,
  assignVotesToContestants,
  setShowThumbnail,
  setShowPlace,
} from '../../../redux/rootSlice';
import { AppState } from '../../../redux/store';
import { EXPORT_TYPE, getExportType } from '../../../utilities/export/ExportType';
import {
  copyToClipboard,
  copyUrlToClipboard,
  downloadFile,
  getExportDataString,
} from '../../../utilities/export/ExportUtil';
import { changeThemeSmoothly } from '../../../utilities/themeTransition';
import {
  assignVotesByContestants,
  fetchVotesByCode,
  updateVoteTypeCode,
  voteCodeHasType,
} from '../../../utilities/VoteProcessor';
import { Button } from '../../Button';
import Checkbox from '../../Checkbox';
import Dropdown from '../../Dropdown';
import TooltipHelp from '../../TooltipHelp';

// Theme configuration with icons
export const THEME_OPTIONS = [
  { display: 'Palette', code: 'd', icon: faPalette, label: 'Palette' },
  { display: 'Auroral', code: 'ab', icon: faStar, label: 'Aurora' },
  { display: 'Midnight', code: 'm', icon: faMoon, label: 'Midnight' },
  { display: 'Ocean', code: 'o', icon: faWater, label: 'Ocean' },
  { display: 'Sunset', code: 's', icon: faSun, label: 'Sunset', default: true },
  { display: 'Forest', code: 'f', icon: faTree, label: 'Forest' },
  { display: 'Pastel', code: 'p', icon: faIceCream, label: 'Pastel' },
  { display: 'Prairie', code: 'pr', icon: faWheatAwn, label: 'Prairie' },
  { display: 'Rainbow', code: 'r', icon: faRainbow, label: 'Rainbow' },
];

const DisplayTab: React.FC = () => {
  const dispatch = useAppDispatch();
  const vote = useAppSelector((state: AppState) => state.root.vote);
  const theme = useAppSelector((state: AppState) => state.root.theme);
  const showComparison = useAppSelector((state: AppState) => state.root.showComparison);
  const showThumbnail = useAppSelector((state: AppState) => state.root.showThumbnail);
  const showPlace = useAppSelector((state: AppState) => state.root.showPlace);
  const rankedItems = useAppSelector(selectActiveRankedItems);
  const contest = useAppSelector((state: AppState) => state.root.contest);
  const year = useAppSelector((state: AppState) => state.root.year);
  const globalSearch = useAppSelector((state: AppState) => state.root.globalSearch);

  // Get vote source option based on vote code
  const getVoteSourceOption = (voteCode: string) => {
    if (!voteCode?.length || voteCode === 'loading') {
      return 'All';
    }

    const codes = voteCode.split('-');
    const sourceCountryKey = codes[2];

    if (!sourceCountryKey) {
      return 'All';
    }

    return countries.filter((c) => c.key === sourceCountryKey)?.[0]?.name;
  };

  const [displayVoteSource, setDisplayVoteSource] = useState(() => getVoteSourceOption(vote));
  const [voteDisplaySourceOptions, _setVoteDisplaySourceOptions] = useState<string[]>([
    'All',
    ...escCountries.sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.name),
  ]);

  const [exportTypeSelection, setExportTypeSelection] = useState('Text');
  const exportTypeOptions = Object.values(EXPORT_TYPE).map((exportType) => exportType);

  async function downloadExport() {
    const data = await getExportDataString(exportTypeSelection as EXPORT_TYPE, rankedItems);
    const exportType = getExportType(exportTypeSelection);
    if (exportType) {
      downloadFile(data, exportType.fileExtension);
    }
  }

  // Get display name for current theme
  const getThemeDisplayName = (themeCode: string): string => {
    const themeOption = THEME_OPTIONS.find((opt) => opt.code === themeCode);
    return themeOption?.display || THEME_OPTIONS.find((opt) => opt.default)?.display || '';
  };

  const [themeSelection, setThemeSelection] = useState(getThemeDisplayName(theme));

  // Update theme selection when theme changes
  useEffect(() => {
    setThemeSelection(getThemeDisplayName(theme));
  }, [theme]);

  // Update display vote source when vote changes
  useEffect(() => {
    const voteSourceOption = getVoteSourceOption(vote);
    if (voteSourceOption !== displayVoteSource) {
      setDisplayVoteSource(voteSourceOption);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vote]);

  // Handle theme input change
  const onThemeInputChanged = (displayName: string) => {
    const themeOption = THEME_OPTIONS.find((opt) => opt.display === displayName);
    const themeCode = themeOption?.code || '';

    changeThemeSmoothly(() => dispatch(setTheme(themeCode)));
  };

  // Handle vote type input change
  const onVoteTypeInputChanged = (voteType: string, checked: boolean) => {
    const newVote = updateVoteTypeCode(vote, voteType, checked);
    if (newVote !== vote) {
      dispatch(setVote(newVote));
    }
  };

  const onShowComparisonChange = (checked: boolean) => {
    dispatch(setShowComparison(checked === true));
  };

  const onShowThumbnailsChange = (checked: boolean) => {
    dispatch(setShowThumbnail(checked === true));
  };

  const onShowPlaceChange = (checked: boolean) => {
    dispatch(setShowPlace(checked === true));
  };

  // Get vote source code from option
  const getVoteSourceCodeFromOption = (optionName: string) => {
    if (!optionName?.length || optionName === 'All') return '';
    return countries.filter((c) => c.name === optionName)?.[0]?.key;
  };

  useEffect(() => {
    const handleVoteCountryUpdate = async () => {
      if (vote === 'loading') return;

      // keep the current round so a semi-final ranking stays on semi-final votes
      const roundCode = vote?.split('-')?.[0] || 'f';
      const voteTypeCode = vote?.split('-')?.[1] ?? '';
      const countryCode = getVoteSourceCodeFromOption(displayVoteSource);
      const newVoteCode = `${roundCode}-${voteTypeCode}-${countryCode}`;

      await resetRankedItemVotes(rankedItems, newVoteCode);

      if (newVoteCode !== vote) {
        dispatch(setVote(newVoteCode));
      }
    };
    handleVoteCountryUpdate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayVoteSource]);

  async function resetRankedItemVotes(rankedItems: CountryContestant[], newVoteCode: string) {
    if (globalSearch) {
      const newRankedItems = await assignVotesByContestants(rankedItems, newVoteCode);
      dispatch(setRankedItems(newRankedItems));
    } else {
      const votes: Vote[] = await fetchVotesByCode(newVoteCode, year, undefined, contest);
      dispatch(assignVotesToContestants(votes));
    }
  }

  // a checkbox row: the box lines up with the section's padding (the checkbox
  // pads itself for a larger touch target), its help sits after the label
  const optionRow = 'flex items-center -ml-3 -my-1.5';

  return (
    <div className="text-sm space-y-4">
      <p className={settingsIntro}>
        Choose what each ranked card shows, pick a theme, and share or export your ranking.
      </p>

      <SettingsSection icon={faIdCard} title="Ranking cards" bodyClassName="px-4 py-2">
        <div className={optionRow}>
          <Checkbox
            id="place-checkbox"
            checked={showPlace}
            label="Show place"
            onChange={(c) => onShowPlaceChange(c)}
          />
          <TooltipHelp content="Display the contestant's place in the final contest if applicable" />
        </div>
        <div className={optionRow}>
          <Checkbox
            id="thumbnail-checkbox"
            checked={showThumbnail}
            label="Show video thumbnails"
            onChange={(c) => onShowThumbnailsChange(c)}
          />
          <TooltipHelp content="Determine whether to show a thumbnail of the song video" />
        </div>
        <div className={optionRow}>
          <Checkbox
            id="comparison-checkbox"
            checked={showComparison}
            label="Show category comparisons"
            onChange={(c) => onShowComparisonChange(c)}
          />
          <TooltipHelp content="When viewing a category ranking, also display the contestant's rank in each other category" />
        </div>
      </SettingsSection>

      {contests[contest].features.votes && (
        <SettingsSection
          icon={faSquarePollVertical}
          title="Votes to show"
          help="Select which types of votes to display with each ranked country, and which country they come from"
        >
          <div className="flex flex-wrap items-center gap-x-1 -ml-3 -my-2 mb-1.5">
            <Checkbox
              id="total-checkbox"
              checked={voteCodeHasType(vote, 't')}
              onChange={(c) => onVoteTypeInputChanged('t', c)}
              label="Total"
            />
            <Checkbox
              id="tele-checkbox"
              checked={voteCodeHasType(vote, 'tv')}
              onChange={(c) => onVoteTypeInputChanged('tv', c)}
              label="Tele"
            />
            <Checkbox
              id="jury-checkbox"
              checked={voteCodeHasType(vote, 'j')}
              onChange={(c) => onVoteTypeInputChanged('j', c)}
              label="Jury"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <span className={classNames(settingsFieldLabel, 'w-11 shrink-0')}>From</span>
            <Dropdown
              key="country-selector-2"
              className="min-w-[8em] max-w-full"
              menuClassName="w-auto max-w-[70vw]"
              value={displayVoteSource}
              onChange={(s) => setDisplayVoteSource(s)}
              options={voteDisplaySourceOptions}
              showSearch={true}
            />
            <TooltipHelp content="Choose which country to display voting counts from. 'All' will show the total vote count" />
          </div>
        </SettingsSection>
      )}

      <SettingsSection
        icon={faPalette}
        title="Theme"
        help="Choose the color theme used throughout the app"
      >
        <Dropdown
          key="theme-selector"
          className="min-w-[8em]"
          menuClassName=""
          value={themeSelection}
          onChange={(v) => onThemeInputChanged(v)}
          options={THEME_OPTIONS.map((opt) => opt.display)}
          showSearch={false}
        />
      </SettingsSection>

      <SettingsSection icon={faShareNodes} title="Share & export">
        <div className="flex items-center gap-2.5 flex-wrap mb-3">
          <span className={classNames(settingsFieldLabel, 'w-14 shrink-0')}>Link</span>
          <Button variant="primary" size="sm" icon={faLink} onClick={copyUrlToClipboard}>
            Copy URL
          </Button>
          <TooltipHelp content="Copy a shareable URL of your current ranking" place="top" />
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className={classNames(settingsFieldLabel, 'w-14 shrink-0')}>Ranking</span>
          <Dropdown
            key="type-selector"
            className="w-24"
            menuClassName=""
            value={exportTypeSelection}
            onChange={(t) => setExportTypeSelection(t)}
            options={exportTypeOptions}
            showSearch={false}
          />
          <Button variant="neutral" size="sm" icon={faDownload} onClick={downloadExport}>
            Download
          </Button>
          <Button
            variant="neutral"
            size="sm"
            icon={faCopy}
            onClick={() => copyToClipboard(rankedItems, exportTypeSelection as EXPORT_TYPE)}
          >
            Copy
          </Button>
          <TooltipHelp content="Download or copy your ranking in the selected format" place="top" />
        </div>
      </SettingsSection>
    </div>
  );
};

export default DisplayTab;
