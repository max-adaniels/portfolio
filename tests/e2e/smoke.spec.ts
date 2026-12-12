import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

test('home heading is the job title, not the name the navbar already shows', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.getByRole('heading', { level: 1, name: 'Software engineer' })).toBeVisible();
  await expect(page.locator('.hero')).not.toContainText('Max Daniels');
  await expect(page.locator('.hero .what-i-do')).not.toContainText('Software engineer');
});
