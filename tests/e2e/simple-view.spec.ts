import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

// Simple view (F6) was removed on 2026-12-09. These tests keep it from coming back.

test('no Simple view button on any page', async ({ page }) => {
  for (const path of ['/', '/work/odyssey', '/about']) {
    await gotoClean(page, path);
    await expect(page.getByRole('button', { name: /simple view/i })).toHaveCount(0);
  }
});

test('?simple=1 and a stored view preference change nothing', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('view', 'simple');
    } catch {
      /* ignore */
    }
  });
  await page.goto('/?simple=1');
  await expect(page.locator('html')).not.toHaveAttribute('data-view', /.*/);
});

test('cards still open the lightbox with ?simple=1 in the URL', async ({ page }) => {
  await gotoClean(page, '/?simple=1');
  await page.locator('.waypoint[data-slug="smart-hydro"]').click();
  await expect(page.locator('dialog#project-lightbox')).toHaveAttribute('open', '');
});
