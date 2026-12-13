import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faQuestionCircle } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React from 'react';
import { PlacesType, Tooltip } from 'react-tooltip';

interface TooltipHelpProps {
  icon?: IconDefinition;
  content: string;
  place?: PlacesType;
  className?: string;
}

const TooltipHelp: React.FC<TooltipHelpProps> = ({
  icon = faQuestionCircle,
  content: tooltipContent,
  place = 'bottom-end',
  className,
}) => {
  const tooltipId = React.useMemo(() => `tooltip-${Math.random().toString(36).slice(2, 11)}`, []);
  return (
    <>
      <a data-tooltip-id={tooltipId} data-tooltip-content={tooltipContent}>
        <FontAwesomeIcon
          icon={icon}
          className={classNames(
            'ml-2 text-(--er-text-tertiary) cursor-help text-base! transition-colors duration-150 hover:text-(--er-text-secondary)',
            className,
          )}
        />
      </a>
      {/* portaled to the body with fixed positioning: rendered inline, the
          tooltip was trapped in whatever stacking context its icon sat in
          (modals, sticky headers), so the body-level dropdown menus at z-1000
          painted over it. look and motion live in `.er-tooltip` (index.css). */}
      <Tooltip
        id={tooltipId}
        className="er-tooltip"
        place={place}
        offset={8}
        positionStrategy="fixed"
        portalRoot={document.body}
        border="1px solid var(--er-border-tertiary)"
        opacity={1}
      />
    </>
  );
};

export default TooltipHelp;
