export interface AuthUser {
  id: string;
  email: string;
  username?: string;
  created_at?: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface UserRanking {
  ranking_id: string;
  user_id?: string;
  name: string;
  description?: string;
  year?: number;
  ranking: string;
  public?: boolean;
  group_ids?: string[];
  created_at?: string;
  updated_at?: string;
  // Read-only author attribution, only present on single-ranking reads
  // (load-by-id). Absent when the author hasn't set a username.
  author_username?: string;
}

export interface CreateRankingPayload {
  name: string;
  description?: string;
  year?: number;
  ranking: string;
  public?: boolean;
  group_ids?: string[];
}

export interface UpdateRankingPayload {
  ranking_id: string;
  name?: string;
  description?: string;
  year?: number;
  ranking?: string;
  public?: boolean;
}

export type ApiErrorKind =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'signups_full'
  | 'rate_limited'
  | 'max_rankings'
  | 'not_found'
  | 'gone'
  | 'bad_request'
  | 'server'
  | 'unknown';

export type GroupRole = 'owner' | 'member';

export interface GroupMember {
  user_id: string;
  // Absent when the member hasn't set a username. Emails are never shared.
  username?: string;
  role: GroupRole;
  joined_at: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  image_url?: string;
  owner_id: string;
  created_at: string;
  updated_at?: string;
  role: GroupRole;
  member_count: number;
  members?: GroupMember[];
}

export interface GroupInvite {
  token: string;
  group_id: string;
  group_name?: string;
  created_by: string;
  status: 'pending' | 'accepted';
  expires_at: string;
  created_at: string;
  url?: string;
}

export interface GroupInvitePreview {
  group_id: string;
  group_name: string;
  description?: string;
  image_url?: string;
  member_count: number;
  expires_at: string;
  already_member: boolean;
}

export interface SharedRanking extends UserRanking {
  // Absent when the owner hasn't set a username.
  owner_username?: string;
  shared_at: string;
}

/** The show a prediction pool is about: the final or one of the semi-finals. */
export type PoolRound = 'f' | 'sf1' | 'sf2';

export interface Pool {
  id: string;
  group_id: string;
  contest: string;
  year: number;
  round: PoolRound;
  locks_at: string;
  created_at: string;
  /** Decided by the server's clock. */
  locked: boolean;
  /** Ids of the members who have predicted. */
  submitted: string[];
  /** Your own picks, as country keys with the best first. */
  my_picks?: string[];
}

export interface PoolEntry {
  user_id: string;
  username?: string;
  picks: string[];
  submitted_at: string;
}

export interface PoolEntries {
  locked: boolean;
  /** Only your own until the pool locks. */
  entries: PoolEntry[];
}

export interface CreatePoolPayload {
  contest: string;
  year: number;
  round: PoolRound;
  locks_at: string;
}

export interface CreateGroupPayload {
  name: string;
  description?: string;
  image_url?: string;
}

export interface UpdateGroupPayload {
  name: string;
  description?: string;
  image_url?: string;
}

export class ApiError extends Error {
  status: number;
  kind: ApiErrorKind;
  body: string;

  constructor(message: string, status: number, kind: ApiErrorKind, body: string = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
    this.body = body;
  }
}
