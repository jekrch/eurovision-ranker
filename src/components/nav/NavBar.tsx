import { faCog, faHouseUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React from 'react';

import { useAppSelector } from '../../hooks/stateHooks';
import { useDetailsViewToggle } from '../../hooks/useDetailsViewToggle';
import { AppState } from '../../redux/store';
import { HeartIcon } from '../HeartIcon';
import { SegmentedControl } from '../SegmentedControl';

type NavbarProps = {
  openModal: (tabName: string) => void;
  openConfigModal: (tabName: string) => void;
};

// the selected option's fill is the control's sliding highlight, so a button
// only sets its label color
const viewButtonClass = (selected: boolean) =>
  classNames(
    'h-[1.625rem] px-2 sm:px-3.5 rounded-full text-2xs sm:text-xs font-semibold',
    selected
      ? 'text-(--er-on-button-primary)'
      : 'text-(--er-text-tertiary) hover:text-(--er-text-secondary)',
  );

// a little smaller on phones, where the header row is tightest, but still a
// comfortable 32px target with clear space between the two icons
const iconButtonClass =
  'nav-icon-button size-8 sm:size-[2.125rem] rounded-full grid place-items-center text-lg sm:text-xl transition-colors duration-150 hover:bg-white/8';

/**
 * This is the main navbar that is displayed at the top of the screen in all views.
 *
 * The gradient runs edge to edge, while its contents line up with the content
 * column below. The view toggle shows both modes, with a highlight that slides
 * to the current one; pressing the current mode does nothing. Asking for the
 * details of an empty ranking opens a prompt instead (useDetailsViewToggle), and
 * the highlight stays where it is.
 */
const Navbar: React.FC<NavbarProps> = ({ openModal, openConfigModal }) => {
  const showUnranked = useAppSelector((state: AppState) => state.root.showUnranked);
  const toggleDetailsView = useDetailsViewToggle();

  return (
    <nav className="nav-diagonal-split-bg px-2 min-[360px]:px-3 sm:px-4 sticky z-50">
      <div className="w-full max-w-[41em] mx-auto h-[2.875rem] flex justify-between items-center gap-3 z-50">
        <div className="nav-brand flex items-center min-w-0">
          <span className="inline gradient-text product-name whitespace-nowrap">
            Eurovision Ranker
          </span>
          <HeartIcon
            alt="Heart"
            className="inline align-middle ml-[0.4em] size-[1.02em] shrink-0 pulse-on-load max-[350px]:hidden"
          />
        </div>

        <div className="flex items-center shrink-0 gap-0.5 sm:gap-1.5">
          <SegmentedControl
            ariaLabel="View"
            value={showUnranked ? 'select' : 'details'}
            onChange={() => toggleDetailsView()}
            className="tour-step-11 flex p-0.5 mr-1 sm:mr-0.5 rounded-full bg-black/28 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
            thumbClassName="rounded-full bg-(--er-button-primary) shadow-xs shadow-black/30"
            optionClassName={viewButtonClass}
            options={[
              {
                value: 'select',
                label: 'Select',
                buttonProps: { 'data-view-toggle': 'select' },
              },
              {
                value: 'details',
                label: 'Details',
                buttonProps: { 'data-view-toggle': 'details' },
              },
            ]}
          />

          <button
            type="button"
            aria-label="About"
            title="About"
            className={classNames(iconButtonClass, 'tour-step-12')}
            onClick={() => openModal('about')}
          >
            <FontAwesomeIcon className="houseUser" icon={faHouseUser} />
          </button>

          <button
            type="button"
            aria-label="Settings"
            title="Settings"
            className={classNames(iconButtonClass, 'tour-step-13')}
            onClick={() => openConfigModal('rankings')}
          >
            <FontAwesomeIcon className="configCog" icon={faCog} />
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
