// Google Identity Services: the script behind the "Sign in with Google" button.
// https://developers.google.com/identity/gsi/web/reference/js-reference

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

interface GoogleButtonOptions {
  type: 'standard';
  theme: 'outline' | 'filled_blue' | 'filled_black';
  size: 'large' | 'medium' | 'small';
  text: 'signin_with' | 'signup_with' | 'continue_with';
  shape: 'rectangular' | 'pill';
  logo_alignment: 'left' | 'center';
  width: number;
}

export interface GoogleIdentity {
  initialize(config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentity } };
  }
}

/** the OAuth client ID, or '' when Google sign-in isn't set up for this build */
export function getGoogleClientId(): string {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? '';
}

let loading: Promise<GoogleIdentity> | null = null;

/** loads Google's script on first use; a failed load can be tried again */
export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const fail = () => {
      loading = null;
      script.remove();
      reject(new Error('Google sign-in failed to load'));
    };
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}
