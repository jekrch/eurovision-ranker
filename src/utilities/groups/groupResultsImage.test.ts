// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadGroupResultsImage } from './groupResultsImage';

const { toast, loadFlagImage } = vi.hoisted(() => ({
  toast: { loading: vi.fn(() => 't1'), success: vi.fn(), error: vi.fn() },
  loadFlagImage: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ toast }));
vi.mock('../canvas/canvasAssets', () => ({ loadFlagImage }));

const image = {
  groupName: "Åse's Party!",
  subtitle: 'Eurovision 2026 · 2 members voted',
  rows: [
    { countryKey: 'se', country: 'Sweden', detail: 'Artist · Song', value: '24' },
    { countryKey: 'no', country: 'Norway', detail: 'Artist · Song', value: '18' },
  ],
};

let drawn: string[];
let downloads: string[];
let blob: Blob | null;

beforeEach(() => {
  vi.clearAllMocks();
  drawn = [];
  downloads = [];
  blob = new Blob(['png']);
  // Sweden's flag loads and Norway's doesn't
  loadFlagImage.mockImplementation(async (key: string) => (key === 'se' ? {} : null));
  const noop = () => {};
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, name) => {
      if (name === 'fillText') return (text: string) => drawn.push(text);
      if (name === 'drawImage') return () => drawn.push('[flag]');
      if (name === 'measureText') return (text: string) => ({ width: text.length });
      if (name === 'createRadialGradient') return () => ({ addColorStop: noop });
      return target[String(name)] ?? noop;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(blob));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  URL.createObjectURL = vi.fn(() => 'blob:results');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('the group results image', () => {
  it('lists the scoreboard and downloads under the group and year', async () => {
    await downloadGroupResultsImage(image, '2026');
    expect(drawn).toEqual(
      expect.arrayContaining([image.groupName, image.subtitle, '1', 'Sweden', '24', 'Norway']),
    );
    // a flag that won't load doesn't stop the image
    expect(drawn.filter((d) => d === '[flag]')).toHaveLength(1);
    expect(downloads).toEqual(['se-s-party-results-2026.png']);
    expect(toast.success).toHaveBeenCalled();
  });

  it('has a file name for a group whose name has no plain letters', async () => {
    await downloadGroupResultsImage({ ...image, groupName: '★★★' }, '2026');
    expect(downloads).toEqual(['group-results-2026.png']);
  });

  it('says so when the browser cannot make the image', async () => {
    blob = null;
    await downloadGroupResultsImage(image, '2026');
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
    await downloadGroupResultsImage(image, '2026');
    expect(toast.error).toHaveBeenCalledTimes(2);
    expect(downloads).toEqual([]);
  });
});
