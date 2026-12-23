// @vitest-environment jsdom
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CountryContestant } from '../../../../data/CountryContestant';
import { ApiError, Group, Pool } from '../../../../utilities/api/types';
import GroupPoolsSection from './GroupPoolsSection';
import NewPoolSheet from './NewPoolSheet';
import PoolView from './PoolView';
import { useGroupPools } from './useGroupPools';

const { api, fetchEntries, getContestInfo, toast } = vi.hoisted(() => ({
  api: {
    listPools: vi.fn(),
    createPool: vi.fn(),
    movePoolLock: vi.fn(),
    deletePool: vi.fn(),
    savePoolEntry: vi.fn(),
    listPoolEntries: vi.fn(),
  },
  fetchEntries: vi.fn(),
  getContestInfo: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock('react-hot-toast', () => ({ default: toast }));
vi.mock('../../../../utilities/api/pools', () => api);
vi.mock('../../../../utilities/ContestantRepository', () => ({
  fetchCountryContestantsByYear: fetchEntries,
}));
vi.mock('../../../../utilities/ContestInfoRepository', () => ({ getContestInfo }));

const entries = Array.from({ length: 12 }, (_, i) => {
  const n = String(i + 1).padStart(2, '0');
  return {
    id: `c${n}`,
    country: { id: `c${n}`, name: `Country ${n}`, key: `c${n}`, icon: '' },
    contestant: { finalsRank: i + 1 },
  } as CountryContestant;
});
const topTen = entries.slice(0, 10).map((e) => e.country.key);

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

const pool = (extra: Partial<Pool> = {}): Pool => ({
  id: 'p1',
  group_id: 'g1',
  contest: 'esc',
  year: 2026,
  round: 'f',
  locks_at: '2099-05-15T19:00:00Z',
  created_at: '',
  locked: false,
  submitted: [],
  ...extra,
});

const actions = {
  refresh: vi.fn(async () => {}),
  moveLock: vi.fn(async () => true),
  remove: vi.fn(async () => true),
  savePicks: vi.fn(async () => true),
};

const showPool = async (p: Pool, isOwner = false) => {
  render(
    <PoolView
      pool={p}
      detail={group}
      user={{ id: 'u1', email: 'me@example.com' }}
      isOwner={isOwner}
      actions={actions}
    />,
  );
  await act(async () => {});
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchEntries.mockResolvedValue(entries);
  getContestInfo.mockResolvedValue(new Map());
  api.listPools.mockResolvedValue([]);
});

describe('predicting', () => {
  it('takes ten countries in order and saves them', async () => {
    await showPool(pool());
    const save = () => screen.getByRole('button', { name: /Save prediction/ });
    for (const e of entries.slice(0, 9)) fireEvent.click(screen.getByText(e.country.name));
    expect((save() as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByText('Country 12'));

    fireEvent.click(screen.getByRole('button', { name: 'Move Country 02 up' }));
    fireEvent.click(save());
    await act(async () => {});

    expect(actions.savePicks).toHaveBeenCalledWith('p1', [
      'c02',
      'c01',
      ...topTen.slice(2, 9),
      'c12',
    ]);
  });

  it('opens on the prediction already made and only saves a change', async () => {
    await showPool(pool({ my_picks: topTen, submitted: ['u1'] }));
    expect((screen.getByRole('button', { name: 'Saved' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move Country 01 down' }));
    expect(
      (screen.getByRole('button', { name: 'Save changes' }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it('shows who has predicted without asking for their picks', async () => {
    await showPool(pool({ submitted: ['u2'] }));
    expect(screen.getByText('sigrit').parentElement!.querySelector('svg')).toBeTruthy();
    expect(screen.getByText('You').parentElement!.textContent).toContain('Not yet');
    expect(api.listPoolEntries).not.toHaveBeenCalled();
  });
});

describe('a locked pool', () => {
  const predictions = [
    { user_id: 'u1', picks: [...topTen].reverse(), submitted_at: '' },
    { user_id: 'u2', picks: topTen, submitted_at: '' },
  ];

  it('ranks the predictions against the result', async () => {
    api.listPoolEntries.mockResolvedValue({ locked: true, entries: predictions });
    await showPool(pool({ locked: true }));
    const [first, second] = [...document.querySelectorAll('summary')].map((s) => s.textContent);
    expect(first).toBe('1sigrit110');
    expect(second).toBe('2You50');
    expect(screen.queryByRole('button', { name: /Save/ })).toBeNull();
  });

  it('shows the predictions while the results are awaited', async () => {
    fetchEntries.mockResolvedValue(entries.map((e) => ({ ...e, contestant: {} })));
    api.listPoolEntries.mockResolvedValue({ locked: true, entries: predictions });
    await showPool(pool({ locked: true }));
    expect(screen.getByText(/Scores appear here once/)).toBeTruthy();
    expect(screen.getByText('sigrit')).toBeTruthy();
  });

  it('can be deleted but not moved', async () => {
    api.listPoolEntries.mockResolvedValue({ locked: true, entries: [] });
    await showPool(pool({ locked: true }), true);
    expect(screen.getByRole('button', { name: /Delete pool/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Move lock time/ })).toBeNull();
  });
});

describe('running a pool', () => {
  it('lets the owner move the lock time', async () => {
    await showPool(pool(), true);
    fireEvent.click(screen.getByRole('button', { name: /Move lock time/ }));
    fireEvent.change(screen.getByLabelText('New lock time'), {
      target: { value: '2099-05-16T20:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await act(async () => {});
    expect(actions.moveLock).toHaveBeenCalledWith('p1', new Date('2099-05-16T20:00').toISOString());
  });

  it('keeps the controls from other members', async () => {
    await showPool(pool());
    expect(screen.queryByRole('button', { name: /Delete pool|Move lock time/ })).toBeNull();
  });

  it('opens a pool that locks as its show starts', async () => {
    getContestInfo.mockResolvedValue(
      new Map([
        ['2026', { semiFinalDates: ['2099-05-11', '2099-05-13'], finalDate: '2099-05-15' }],
      ]),
    );
    const onCreate = vi.fn(async () => true);
    const onClose = vi.fn();
    render(<NewPoolSheet onCreate={onCreate} onClose={onClose} />);
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'Semi-final 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open pool' }));
    await act(async () => {});
    expect(onCreate).toHaveBeenCalledWith({
      contest: 'esc',
      year: 2026,
      round: 'sf2',
      locks_at: '2099-05-13T19:00:00.000Z',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('offers a new pool to the owner only', () => {
    const props = { pools: [], loading: false, onOpen: vi.fn(), onNew: vi.fn() };
    const { rerender } = render(<GroupPoolsSection {...props} isOwner={false} />);
    expect(screen.queryByRole('button', { name: /New pool/ })).toBeNull();
    rerender(<GroupPoolsSection {...props} isOwner />);
    expect(screen.getByRole('button', { name: /New pool/ })).toBeTruthy();
  });
});

describe('useGroupPools', () => {
  it('reads the pools again when saving finds that one has locked', async () => {
    api.listPools.mockResolvedValueOnce([pool()]).mockResolvedValue([pool({ locked: true })]);
    api.savePoolEntry.mockRejectedValue(
      new ApiError('conflict', 409, 'unknown', 'Predictions are locked'),
    );
    const { result } = renderHook(() => useGroupPools('g1'));
    await act(async () => {});
    let saved = true;
    await act(async () => {
      saved = await result.current.savePicks('p1', topTen);
    });
    expect(saved).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Predictions are locked');
    expect(result.current.pools![0]!.locked).toBe(true);
  });
});
