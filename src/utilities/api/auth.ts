import { request } from './client';
import { AuthResponse } from './types';

export interface InitiateRegisterPayload {
  email: string;
}

export interface CompleteRegisterPayload {
  token: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface InitiatePasswordResetPayload {
  email: string;
}

export interface CompletePasswordResetPayload {
  token: string;
  password: string;
}

export interface SignupStatus {
  open: boolean;
  message?: string;
}

// whether new accounts can register; false once the sign-up cap is reached
export function registerStatus(): Promise<SignupStatus> {
  return request<SignupStatus>({
    method: 'GET',
    path: '/auth/register/status',
    auth: false,
  });
}

export function registerInitiate(payload: InitiateRegisterPayload): Promise<void> {
  return request<void>({
    method: 'POST',
    path: '/auth/register/initiate',
    body: payload,
    auth: false,
    isAuthEndpoint: true,
  });
}

export function registerComplete(payload: CompleteRegisterPayload): Promise<AuthResponse> {
  return request<AuthResponse>({
    method: 'POST',
    path: '/auth/register/complete',
    body: payload,
    auth: false,
    isAuthEndpoint: true,
  });
}

export function login(payload: LoginPayload): Promise<AuthResponse> {
  return request<AuthResponse>({
    method: 'POST',
    path: '/auth/login',
    body: payload,
    auth: false,
    isAuthEndpoint: true,
  });
}

// signs in with the ID token from Google's button, registering if need be
export function loginWithGoogle(credential: string): Promise<AuthResponse> {
  return request<AuthResponse>({
    method: 'POST',
    path: '/auth/google',
    body: { credential },
    auth: false,
    isAuthEndpoint: true,
  });
}

export function passwordResetInitiate(payload: InitiatePasswordResetPayload): Promise<void> {
  return request<void>({
    method: 'POST',
    path: '/auth/password/reset',
    body: payload,
    auth: false,
    isAuthEndpoint: true,
  });
}

export function passwordResetComplete(
  payload: CompletePasswordResetPayload,
): Promise<AuthResponse> {
  return request<AuthResponse>({
    method: 'POST',
    path: '/auth/password/complete',
    body: payload,
    auth: false,
    isAuthEndpoint: true,
  });
}
