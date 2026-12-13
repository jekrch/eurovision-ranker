import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import classNames from 'classnames';
import React from 'react';

import { Button } from './Button';

type IconButtonProps = {
  icon?: IconDefinition;
  onClick: () => void;
  className?: string;
  iconClassName?: string;
  disabled?: boolean;
  title?: string;
  isGrayTheme?: boolean;
};

/**
 * The original small copper (or gray) button, kept with its exact classes so
 * its ~30 call sites, many of which pass their own padding and colors, look
 * as they did. It renders through Button for the shared ripple, focus and
 * disabled handling. New code should use Button with a variant instead.
 */
export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  onClick,
  className,
  disabled = false,
  title,
  iconClassName,
  isGrayTheme,
}) => (
  <Button
    variant="none"
    disabled={disabled}
    onClick={() => onClick()}
    icon={icon}
    iconClassName={classNames('mr-2 text-xs', iconClassName)}
    className={classNames(
      'font-normal py-1 pl-2 pr-3 rounded-md text-xs',
      // exactly one fill: classes that set the same property fight over CSS
      // order, which is how the gray buttons used to come out copper
      disabled
        ? 'text-white bg-(--er-surface-medium)'
        : isGrayTheme
          ? 'text-white bg-(--er-button-neutral-hover) hover:bg-(--er-surface-dark) dark:bg-(--er-button-neutral) dark:hover:bg-(--er-button-neutral-hover) dark:focus:ring-(--er-interactive-dark)'
          : // dark text on the primary color in the themes where white can't
            // reach 4.5:1 (see --er-on-button-primary)
            'text-(--er-on-button-primary) bg-(--er-button-primary) hover:bg-(--er-button-primary-hover)',
      className,
    )}
  >
    {' '}
    {title}
  </Button>
);

export default IconButton;
