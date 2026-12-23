import { AuthUser, GroupMember } from '../api/types';

/**
 * What to call each member, by user id: "You", their username, or "Member 3"
 * for someone who hasn't set one, so that two of them can be told apart.
 */
export function memberLabels(
  members: GroupMember[] | undefined,
  user: AuthUser | null,
): Map<string, string> {
  return new Map(
    (members ?? []).map((m, i) => [
      m.user_id,
      m.user_id === user?.id ? 'You' : m.username || `Member ${i + 1}`,
    ]),
  );
}
