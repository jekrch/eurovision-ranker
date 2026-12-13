import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React from 'react';

/**
 * primary: copper, the one main action in a group
 * neutral: plum, every other action
 * ghost: no fill until hovered
 * none: no colors at all, for callers that bring their own (IconButton)
 */
export type ButtonVariant = 'primary' | 'neutral' | 'ghost' | 'none';
export type ButtonSize = 'sm' | 'md';

export type ButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  variant?: ButtonVariant;
  /** leave unset when the caller sizes the button through className */
  size?: ButtonSize;
  icon?: IconDefinition;
  iconClassName?: string;
  /** the label; an icon-only button needs an aria-label instead */
  children?: React.ReactNode;
  /** the theme-aware press ripple, on by default */
  ripple?: boolean;
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'text-(--er-on-button-primary) bg-(--er-button-primary) enabled:hover:bg-(--er-button-primary-hover) disabled:opacity-45',
  neutral:
    'text-(--er-text-primary) bg-(--er-button-neutral-hover) enabled:hover:bg-(--er-surface-muted-accent) disabled:opacity-45',
  ghost: 'text-(--er-text-tertiary) bg-transparent enabled:hover:bg-white/8 disabled:opacity-45',
  none: '',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-[1.875rem] px-3 gap-1.5 text-xs',
  md: 'h-9 px-4 gap-2 text-sm',
};

/**
 * Appends a circle that grows out from the press point and removes itself.
 * The color comes from --er-ripple, so it follows the theme; under reduced
 * motion the er-ripple class hides it (see index.css).
 */
export function playRipple(event: React.MouseEvent<HTMLElement>) {
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const diameter = Math.max(button.clientWidth, button.clientHeight);
  const radius = diameter / 2;

  const circle = document.createElement('span');
  circle.className = 'er-ripple';
  circle.style.width = circle.style.height = `${diameter}px`;
  circle.style.left = `${event.clientX - rect.left - radius}px`;
  circle.style.top = `${event.clientY - rect.top - radius}px`;
  circle.style.position = 'absolute';
  circle.style.borderRadius = '50%';
  circle.style.background = 'var(--er-ripple)';
  circle.style.transform = 'scale(0)';
  circle.style.animation = 'ripple 600ms linear';
  circle.style.pointerEvents = 'none';

  button.appendChild(circle);
  setTimeout(() => circle.remove(), 600);
}

/**
 * The app's one button. Pick a variant by role rather than by color: in a
 * group of actions only the main one is primary.
 */
export const Button: React.FC<ButtonProps> = ({
  variant = 'neutral',
  size,
  icon,
  iconClassName,
  children,
  ripple = true,
  className,
  disabled,
  onClick,
  type = 'button',
  ...rest
}) => {
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (ripple) playRipple(event);
    onClick?.(event);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={classNames(
        // the ripple is positioned in and clipped to the button
        ripple && 'relative overflow-hidden',
        // a 'none' button brings its own styling, transitions included
        variant !== 'none' && 'transition-colors duration-150 disabled:cursor-not-allowed',
        size && [
          'inline-flex items-center justify-center rounded-md font-medium',
          SIZE_CLASSES[size],
        ],
        VARIANT_CLASSES[variant],
        className,
      )}
      {...rest}
    >
      {icon && <FontAwesomeIcon icon={icon} className={iconClassName} />}
      {children}
    </button>
  );
};

export default Button;
