import { request } from './client';
import { CreatePoolPayload, Pool, PoolEntries } from './types';

const poolPath = (id: string) => `/api/pools/${encodeURIComponent(id)}`;
const groupPoolsPath = (groupId: string) => `/api/groups/${encodeURIComponent(groupId)}/pools`;

export function listPools(groupId: string): Promise<Pool[]> {
  return request<Pool[]>({ method: 'GET', path: groupPoolsPath(groupId) });
}

export function createPool(groupId: string, payload: CreatePoolPayload): Promise<Pool> {
  return request<Pool>({ method: 'POST', path: groupPoolsPath(groupId), body: payload });
}

export function movePoolLock(id: string, locksAt: string): Promise<{ message: string }> {
  return request<{ message: string }>({
    method: 'PATCH',
    path: poolPath(id),
    body: { locks_at: locksAt },
  });
}

export function deletePool(id: string): Promise<{ message: string }> {
  return request<{ message: string }>({ method: 'DELETE', path: poolPath(id) });
}

export function savePoolEntry(id: string, picks: string[]): Promise<{ message: string }> {
  return request<{ message: string }>({
    method: 'PUT',
    path: `${poolPath(id)}/entry`,
    body: { picks },
  });
}

export function listPoolEntries(id: string): Promise<PoolEntries> {
  return request<PoolEntries>({ method: 'GET', path: `${poolPath(id)}/entries` });
}
