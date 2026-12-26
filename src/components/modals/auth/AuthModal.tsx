import {
  faArrowLeft,
  faKey,
  faRightToBracket,
  faShieldHalved,
  faUserPlus,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React from 'react';

import { useHeightMorph } from '../../../hooks/useHeightMorph';
import { SegmentedControl } from '../../SegmentedControl';
import Modal from '../Modal';
import ModalHeader from '../ModalHeader';
import { tabBtn, tabThumb } from './authStyles';
import { AuthView } from './authTypes';
import GoogleSignIn from './GoogleSignIn';
import LoginForm from './LoginForm';
import { RegisterCompleteForm, RegisterInitiateForm } from './RegisterForm';
import { ResetCompleteForm, ResetInitiateForm } from './ResetForm';
import { useAuthForms } from './useAuthForms';

// re-exported for existing importers (e.g. App.tsx)
export type { AuthTab, AuthView } from './authTypes';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialView?: AuthView;
  onAuthSuccess?: () => void;
  /** the group invite being accepted, if that's what signing in is for */
  joinToken?: string | null;
}

const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialView,
  onAuthSuccess,
  joinToken,
}) => {
  const form = useAuthForms({ isOpen, onClose, initialView, onAuthSuccess });
  const { view } = form;

  // the forms differ in height, so the modal glides between them
  const step = view.tab === 'login' ? 1 : view.step;
  const bodyRef = useHeightMorph<HTMLDivElement>(
    [isOpen, view.tab, step, form.signupsFull, form.emailSent].join(),
  );

  const headerCopy = (() => {
    if (view.tab === 'login')
      return { title: 'Welcome back', subtitle: 'Sign in to sync your rankings across devices.' };
    if (view.tab === 'reset' && view.step === 2)
      return { title: 'Set a new password', subtitle: 'Almost done — pick a strong password.' };
    if (view.tab === 'reset')
      return { title: 'Reset your password', subtitle: "We'll email you a secure link." };
    if (view.tab === 'register' && form.signupsFull)
      return { title: 'Create an account', subtitle: 'New sign-ups are paused for now.' };
    if (view.tab === 'register' && view.step === 2)
      return { title: 'Finish your account', subtitle: 'Set a password to complete sign-up.' };
    return {
      title: 'Create an account',
      subtitle: 'Save your rankings and share them with groups.',
    };
  })();

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-md p-0! overflow-hidden">
      <ModalHeader icon={faShieldHalved} title={headerCopy.title} subtitle={headerCopy.subtitle} />

      <div ref={bodyRef} className="px-6 py-5 space-y-4">
        {/* Tab switcher (only on step 1) */}
        {(view.tab === 'login' ||
          (view.tab === 'reset' && view.step !== 2) ||
          (view.tab === 'register' && view.step !== 2)) && (
          <SegmentedControl
            ariaLabel="Account"
            value={view.tab}
            onChange={form.switchTab}
            className="flex items-center gap-1 p-1 rounded-lg bg-(--er-surface-primary) ring-1 ring-inset ring-white/5"
            thumbClassName={tabThumb}
            optionClassName={tabBtn}
            options={[
              {
                value: 'login',
                label: (
                  <>
                    <FontAwesomeIcon icon={faRightToBracket} className="text-2xs" />
                    Sign In
                  </>
                ),
              },
              {
                value: 'reset',
                label: (
                  <>
                    <FontAwesomeIcon icon={faKey} className="text-2xs" />
                    Reset
                  </>
                ),
              },
              {
                value: 'register',
                label: (
                  <>
                    <FontAwesomeIcon icon={faUserPlus} className="text-2xs" />
                    Register
                  </>
                ),
              },
            ]}
          />
        )}

        {/* Step 2 back button */}
        {((view.tab === 'reset' && view.step === 2) ||
          (view.tab === 'register' && view.step === 2)) && (
          <button
            type="button"
            onClick={() => form.switchTab('login')}
            className="inline-flex items-center gap-1.5 text-xs text-(--er-text-subtle) hover:text-(--er-text-primary) transition-colors"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="text-2xs" />
            Back to sign in
          </button>
        )}

        {view.tab === 'login' && (
          <LoginForm
            email={form.email}
            setEmail={form.setEmail}
            password={form.password}
            setPassword={form.setPassword}
            authError={form.authError}
            loading={form.loading}
            onSubmit={form.handleLogin}
            switchTab={form.switchTab}
          />
        )}

        {view.tab === 'reset' && view.step !== 2 && (
          <ResetInitiateForm
            email={form.email}
            setEmail={form.setEmail}
            emailSent={form.emailSent}
            authError={form.authError}
            loading={form.loading}
            onSubmit={form.handleResetInitiate}
          />
        )}

        {view.tab === 'reset' && view.step === 2 && (
          <ResetCompleteForm
            password={form.password}
            setPassword={form.setPassword}
            confirmPassword={form.confirmPassword}
            setConfirmPassword={form.setConfirmPassword}
            authError={form.authError}
            loading={form.loading}
            onSubmit={form.handleResetComplete}
          />
        )}

        {view.tab === 'register' && view.step !== 2 && (
          <RegisterInitiateForm
            email={form.email}
            setEmail={form.setEmail}
            signupsFull={form.signupsFull}
            emailSent={form.emailSent}
            authError={form.authError}
            loading={form.loading}
            onSubmit={form.handleRegisterInitiate}
          />
        )}

        {(view.tab === 'login' ||
          (view.tab === 'register' && view.step !== 2 && !form.signupsFull && !form.emailSent)) && (
          <GoogleSignIn onCredential={form.handleGoogle} joinToken={joinToken} />
        )}

        {view.tab === 'login' && (
          <p className="text-center text-xs text-(--er-text-subtle)">
            New here?{' '}
            <button
              type="button"
              onClick={() => form.switchTab('register')}
              className="font-medium text-(--er-text-primary) hover:underline"
            >
              Create an account
            </button>
          </p>
        )}

        {view.tab === 'register' && view.step === 2 && (
          <RegisterCompleteForm
            signupsFull={form.signupsFull}
            password={form.password}
            setPassword={form.setPassword}
            confirmPassword={form.confirmPassword}
            setConfirmPassword={form.setConfirmPassword}
            authError={form.authError}
            loading={form.loading}
            onSubmit={form.handleRegisterComplete}
          />
        )}
      </div>
    </Modal>
  );
};

export default AuthModal;
