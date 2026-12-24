import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { WORLD_IDS, type WorldId } from '../../src/worlds/registry';

const PAGES = [
  '/',
  '/about',
  '/privacy',
  '/work/smart-hydro',
  '/work/odyssey',
  '/work/beautiful-you',
  '/work/wishwreath',
  '/work/stride',
  '/does-not-exist',
];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

async function scan(page: Page, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(TAGS);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

async function prepare(page: Page, theme: WorldId) {
  await page.addInitScript((t) => {
    try {
      localStorage.setItem('theme', t);
    } catch {
      /* ignore */
    }
  }, theme);
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

for (const theme of WORLD_IDS) {
  test(`axe: every page, ${theme}`, async ({ page }) => {
    test.setTimeout(120_000);
    await prepare(page, theme);
    const problems: string[] = [];
    for (const path of PAGES) {
      await page.goto(path);
      problems.push(...(await scan(page)).map((p) => `${path} — ${p}`));
    }
    expect(problems).toEqual([]);
  });

  test(`axe: lightbox open, ${theme}`, async ({ page }) => {
    await prepare(page, theme);
    await page.goto('/');
    await page.locator('.waypoint[data-slug="odyssey"]').click();
    await expect(page.locator('dialog#project-lightbox')).toHaveAttribute('open', '');
    expect(await scan(page, 'dialog#project-lightbox')).toEqual([]);
  });
}
