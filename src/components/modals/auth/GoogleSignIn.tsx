import React, { useEffect, useRef, useState } from 'react';

import { getGoogleClientId, loadGoogleIdentity } from '../../../utilities/googleIdentity';
import { needsGoogleRedirect, prepareGoogleRedirect } from '../../../utilities/googleRedirect';

// the widest button Google will draw
const MAX_WIDTH = 400;

type GoogleSignInProps = {
  onCredential: (credential: string) => void;
  /** a group invite to come back to, when signing in leaves the page */
  joinToken?: string | null;
};

const themedButton =
  'flex h-full w-full items-center justify-center gap-2.5 rounded-lg border border-white/10 bg-(--er-surface-primary) text-sm font-medium text-(--er-text-primary) transition-colors';

// Google's logo in its own colors, which their branding rules ask to keep
const GoogleLogo: React.FC = () => (
  <svg viewBox="0 0 48 48" className="h-4 w-4 shrink-0">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

/**
 * "Continue with Google" under an "or" divider. Google only hands a credential
 * to a button drawn by its own script, and that one can't take the app's
 * theme. So this draws a themed button and lays Google's over it, see-through,
 * to take the click. The themed one is there from the first paint, so nothing
 * moves when the script arrives.
 *
 * On iOS the themed button is the real one, and leaves for Google's page: see
 * googleRedirect.
 *
 * Renders nothing when no client ID is configured, or if the script can't load
 * (a content blocker, say): the email form above it still works.
 */
const GoogleSignIn: React.FC<GoogleSignInProps> = ({ onCredential, joinToken }) => {
  const clientId = getGoogleClientId();
  const redirects = needsGoogleRedirect();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  // Google keeps the callback it was first given, so point it at the latest one
  const onCredentialRef = useRef(onCredential);
  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!clientId || redirects) return;
    let cancelled = false;
    loadGoogleIdentity()
      .then((google) => {
        const parent = buttonRef.current;
        if (cancelled || !parent) return;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => onCredentialRef.current(credential),
        });
        parent.replaceChildren();
        google.renderButton(parent, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          width: Math.min(parent.clientWidth || MAX_WIDTH, MAX_WIDTH),
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, redirects]);

  if (!clientId || failed) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-xs text-(--er-text-subtle)">
        <span className="h-px flex-1 bg-white/10" />
        or
        <span className="h-px flex-1 bg-white/10" />
      </div>
      <div data-google-button className="group relative h-10 overflow-hidden rounded-lg">
        {redirects ? (
          <button
            type="button"
            onClick={() => window.location.assign(prepareGoogleRedirect(joinToken))}
            className={`${themedButton} hover:border-(--er-button-primary)/50 hover:bg-(--er-button-primary)/10`}
          >
            <GoogleLogo />
            Continue with Google
          </button>
        ) : (
          <>
            {/* hidden from assistive tech: Google's button is the real one */}
            <div
              aria-hidden="true"
              className={`${themedButton} group-hover:border-(--er-button-primary)/50 group-hover:bg-(--er-button-primary)/10 group-focus-within:border-(--er-button-primary) group-focus-within:ring-2 group-focus-within:ring-inset group-focus-within:ring-(--er-button-primary)/40`}
            >
              <GoogleLogo />
              Continue with Google
            </div>
            <div ref={buttonRef} className="absolute inset-0 flex justify-center opacity-[0.001]" />
          </>
        )}
      </div>
    </div>
  );
};

export default GoogleSignIn;
