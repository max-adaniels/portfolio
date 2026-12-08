import { expect, test, type Page } from '@playwright/test';
import { gotoClean } from './helpers';

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

async function expectFullyDrawn(page: Page) {
  const path = page.locator('.route-line path');
  await expect(path).toHaveCount(1);
  const offset = await path.evaluate((el) => getComputedStyle(el).strokeDashoffset);
  expect(offset).toBe('0px');
  const fills = await page
    .locator('.waypoint-dot')
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor));
  expect(fills).toHaveLength(5);
  for (const f of fills) expect(f).not.toBe(TRANSPARENT);
}

test('line is decorative', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.locator('#work svg.route-line')).toHaveAttribute('aria-hidden', 'true');
});

test('reduced motion shows the full line', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoClean(page, '/');
  await expect(page.locator('html')).not.toHaveAttribute('data-route-animate', /.*/);
  await expectFullyDrawn(page);
});

test('no JS shows the full line', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  await expectFullyDrawn(page);
  await ctx.close();
});

test('dots fill as the route reaches them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoClean(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-route-animate', /css|fallback/);
  const last = page.locator('.waypoint-dot').last();
  await page.locator('.waypoint').last().scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 400);
  await expect
    .poll(() => last.evaluate((e) => getComputedStyle(e).backgroundColor))
    .not.toBe(TRANSPARENT);
});

test('fallback fills dots on scroll when view timelines are unsupported', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const original = CSS.supports.bind(CSS);
    CSS.supports = ((...args: [string, string?]) =>
      String(args[0]).includes('animation-timeline')
        ? false
        : original(...(args as [string]))) as typeof CSS.supports;
  });
  await gotoClean(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-route-animate', 'fallback');
  const last = page.locator('.waypoint-dot').last();
  await expect(last).not.toHaveClass(/is-reached/);
  await page.locator('.waypoint').last().scrollIntoViewIfNeeded();
  await expect(last).toHaveClass(/is-reached/);
});
