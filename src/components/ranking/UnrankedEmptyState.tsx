import { faArrowRight, faCircleCheck, faGlobe } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React from 'react';

import { Button } from '../Button';

interface UnrankedEmptyStateProps {
  /** true while a card is being dragged over the column */
  isDraggingOver: boolean;
  onShowRanking?: () => void;
  onOpenGlobalSearch?: () => void;
}

/**
 * What the selection column shows once every country has been ranked. It sits
 * inside the column's droppable, so it doubles as the target for dragging a
 * country back out of the ranking, and it points on to the next steps.
 *
 * It sits on the ranked cards' surface and copper outline, kept plain: no glow,
 * no gradient badge. While a card is dragged over it, the outline brightens to
 * show it will take the drop.
 */
const UnrankedEmptyState: React.FC<UnrankedEmptyStateProps> = ({
  isDraggingOver,
  onShowRanking,
  onOpenGlobalSearch,
}) => (
  <div className="m-2">
    <div
      className={classNames(
        'flex flex-col items-center gap-2 rounded-card border px-3 pt-4 pb-3 text-center',
        'bg-(--er-card-surface) transition-[border-color,background-color] duration-200 ease-(--er-view-ease)',
        isDraggingOver
          ? 'border-(--er-border-secondary) bg-(--er-surface-tertiary)'
          : 'border-[color-mix(in_srgb,var(--er-border-primary)_45%,transparent)]',
      )}
    >
      <FontAwesomeIcon icon={faCircleCheck} className="text-2xl text-(--er-text-tertiary)" />

      <div>
        <div className="text-sm font-bold text-(--er-text-secondary) leading-tight">
          All countries ranked
        </div>
        <div className="mt-1 text-xs text-(--er-text-subtle) whitespace-normal">
          {isDraggingOver ? 'Drop to unrank it' : 'Drag one back here to unrank it'}
        </div>
      </div>

      {(onShowRanking || onOpenGlobalSearch) && (
        <div className="mt-1 flex w-full flex-col gap-1.5">
          {onShowRanking && (
            <Button
              variant="primary"
              size="sm"
              className="w-full h-auto! min-h-[1.875rem] py-1.5 leading-tight"
              icon={faArrowRight}
              onClick={onShowRanking}
            >
              View ranking
            </Button>
          )}
          {onOpenGlobalSearch && (
            <Button
              variant="neutral"
              size="sm"
              className="w-full h-auto! min-h-[1.875rem] py-1.5 leading-tight"
              icon={faGlobe}
              onClick={onOpenGlobalSearch}
            >
              Add from other years
            </Button>
          )}
        </div>
      )}
    </div>
  </div>
);

export default UnrankedEmptyState;
