import { toast } from 'react-hot-toast';

import { loadFlagImage } from '../canvas/canvasAssets';
import { roundRect, truncateText } from '../canvas/canvasPrimitives';
import { getCSSVariable } from '../canvas/canvasTheme';
import { downloadCanvas } from '../canvas/downloadCanvas';
import { logger } from '../logger';

export interface ResultsImageRow {
  countryKey: string;
  country: string;
  /** Artist and song. */
  detail: string;
  /** The points, or the average place. */
  value: string;
}

export interface ResultsImage {
  groupName: string;
  /** Such as "Eurovision 2026 · 6 members voted". */
  subtitle: string;
  rows: ResultsImageRow[];
}

const FONT = 'Arial, sans-serif';
const WIDTH = 700;
const MARGIN = 36;
const HEADER = 112;
const ROW = 44;
const FOOTER = 54;
const RATIO = 2;

export async function createGroupResultsCanvas({
  groupName,
  subtitle,
  rows,
}: ResultsImage): Promise<HTMLCanvasElement> {
  const height = HEADER + rows.length * ROW + FOOTER;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * RATIO;
  canvas.height = height * RATIO;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not supported');
  ctx.scale(RATIO, RATIO);

  const flags = await Promise.all(rows.map((r) => loadFlagImage(r.countryKey)));

  const background = getCSSVariable('--er-body-bg', '#0d0f1d');
  const glow = getCSSVariable('--er-ranked-bg-end', '#28315b');
  const accent = getCSSVariable('--er-interactive-primary', '#9e33ea');
  const textPrimary = getCSSVariable('--er-text-primary', '#e2e8f0');
  const textSubtle = getCSSVariable('--er-text-subtle', '#a7b9d2');

  const gradient = ctx.createRadialGradient(WIDTH, height, 0, WIDTH, height, height);
  gradient.addColorStop(0, glow);
  gradient.addColorStop(0.6, background);
  gradient.addColorStop(1, background);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, height);

  const titleFont = `bold 28px ${FONT}`;
  ctx.fillStyle = textPrimary;
  ctx.fillText(truncateText(ctx, groupName, WIDTH - MARGIN * 2, titleFont), MARGIN, 56);
  ctx.fillStyle = textSubtle;
  ctx.font = `500 15px ${FONT}`;
  ctx.fillText(subtitle, MARGIN, 82);

  ctx.textBaseline = 'middle';
  rows.forEach((row, i) => {
    const top = HEADER + i * ROW;
    const middle = top + (ROW - 6) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, MARGIN, top, WIDTH - MARGIN * 2, ROW - 6, 8, true, false);

    ctx.textAlign = 'right';
    ctx.fillStyle = i === 0 ? accent : textSubtle;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(String(i + 1), MARGIN + 34, middle);

    const flag = flags[i];
    if (flag) ctx.drawImage(flag, MARGIN + 48, middle - 10, 30, 20);

    ctx.textAlign = 'left';
    ctx.fillStyle = textPrimary;
    const countryFont = `bold 16px ${FONT}`;
    const country = truncateText(ctx, row.country, 190, countryFont);
    ctx.fillText(country, MARGIN + 92, middle);

    ctx.fillStyle = textSubtle;
    const detailFont = `14px ${FONT}`;
    ctx.fillText(truncateText(ctx, row.detail, 250, detailFont), MARGIN + 290, middle);

    ctx.textAlign = 'right';
    ctx.fillStyle = textPrimary;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(row.value, WIDTH - MARGIN - 16, middle);
  });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = textSubtle;
  ctx.font = `italic 13px ${FONT}`;
  ctx.fillText('eurovision-ranker.com', WIDTH / 2, height - 22);

  return canvas;
}

export async function downloadGroupResultsImage(image: ResultsImage, year: string): Promise<void> {
  const toastId = toast.loading('Creating the image...');
  try {
    const name = image.groupName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    await downloadCanvas(
      await createGroupResultsCanvas(image),
      `${name || 'group'}-results-${year}.png`,
    );
    toast.success('Results image downloaded!', { id: toastId });
  } catch (error) {
    logger.error('Error creating group results image:', error);
    toast.error('Failed to create the image.', { id: toastId });
  }
}
