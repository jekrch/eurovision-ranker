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
  <div className="mx-1.5 my-2 sm:m-2">
    <div
      className={classNames(
        'flex flex-col items-center gap-3 rounded-card border px-2.5 pt-5 pb-2.5 text-center sm:px-3',
        'bg-(--er-card-surface) transition-[border-color,background-color] duration-200 ease-(--er-view-ease)',
        isDraggingOver
          ? 'border-(--er-border-secondary) bg-(--er-surface-tertiary)'
          : 'border-[color-mix(in_srgb,var(--er-border-primary)_45%,transparent)]',
      )}
    >
      <FontAwesomeIcon icon={faCircleCheck} className="text-2xl text-(--er-text-tertiary)" />

      <div className="px-1 text-balance">
        <div className="text-sm font-bold text-(--er-text-secondary) leading-tight">
          All countries ranked
        </div>
        <div className="mt-1.5 text-xs leading-snug text-(--er-text-subtle) whitespace-normal">
          {isDraggingOver ? 'Drop to unrank it' : 'Drag one back here to unrank it'}
        </div>
      </div>

      {(onShowRanking || onOpenGlobalSearch) && (
        <div className="flex w-full flex-col gap-2">
          {onShowRanking && (
            <Button
              variant="primary"
              size="sm"
              className="w-full h-auto! min-h-8 px-2! py-1.5 leading-tight whitespace-nowrap"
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
              className="w-full h-auto! min-h-8 px-2! py-1.5 leading-tight whitespace-nowrap"
              icon={faGlobe}
              onClick={onOpenGlobalSearch}
            >
              {/* the short label keeps the button to one line in the
                  narrow phone column */}
              <span className="sm:hidden">Other years</span>
              <span className="hidden sm:inline">Add from other years</span>
            </Button>
          )}
        </div>
      )}
    </div>
  </div>
);

export default UnrankedEmptyState;
