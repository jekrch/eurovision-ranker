// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AuthUser, Group, GroupMember, SharedRanking } from '../../../../utilities/api/types';
import GroupMembersSection from './GroupMembersSection';
import GroupSharedRankingsSection from './GroupSharedRankingsSection';

const me: AuthUser = { id: 'u1', email: 'me@example.com' };

const member = (user_id: string, username?: string): GroupMember => ({
  user_id,
  username,
  role: user_id === 'u1' ? 'owner' : 'member',
  joined_at: '2026-01-01',
});

const group = (members?: GroupMember[]): Group => ({
  id: 'g1',
  name: 'Group',
  owner_id: 'u1',
  created_at: '2026-01-01',
  role: 'owner',
  member_count: members?.length ?? 0,
  members,
});

describe('GroupMembersSection', () => {
  it("shows other members' usernames and never an email", () => {
    render(
      <GroupMembersSection
        detail={group([member('u1'), member('u2', 'sigrit'), member('u3')])}
        user={me}
      />,
    );
    expect(screen.getByText('sigrit')).toBeTruthy();
    // u3 has no username: a placeholder, not an address.
    expect(screen.getByText('No username')).toBeTruthy();
    // Your own row falls back to your own email, which you already know.
    expect(screen.getByText('me@example.com')).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
  });

  it('prefers a username you just set over the stale member row', () => {
    render(
      <GroupMembersSection detail={group([member('u1')])} user={{ ...me, username: 'fresh' }} />,
    );
    expect(screen.getByText('fresh')).toBeTruthy();
    expect(screen.queryByText('me@example.com')).toBeNull();
  });

  it('lets the owner act on the other members but not on themselves', () => {
    const onRemove = vi.fn();
    const onMakeOwner = vi.fn();
    render(
      <GroupMembersSection
        detail={group([member('u1'), member('u2', 'sigrit')])}
        user={me}
        onRemove={onRemove}
        onMakeOwner={onMakeOwner}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Remove sigrit from the group' }));
    fireEvent.click(screen.getByRole('button', { name: 'Make sigrit the owner' }));
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'u2' }));
    expect(onMakeOwner).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'u2' }));
  });

  it('shows a loading state before members arrive', () => {
    render(<GroupMembersSection detail={group()} user={null} />);
    expect(screen.getByText('Loading…')).toBeTruthy();
  });
});

const shared = (user_id: string, owner_username?: string, extra: Partial<SharedRanking> = {}) =>
  ({
    ranking_id: `r-${user_id}`,
    user_id,
    name: `Ranking ${user_id}`,
    ranking: 'r=abc',
    owner_username,
    shared_at: '',
    ...extra,
  }) as SharedRanking;

const renderShared = (rankings: SharedRanking[]) => {
  const onConfirmUnshare = vi.fn();
  render(
    <GroupSharedRankingsSection
      sharedRankings={rankings}
      loadingShares={false}
      user={me}
      onRefresh={() => {}}
      onOpen={() => {}}
      onConfirmUnshare={onConfirmUnshare}
    />,
  );
  return { onConfirmUnshare };
};

describe('GroupSharedRankingsSection', () => {
  it('labels each ranking by its owner without exposing emails', () => {
    renderShared([shared('u1'), shared('u2', 'sigrit'), shared('u3')]);
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getByText('sigrit')).toBeTruthy();
    expect(screen.getByText('Member')).toBeTruthy();
  });

  it('only offers to unshare your own rankings', () => {
    const { onConfirmUnshare } = renderShared([shared('u1'), shared('u2', 'sigrit')]);
    const buttons = screen.getAllByRole('button', { name: /unshare/i });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(onConfirmUnshare).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'u1' }));
  });

  it('says when nothing is shared yet', () => {
    renderShared([]);
    expect(screen.getByText(/Nothing shared yet/)).toBeTruthy();
  });
});
