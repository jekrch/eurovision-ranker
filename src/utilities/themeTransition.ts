import { flushSync } from 'react-dom';

import { prefersReducedMotion } from '../hooks/useRankedExit';

type DocumentWithViewTransition = Document & {
  startViewTransition?: (update: () => void) => unknown;
};

/**
 * Runs a theme change inside a view transition, so the page crossfades from
 * the old palette to the new one (timing in transitions.css). `apply` should
 * dispatch the change; flushSync makes React commit it, and useThemeEffect
 * stamp the new data-theme, before the browser takes its "after" snapshot.
 *
 * Where view transitions aren't supported, or reduced motion is asked for,
 * the change just happens.
 */
export function changeThemeSmoothly(apply: () => void) {
  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== 'function' || prefersReducedMotion()) {
    apply();
    return;
  }
  doc.startViewTransition(() => flushSync(apply));
}
