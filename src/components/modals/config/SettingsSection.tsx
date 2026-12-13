import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React from 'react';

import TooltipHelp from '../../TooltipHelp';

/**
 * The settings modal's section look, first drawn in RankingsTab: a softly
 * filled card with a hairline ring, and a header bar holding an icon, a small
 * uppercase title and an optional help tooltip. The other tabs build on it so
 * every tab reads as the same family.
 */
export const settingsSectionCard =
  'rounded-lg bg-(--er-button-neutral)/15 ring-1 ring-white/5 overflow-hidden';
export const settingsHeaderBar =
  'flex items-center gap-2 px-4 py-2.5 border-b border-white/5 bg-(--er-button-neutral)/15';
export const settingsSectionLabel =
  'text-2xs font-semibold uppercase tracking-[0.08em] text-(--er-text-subtle)';

/** a field's label inside a section ("Year", "From") */
export const settingsFieldLabel = 'text-xs text-(--er-text-subtle)';

/** the short description at the top of a tab */
export const settingsIntro = 'text-xs leading-relaxed text-(--er-text-tertiary)';

type SettingsSectionProps = {
  title: string;
  icon?: IconDefinition;
  /** shown in a tooltip beside the title */
  help?: string;
  className?: string;
  /** the body's padding and layout; defaults to p-4 */
  bodyClassName?: string;
  children: React.ReactNode;
};

const SettingsSection: React.FC<SettingsSectionProps> = ({
  title,
  icon,
  help,
  className,
  bodyClassName = 'p-4',
  children,
}) => (
  <section className={classNames(settingsSectionCard, className)}>
    <div className={settingsHeaderBar}>
      {icon && (
        <FontAwesomeIcon icon={icon} className="text-(--er-button-primary) text-xs shrink-0" />
      )}
      <h3 className={settingsSectionLabel}>{title}</h3>
      {help && <TooltipHelp content={help} className="z-50" />}
    </div>
    <div className={bodyClassName}>{children}</div>
  </section>
);

export default SettingsSection;
