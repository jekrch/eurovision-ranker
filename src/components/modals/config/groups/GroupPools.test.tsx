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

describe('predicting the qualifiers of a semi-final', () => {
  const inSemi = entries.map((e) => ({ ...e, contestant: { semiFinal: 1 } }));

  it('asks for ten countries in no particular order', async () => {
    fetchEntries.mockResolvedValue(inSemi);
    await showPool(pool({ round: 'sf1', my_picks: topTen }));
    expect(screen.getByText('Your qualifiers (10 of 10)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Move Country/ })).toBeNull();
  });

  it('gives a removed country back to choose from', async () => {
    fetchEntries.mockResolvedValue(inSemi);
    await showPool(pool({ round: 'sf1', my_picks: topTen }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Country 01' }));
    expect(screen.getByText('Your qualifiers (9 of 10)')).toBeTruthy();
    fireEvent.click(screen.getByText('Country 01'));
    expect(screen.getByText('Your qualifiers (10 of 10)')).toBeTruthy();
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

  it('names a predictor who has since left the group', async () => {
    const left = [
      { user_id: 'u8', username: 'loreen', picks: topTen, submitted_at: '' },
      { user_id: 'u9', picks: topTen, submitted_at: '' },
    ];
    api.listPoolEntries.mockResolvedValue({ locked: true, entries: left });
    await showPool(pool({ locked: true }));
    expect(screen.getByText('loreen')).toBeTruthy();
    expect(screen.getByText('Member')).toBeTruthy();
  });

  it('says so when nobody predicted', async () => {
    api.listPoolEntries.mockResolvedValue({ locked: true, entries: null });
    await showPool(pool({ locked: true }));
    expect(screen.getByText('Nobody predicted this one.')).toBeTruthy();
  });

  it("says so when the predictions or the entries can't be loaded", async () => {
    fetchEntries.mockRejectedValue(new Error('offline'));
    api.listPoolEntries.mockRejectedValue(new Error('offline'));
    await showPool(pool({ locked: true }));
    expect(screen.getByText("Couldn't load the year's entries.")).toBeTruthy();
    expect(toast.error).toHaveBeenCalled();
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

  it('keeps the new time on screen when moving the lock fails', async () => {
    actions.moveLock.mockResolvedValueOnce(false);
    await showPool(pool(), true);
    fireEvent.click(screen.getByRole('button', { name: /Move lock time/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    await act(async () => {});
    expect(screen.getByLabelText('New lock time')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('New lock time')).toBeNull();
  });

  it('checks the pool again once its lock time passes', async () => {
    vi.useFakeTimers();
    try {
      await showPool(pool({ locks_at: new Date(Date.now() + 60_000).toISOString() }));
      act(() => void vi.advanceTimersByTime(59_000));
      expect(actions.refresh).not.toHaveBeenCalled();
      act(() => void vi.advanceTimersByTime(3_000));
      expect(actions.refresh).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stays open when the pool could not be created', async () => {
    const onClose = vi.fn();
    render(<NewPoolSheet onCreate={async () => false} onClose={onClose} />);
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'Open pool' }));
    await act(async () => {});
    expect(onClose).not.toHaveBeenCalled();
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

describe('the list of pools', () => {
  const props = { loading: false, isOwner: false, onOpen: vi.fn(), onNew: vi.fn() };

  it('shows where each pool stands and opens the one tapped', () => {
    const open = pool({ submitted: ['u2'] });
    const locked = pool({ id: 'p2', round: 'sf1', locked: true, submitted: ['u1', 'u2'] });
    render(<GroupPoolsSection {...props} pools={[open, locked]} />);
    const [first, second] = screen.getAllByRole('button');
    expect(first!.textContent).toMatch(/Locks in .+ · 1 predicted · you haven't yet$/);
    expect(second!.textContent).toMatch(/Locked · 2 predicted$/);
    fireEvent.click(second!);
    expect(props.onOpen).toHaveBeenCalledWith(locked);
  });

  it("doesn't nag a member who has predicted, and says when a lock is due", () => {
    render(
      <GroupPoolsSection
        {...props}
        pools={[pool({ my_picks: topTen, locks_at: '2020-01-01T00:00:00Z' })]}
      />,
    );
    expect(screen.getByRole('button').textContent).toMatch(/Locking now · 0 predicted$/);
  });

  it('says it is loading until the pools arrive', () => {
    render(<GroupPoolsSection {...props} pools={undefined} loading />);
    expect(screen.getByText('Loading…')).toBeTruthy();
  });
});

describe('useGroupPools', () => {
  it.each([
    ['create', 'createPool', 'Pool opened.'],
    ['moveLock', 'movePoolLock', 'Lock time moved.'],
    ['remove', 'deletePool', 'Pool deleted.'],
  ] as const)('confirms %s and reads the pools again', async (action, call, message) => {
    api[call].mockResolvedValue(undefined);
    const { result } = renderHook(() => useGroupPools('g1'));
    await act(async () => {});
    let ok = false;
    await act(async () => {
      if (action === 'create') {
        ok = await result.current.create({
          contest: 'esc',
          year: 2026,
          round: 'f',
          locks_at: '2099-05-15T19:00:00Z',
        });
      } else if (action === 'moveLock') {
        ok = await result.current.moveLock('p1', '2099-05-15T19:00:00Z');
      } else ok = await result.current.remove('p1');
    });
    expect(ok).toBe(true);
    expect(toast.success).toHaveBeenCalledWith(message);
    expect(api.listPools).toHaveBeenCalledTimes(2);
  });

  it('reports a list that cannot be loaded, and treats none as empty', async () => {
    api.listPools.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null);
    const { result } = renderHook(() => useGroupPools('g1'));
    await act(async () => {});
    expect(toast.error).toHaveBeenCalled();
    expect(result.current.pools).toBeUndefined();
    await act(async () => result.current.refresh());
    expect(result.current.pools).toEqual([]);
  });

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
