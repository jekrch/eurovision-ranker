import { Field, Label, Switch as HeadlessSwitch } from '@headlessui/react';
import classNames from 'classnames';
import React from 'react';

interface SwitchProps {
  checked: boolean;
  setChecked: (checked: boolean) => void;
  className?: string;
  label?: string;
  labelClassName?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked: checked,
  setChecked,
  className,
  label,
  labelClassName: labelClass,
}) => {
  return (
    <Field>
      <div className={classNames('flex items-center gap-2', className)}>
        <Label
          className={classNames(
            'cursor-pointer select-none text-(--er-text-secondary) text-md',
            labelClass,
          )}
        >
          {label}
        </Label>
        <HeadlessSwitch
          checked={checked}
          onChange={setChecked}
          className={`${
            checked ? 'bg-(--er-button-primary)' : 'bg-(--er-button-neutral)'
          } cursor-pointer relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-hidden focus:ring-2 focus:ring-offset-1 focus:ring-slate-600`}
        >
          <span
            className={`${
              checked ? 'translate-x-5' : 'translate-x-1'
            } inline-block h-3 w-3 transform rounded-full bg-white transition-transform duration-200 ease-(--er-view-ease) motion-reduce:transition-none`}
          />
        </HeadlessSwitch>
      </div>
    </Field>
  );
};
