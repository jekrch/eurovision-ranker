import classNames from 'classnames';
import React from 'react';

import { SegmentedControl, SegmentedOption } from '../../../SegmentedControl';

/** The segmented control in the size and colors the group views use. */
function SegmentedPills<T extends string>(props: {
  ariaLabel: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <SegmentedControl
      {...props}
      className="inline-flex gap-0.5 p-0.5 rounded-full bg-black/25 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
      thumbClassName="rounded-full bg-(--er-button-primary) shadow-xs shadow-black/30"
      optionClassName={(selected) =>
        classNames(
          'px-3 h-7 rounded-full text-xs font-semibold whitespace-nowrap',
          selected
            ? 'text-(--er-on-button-primary)'
            : 'text-(--er-text-tertiary) hover:text-(--er-text-secondary)',
        )
      }
    />
  );
}

export default SegmentedPills;
