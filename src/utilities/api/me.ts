import { request } from './client';
import { AuthUser } from './types';

export function getMe(): Promise<AuthUser> {
  return request<AuthUser>({ method: 'GET', path: '/api/me' });
}

export function updateUsername(username: string): Promise<AuthUser> {
  return request<AuthUser>({
    method: 'PATCH',
    path: '/api/me',
    body: { username },
  });
}

/** Deletes the signed-in account. The email repeats the account's own, as a confirmation. */
export function deleteAccount(email: string): Promise<{ message: string }> {
  return request<{ message: string }>({ method: 'DELETE', path: '/api/me', body: { email } });
}
