// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CountryContestant } from '../../../../data/CountryContestant';
import { Group, SharedRanking } from '../../../../utilities/api/types';
import GroupResultsView from './GroupResultsView';

const { fetchEntries, saveImage } = vi.hoisted(() => ({
  fetchEntries: vi.fn(),
  saveImage: vi.fn(),
}));
vi.mock('../../../../utilities/groups/groupResultsImage', () => ({
  downloadGroupResultsImage: saveImage,
}));
vi.mock('../../../../utilities/ContestantRepository', () => ({
  fetchCountryContestantsByYear: fetchEntries,
}));

const names = { a: 'Albania', b: 'Armenia', c: 'Bulgaria' };
const entries = Object.entries(names).map(
  ([id, name], i) =>
    ({
      id,
      country: { id, name, key: id + id, icon: '' },
      contestant: { song: `Song ${id}`, finalsRank: i + 1 },
    }) as CountryContestant,
);

const group: Group = {
  id: 'g1',
  name: 'Group',
  owner_id: 'u1',
  created_at: '',
  role: 'owner',
  member_count: 2,
  members: [
    { user_id: 'u1', role: 'owner', joined_at: '' },
    { user_id: 'u2', username: 'sigrit', role: 'member', joined_at: '' },
  ],
};

const shared = (user_id: string, ranking: string, name: string) =>
  ({
    ranking_id: name,
    user_id,
    name,
    year: 2026,
    ranking,
    shared_at: '2026-05-01',
  }) as SharedRanking;

const votes = [shared('u1', '?r=bac', 'Mine'), shared('u2', '?r=bca', 'Hers')];

const show = async (rankings: SharedRanking[]) => {
  render(
    <GroupResultsView
      detail={group}
      user={{ id: 'u1', email: 'me@example.com' }}
      sharedRankings={rankings}
    />,
  );
  await act(async () => {});
};

beforeEach(() => {
  fetchEntries.mockResolvedValue(entries);
});
afterEach(() => vi.useRealTimers());

describe('GroupResultsView', () => {
  it("adds the members' rankings up and compares the favourite with the real result", async () => {
    await show(votes);
    const rows = within(screen.getAllByRole('list')[0]!).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([
      '1ArmeniaSong b · 2nd in the final24',
      '2AlbaniaSong a · 1st in the final18',
      '3BulgariaSong c · 3rd in the final18',
    ]);
    expect(screen.getByText('Armenia, 2nd in the final')).toBeTruthy();
    expect(screen.getByText('2 members voted')).toBeTruthy();
    expect(screen.getByText(/^You and sigrit, \d+%$/)).toBeTruthy();
    // whose ranking counted, by name
    expect(screen.getByText('Mine')).toBeTruthy();
    expect(screen.getByText('sigrit')).toBeTruthy();
  });

  it('switches to the average place', async () => {
    await show(votes);
    fireEvent.click(screen.getByRole('button', { name: 'Average place' }));
    const rows = within(screen.getAllByRole('list')[0]!).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent!.slice(-3))).toEqual(['1.0', '2.5', '2.5']);
  });

  it('reads the votes out in steps and ends on a winner', async () => {
    await show(votes);
    fireEvent.click(screen.getByRole('button', { name: /Reveal the votes/ }));
    expect(screen.getByText('2 votes to come')).toBeTruthy();

    const next = () => fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    next();
    expect(screen.getByText('You give 1 to 8 and 10 points')).toBeTruthy();
    next();
    expect(screen.getByText('You give 12 points to Armenia!')).toBeTruthy();
    next();
    expect(screen.getByText('sigrit gives 1 to 8 and 10 points')).toBeTruthy();
    next();
    expect(screen.getByText('Armenia wins!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Next/ })).toBeNull();
  });

  it('plays the reveal through by itself', async () => {
    vi.useFakeTimers();
    await show(votes);
    fireEvent.click(screen.getByRole('button', { name: /Reveal the votes/ }));
    fireEvent.click(screen.getByRole('button', { name: /Play/ }));
    for (let i = 0; i < 4; i++) act(() => void vi.advanceTimersByTime(3000));
    expect(screen.getByText('Armenia wins!')).toBeTruthy();
  });

  it('has no reveal for a single vote', async () => {
    await show([votes[0]!]);
    expect(screen.getByText('1 member voted')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reveal the votes/ })).toBeNull();
  });

  it('saves an image of the scoreboard on screen', async () => {
    await show(votes);
    fireEvent.click(screen.getByRole('button', { name: /Save image/ }));
    expect(saveImage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groupName: 'Group',
        subtitle: expect.stringMatching(/2026 · 2 members voted$/),
        rows: expect.arrayContaining([
          { countryKey: 'bb', country: 'Armenia', detail: 'Song b', value: '24' },
        ]),
      }),
      '2026',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Average place' }));
    fireEvent.click(screen.getByRole('button', { name: /Save image/ }));
    const [image] = saveImage.mock.lastCall!;
    expect(image.subtitle).toMatch(/average place$/);
    expect(image.rows[0].value).toBe('1.0');
  });

  it('leaves the real result out until the contest has one', async () => {
    fetchEntries.mockResolvedValue(
      entries.map((e) => ({ ...e, contestant: { song: e.contestant!.song } })),
    );
    await show(votes);
    expect(screen.queryByText(/in the final/)).toBeNull();
  });

  it('shows the least alike pair once three members have voted', async () => {
    await show([...votes, shared('u3', '?r=acb', '')]);
    expect(screen.getByText('Least alike')).toBeTruthy();
    // no longer in the group's member list, with an unnamed ranking
    expect(screen.getByText('Member')).toBeTruthy();
    expect(screen.getByText('Untitled')).toBeTruthy();
  });

  it('says how to get results when nothing is shared', async () => {
    await show([]);
    expect(screen.getByText(/No results yet/)).toBeTruthy();
  });

  it("says so when the year's entries can't be loaded", async () => {
    fetchEntries.mockRejectedValue(new Error('offline'));
    await show(votes);
    expect(screen.getByText("Couldn't load the year's entries.")).toBeTruthy();
  });
});
