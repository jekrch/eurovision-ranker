/**
 * Screenshot harness for visual review.
 *
 *   bun run shots [label]        (label defaults to "current")
 *
 * Runs under Node (24+ strips the types): Bun exits early with Playwright.
 *
 * Starts a Vite dev server, loads a fixed set of URL states in each review
 * theme at desktop and phone sizes, and writes PNGs to .shots/<label>/.
 * Capture a baseline before a UI change and compare the two folders after it.
 * CSS animations are frozen at their end state so runs are comparable.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

const label = process.argv[2] ?? 'current';
const outDir = path.resolve('.shots', label);

// Australia, Croatia, Bulgaria, Cyprus, Belgium, Albania, Armenia, Czechia,
// Austria, Azerbaijan (see src/data/Countries.ts for the ids)
const RANKING = 'ci.hj.gabk.d.e';

const THEMES = ['s', 'd', 'ab', 'pr'];
const VIEWPORTS = {
  desktop: { width: 1366, height: 860 },
  phone: { width: 390, height: 844 },
};

type State = {
  name: string;
  query: string;
  /** runs after load, before the screenshot */
  prepare?: (page: Page) => Promise<void>;
};

/** clicks the first locator that exists, so the harness works across UI versions */
async function clickFirst(page: Page, selectors: string[]) {
  for (const selector of selectors) {
    const target = page.locator(selector).first();
    if ((await target.count()) > 0 && (await target.isVisible())) {
      await target.click();
      return;
    }
  }
  throw new Error(`none of these matched: ${selectors.join(', ')}`);
}

const STATES: State[] = [
  {
    name: 'select-empty',
    query: '',
    prepare: async (page) => {
      const start = page.getByRole('button', { name: /get started/i });
      if (await start.isVisible().catch(() => false)) await start.click();
    },
  },
  { name: 'details', query: `r=${RANKING}` },
  {
    name: 'select',
    query: `r=${RANKING}`,
    prepare: (page) => clickFirst(page, ['[data-view-toggle="select"]', '.tour-step-11']),
  },
  {
    name: 'settings',
    query: `r=${RANKING}`,
    prepare: (page) => clickFirst(page, ['button[aria-label="Settings"]', '.configCog']),
  },
  {
    name: 'song',
    query: `r=${RANKING}`,
    prepare: (page) =>
      clickFirst(page, ['button[aria-label="Song info"]', 'div.cursor-pointer:has(svg title)']),
  },
];

async function main() {
  await mkdir(outDir, { recursive: true });
  // open: false overrides vite.config's server.open, so a run never opens a browser tab
  const server = await createServer({ server: { port: 0, open: false }, logLevel: 'error' });
  await server.listen();
  const base = server.resolvedUrls?.local[0];
  if (!base) throw new Error('vite did not report a local url');

  const browser = await chromium.launch();
  try {
    for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      for (const theme of THEMES) {
        for (const state of STATES) {
          const query = [state.query, `t=${theme}`].filter(Boolean).join('&');
          await page.goto(`${base}?${query}`, { waitUntil: 'networkidle' });
          await page.waitForTimeout(800);
          await state.prepare?.(page);
          await page.waitForTimeout(700);
          const file = path.join(outDir, `${state.name}-${theme}-${vpName}.png`);
          await page.screenshot({ path: file, animations: 'disabled' });
          console.log(path.relative(process.cwd(), file));
        }
      }
      await context.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
