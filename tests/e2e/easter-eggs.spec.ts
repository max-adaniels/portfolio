import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';
import { gotoClean } from './helpers';

const site = parse(readFileSync('src/content/site.yaml', 'utf8')) as {
  footerLines: string[];
  easterEggs: { copyrightTooltip: string; consoleMessage: string };
};

test('footer line is one of the lines in site.yaml', async ({ page }) => {
  await gotoClean(page, '/');
  const line = page.locator('.footer-line');
  await expect(line).toHaveAttribute('data-swapped', '');
  expect(site.footerLines).toContain((await line.innerText()).trim());
});

test('the © tooltip shows on focus', async ({ page }) => {
  await gotoClean(page, '/');
  const copy = page.locator('.footer-copy');
  await expect(copy).toHaveAttribute('title', site.easterEggs.copyrightTooltip);
  await copy.focus();
  const tip = page.getByRole('tooltip').filter({ hasText: site.easterEggs.copyrightTooltip });
  await expect(tip).toBeVisible();
});

test('console says hello once', async ({ page }) => {
  const messages: string[] = [];
  // One plain load: gotoClean loads twice.
  page.on('console', (m) => messages.push(m.text()));
  await page.goto('/');
  await page.waitForTimeout(300);
  expect(messages.filter((m) => m.includes(site.easterEggs.consoleMessage))).toHaveLength(1);
});

test('swapping the footer line does not shift layout', async ({ page }) => {
  // Hold the script back so the build-time line can be measured first.
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(/\/_astro\/.*\.js$/, async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  const line = page.locator('.footer-line');
  await line.waitFor();
  await expect(line).not.toHaveAttribute('data-swapped', '');
  const before = (await line.boundingBox())!.height;
  release();
  await expect(line).toHaveAttribute('data-swapped', '');
  const after = (await line.boundingBox())!.height;
  expect(after).toBe(before);
});
