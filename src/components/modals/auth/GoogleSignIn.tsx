import React, { useEffect, useRef, useState } from 'react';

import { getGoogleClientId, loadGoogleIdentity } from '../../../utilities/googleIdentity';

// the widest button Google will draw
const MAX_WIDTH = 400;

type GoogleSignInProps = {
  text: 'signin_with' | 'signup_with';
  onCredential: (credential: string) => void;
};

/**
 * Google's sign-in button under an "or" divider. Google requires its own
 * button, so it's drawn by their script. Renders nothing when no client ID is
 * configured, or if the script can't load (a content blocker, say): the email
 * form above it still works.
 */
const GoogleSignIn: React.FC<GoogleSignInProps> = ({ text, onCredential }) => {
  const clientId = getGoogleClientId();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  // Google keeps the callback it was first given, so point it at the latest one
  const onCredentialRef = useRef(onCredential);
  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!clientId) return;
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
          theme: 'filled_black',
          size: 'large',
          text,
          shape: 'rectangular',
          logo_alignment: 'center',
          width: Math.min(parent.clientWidth || MAX_WIDTH, MAX_WIDTH),
        });
        setReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [clientId, text]);

  if (!clientId) return null;

  return (
    <div className={ready ? 'space-y-4' : undefined}>
      {ready && (
        <div className="flex items-center gap-3 text-xs text-(--er-text-subtle)">
          <span className="h-px flex-1 bg-white/10" />
          or
          <span className="h-px flex-1 bg-white/10" />
        </div>
      )}
      {/* a light color scheme keeps the button's iframe see-through */}
      <div ref={buttonRef} className="flex justify-center" style={{ colorScheme: 'light' }} />
    </div>
  );
};

export default GoogleSignIn;
