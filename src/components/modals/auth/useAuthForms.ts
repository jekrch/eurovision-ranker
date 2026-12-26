import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

import { useAppDispatch, useAppSelector } from '../../../hooks/stateHooks';
import { userFromToken } from '../../../redux/authSlice';
import { loginSuccess, setAuthError, setAuthStatus } from '../../../redux/rootSlice';
import { AppState } from '../../../redux/store';
import {
  login as apiLogin,
  loginWithGoogle,
  passwordResetComplete,
  passwordResetInitiate,
  registerComplete,
  registerInitiate,
  registerStatus,
} from '../../../utilities/api/auth';
import { ApiError } from '../../../utilities/api/types';
import { takeGoogleReturn } from '../../../utilities/googleRedirect';
import { AuthTab, AuthView } from './authTypes';

const SIGNUPS_FULL_MESSAGE =
  "We're at capacity and can't take new sign-ups right now. Please check back in the future.";

// the API can still limit sign-ups to certain addresses
const SIGNUP_DECLINED_MESSAGE = "We can't create an account for this email address right now.";

const GOOGLE_FAILED_MESSAGE = "Google sign-in didn't work. Please try again.";

type UseAuthFormsArgs = {
  isOpen: boolean;
  onClose: () => void;
  initialView?: AuthView;
  onAuthSuccess?: () => void;
};

/**
 * Owns the AuthModal's shared form state (email/password/token), the active
 * view, and every submit handler (login, reset initiate/complete, register
 * initiate/complete) plus error normalization. The view components are purely
 * presentational against this view-model.
 */
