import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

test('home has the name heading', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.getByRole('heading', { level: 1, name: 'Max Daniels' })).toBeVisible();
});
