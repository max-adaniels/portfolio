import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

test('Odyssey shows the argument with three verdicts in order', async ({ page }) => {
  await gotoClean(page, '/work/odyssey');
  const aside = page.locator('aside#the-argument');
  await expect(aside).toHaveAttribute('aria-labelledby', 'arg-title');
  await expect(aside.locator('#arg-title')).toHaveText(/the argument/i);
  const rows = aside.locator('.arg-row');
  await expect(rows).toHaveCount(3);
  await expect(rows.locator('.arg-topic')).toHaveText(['Icon', 'Colour', 'Type']);
  await expect(rows.locator('.arg-verdict')).toHaveText(['Conceded', 'Won', 'Blended']);
  await expect(rows.first()).toContainText('Mine');
  await expect(rows.first()).toContainText('Theirs');
  await expect(rows.first()).toContainText('Final');
});

test('no argument on other projects', async ({ page }) => {
  await gotoClean(page, '/work/stride');
  await expect(page.locator('#the-argument')).toHaveCount(0);
});

test('the #the-argument link lands on the aside', async ({ page }) => {
  await gotoClean(page, '/work/odyssey#the-argument');
  await expect(page.locator('#the-argument')).toBeInViewport();
});