export function useAuthForms({ isOpen, onClose, initialView, onAuthSuccess }: UseAuthFormsArgs) {
  const dispatch = useAppDispatch();
  const authStatus = useAppSelector((s: AppState) => s.auth.authStatus);
  const authError = useAppSelector((s: AppState) => s.auth.authError);

  const [view, setView] = useState<AuthView>(initialView ?? { tab: 'login' });

  // form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signupsFull, setSignupsFull] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  useEffect(() => {
    if (isOpen && initialView) {
      setView(initialView);
      if (initialView.tab === 'reset' && initialView.step === 2 && initialView.token) {
        setToken(initialView.token);
      }
      if (initialView.tab === 'register' && initialView.step === 2 && initialView.token) {
        setToken(initialView.token);
      }
    }
  }, [isOpen, initialView]);

  useEffect(() => {
    if (!isOpen) {
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setToken('');
      setSignupsFull(false);
      setEmailSent(false);
      dispatch(setAuthError(null));
    }
  }, [isOpen, dispatch]);

  // say up front when sign-ups are at capacity, rather than after an email is
  // typed; if the check fails, submitting still gets the same answer
  const onRegisterStart = isOpen && view.tab === 'register' && view.step === 1;
  useEffect(() => {
    if (!onRegisterStart) return;
    let cancelled = false;
    registerStatus()
      .then((status) => {
        if (!cancelled && !status.open) setSignupsFull(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [onRegisterStart]);

  const loading = authStatus === 'loading';

  const switchTab = (tab: AuthTab) => {
    dispatch(setAuthError(null));
    setEmailSent(false);
    setSignupsFull(false);
    if (tab === 'login') setView({ tab: 'login' });
    if (tab === 'reset') setView({ tab: 'reset', step: 1 });
    if (tab === 'register') setView({ tab: 'register', step: 1 });
  };

  const handleApiError = (e: unknown, opts: { registering?: boolean } = {}) => {
    if (e instanceof ApiError) {
      if (e.kind === 'signups_full') {
        // the register views show it in place of the form; elsewhere (a reset
        // link finishing an account that never completed sign-up) it's the error
        if (view.tab === 'register') {
          setSignupsFull(true);
          dispatch(setAuthError(null));
        } else {
          dispatch(setAuthError(SIGNUPS_FULL_MESSAGE));
        }
        return;
      }
      if (e.kind === 'forbidden' && opts.registering) {
        dispatch(setAuthError(SIGNUP_DECLINED_MESSAGE));
        return;
      }
      if (e.kind === 'rate_limited') {
        dispatch(setAuthError('Too many attempts. Try again in a minute.'));
        return;
      }
      if (e.kind === 'unauthorized') {
        dispatch(setAuthError('Invalid email or password.'));
        return;
      }
      dispatch(setAuthError(e.body?.trim() || e.message || 'Something went wrong.'));
      return;
    }
    dispatch(setAuthError('Network error. Check your connection and try again.'));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    dispatch(setAuthStatus('loading'));
    try {
      const res = await apiLogin({ email, password });
      const user = res.user ?? userFromToken(res.token) ?? { id: '', email };
      dispatch(loginSuccess({ token: res.token, user }));
      toast.success('Signed in.');
      onAuthSuccess?.();
      onClose();
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleGoogleError = (e: unknown) => {
    if (e instanceof ApiError) {
      if (e.kind === 'unauthorized') {
        dispatch(setAuthError(GOOGLE_FAILED_MESSAGE));
        return;
      }
      if (e.status === 409) {
        dispatch(
          setAuthError('This email already has an account. Please sign in with your password.'),
        );
        return;
      }
    }
    handleApiError(e, { registering: true });
  };

  const handleGoogle = async (credential: string) => {
    dispatch(setAuthStatus('loading'));
    try {
      const res = await loginWithGoogle(credential);
      const user = res.user ?? userFromToken(res.token) ?? { id: '', email: '' };
      dispatch(loginSuccess({ token: res.token, user }));
      toast.success('Signed in.');
      onAuthSuccess?.();
      onClose();
    } catch (err) {
      handleGoogleError(err);
    }
  };

  // back from Google's page: finish signing in, or say why not
  useEffect(() => {
    if (!isOpen) return;
    const result = takeGoogleReturn();
    if (!result) return;
    if ('credential' in result) handleGoogle(result.credential);
    else if (result.failed === 'error') dispatch(setAuthError(GOOGLE_FAILED_MESSAGE));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleResetInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    dispatch(setAuthStatus('loading'));
    try {
      await passwordResetInitiate({ email });
      dispatch(setAuthStatus('idle'));
      setEmailSent(true);
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleResetComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !password) return;
    if (password !== confirmPassword) {
      dispatch(setAuthError('Passwords do not match.'));
      return;
    }
    dispatch(setAuthStatus('loading'));
    try {
      const res = await passwordResetComplete({ token, password });
      const user = res.user ?? userFromToken(res.token) ?? { id: '', email: '' };
      dispatch(loginSuccess({ token: res.token, user }));
      toast.success('Password reset. Signed in.');
      onAuthSuccess?.();
      onClose();
    } catch (err) {
      handleApiError(err);
    }
  };

  const handleRegisterInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    dispatch(setAuthStatus('loading'));
    try {
      await registerInitiate({ email });
      dispatch(setAuthStatus('idle'));
      setEmailSent(true);
    } catch (err) {
      handleApiError(err, { registering: true });
    }
  };

  const handleRegisterComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !password) return;
    if (password !== confirmPassword) {
      dispatch(setAuthError('Passwords do not match.'));
      return;
    }
    dispatch(setAuthStatus('loading'));
    try {
      const res = await registerComplete({ token, password });
      const user = res.user ?? userFromToken(res.token) ?? { id: '', email: '' };
      dispatch(loginSuccess({ token: res.token, user }));
      toast.success('Account created. Signed in.');
      onAuthSuccess?.();
      onClose();
    } catch (err) {
      handleApiError(err);
    }
  };

  return {
    view,
    authError,
    loading,
    email,
    setEmail,
    password,
    setPassword,
    token,
    confirmPassword,
    setConfirmPassword,
    signupsFull,
    emailSent,
    switchTab,
    handleLogin,
    handleGoogle,
    handleResetInitiate,
    handleResetComplete,
    handleRegisterInitiate,
    handleRegisterComplete,
  };
}
