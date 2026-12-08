import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

test('keyboard moves the handle', async ({ page }) => {
  await gotoClean(page, '/work/beautiful-you');
  const handle = page.getByRole('slider', { name: 'Compare old and new site' });
  await expect(handle).toHaveAttribute('aria-valuenow', '50');
  await handle.focus();
  await page.keyboard.press('End');
  await expect(handle).toHaveAttribute('aria-valuenow', '100');
  await expect(handle).toHaveAttribute('aria-valuetext', '100% showing the new site');
  await page.keyboard.press('ArrowLeft');
  await expect(handle).toHaveAttribute('aria-valuenow', '95');
  await page.keyboard.press('Home');
  await expect(handle).toHaveAttribute('aria-valuenow', '0');
});

test('dragging to the middle sets about 50', async ({ page }) => {
  await gotoClean(page, '/work/beautiful-you');
  const stage = page.locator('.ba-stage');
  const handle = page.getByRole('slider', { name: 'Compare old and new site' });
  await handle.focus();
  await page.keyboard.press('Home');
  await stage.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  // Measure after focus and scroll, so the box matches what the mouse will hit.
  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const value = Number(await handle.getAttribute('aria-valuenow'));
  expect(value).toBeGreaterThanOrEqual(45);
  expect(value).toBeLessThanOrEqual(55);
});

test('without JS the pair is two stacked figures', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/work/beautiful-you');
  await expect(page.getByRole('slider')).toHaveCount(0);
  const captions = page.locator('.before-after figcaption');
  await expect(captions).toHaveText(['Before', 'After']);
  await ctx.close();
});

test('Simple view stacks the pair', async ({ page }) => {
  await gotoClean(page, '/work/beautiful-you?simple=1');
  await expect(page.getByRole('slider')).toBeHidden();
  await expect(page.locator('.before-after figcaption')).toHaveText(['Before', 'After']);
  await expect(page.locator('.before-after figure').first()).toBeVisible();
});

test('no slider on other projects', async ({ page }) => {
  await gotoClean(page, '/work/stride');
  await expect(page.locator('.before-after')).toHaveCount(0);
});
