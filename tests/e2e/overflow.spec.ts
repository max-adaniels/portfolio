import { expect, test, type Page } from '@playwright/test';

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
const SLUGS = ['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride'];

const scrollWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

test.use({ viewport: { width: 320, height: 640 } });

test('no sideways scroll at 320 px on any page', async ({ page }) => {
  const wide: string[] = [];
  for (const path of PAGES) {
    await page.goto(path);
    const w = await scrollWidth(page);
    if (w > 320) wide.push(`${path}: ${w}`);
  }
  expect(wide).toEqual([]);
});

test('no sideways scroll with each lightbox open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const slug of SLUGS) {
    await page.locator(`.waypoint[data-slug="${slug}"]`).evaluate((a: HTMLElement) => a.click());
    await expect(page.locator('dialog#project-lightbox')).toHaveAttribute('open', '');
    expect(await scrollWidth(page), slug).toBeLessThanOrEqual(320);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog#project-lightbox')).not.toHaveAttribute('open', '');
  }
});

test('long words in the lightbox still wrap', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.waypoint[data-slug="odyssey"]').evaluate((a: HTMLElement) => a.click());
  const dialog = page.locator('dialog#project-lightbox');
  await expect(dialog).toHaveAttribute('open', '');
  await page.evaluate(() => {
    const word = 'x'.repeat(40);
    const summary = `${'Lorem ipsum dolor sit amet. '.repeat(8)}${word}`.slice(0, 280);
    document.querySelector('.lb-summary')!.textContent = summary.padEnd(280, ' z');
    document.querySelector('#lb-title')!.textContent = 'T'.repeat(60);
  });
  expect(await scrollWidth(page)).toBeLessThanOrEqual(320);
  // A word that doesn't wrap spills out of its box without widening it, so compare the
  // text's scroll width with the box, and the panel's too (it may clip what spills).
  for (const sel of ['.lb-summary', '#lb-title', '.lb-panel']) {
    const spill = await dialog.locator(sel).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(spill, sel).toBeLessThanOrEqual(0);
  }
});
