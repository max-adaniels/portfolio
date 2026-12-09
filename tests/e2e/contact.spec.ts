import { expect, test } from '@playwright/test';
import { cvExists } from '../../src/lib/cv';
import { gotoClean } from './helpers';

const emailOf = async (page: import('@playwright/test').Page) =>
  (await page.locator('#contact [data-copy]').getAttribute('data-copy'))!;

test('copy announces', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium-only in Playwright');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await gotoClean(page, '/');
  const email = await emailOf(page);
  // Located by the data hook: its accessible name changes to "Copied ✓".
  const button = page.locator('#contact button[data-copy]');
  await button.click();
  await expect(page.locator('#contact .copy-status')).toHaveText('Email copied');
  await expect(button).toHaveText('Copied ✓');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email);
  await expect(button).toHaveText('Copy', { timeout: 4000 });
});

test('copy fallback selects the address', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });
  await gotoClean(page, '/');
  const email = await emailOf(page);
  await page.locator('#contact').getByRole('button', { name: 'Copy' }).click();
  await expect(page.locator('#contact .copy-status')).toHaveText(/^Press (Ctrl|⌘)\+?C to copy$/);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(email);
});

test('mailto works without JS', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  const email = await emailOf(page);
  await expect(page.locator('#contact a[href^="mailto:"]')).toHaveAttribute(
    'href',
    `mailto:${email}`,
  );
  await expect(page.locator('#contact').getByRole('button', { name: 'Copy' })).toBeHidden();
  await ctx.close();
});

test('CV links (header and contact) appear exactly when the file exists', async ({ page }) => {
  await gotoClean(page, '/');
  const expected = cvExists('/max-daniels-cv.pdf') ? 2 : 0;
  await expect(page.locator('a[href="/max-daniels-cv.pdf"]')).toHaveCount(expected);
});

for (const path of ['/', '/about', '/privacy', '/work/odyssey', '/does-not-exist']) {
  test(`contact block on ${path}`, async ({ page }) => {
    await page.goto(path);
    const contact = page.locator('section#contact');
    await expect(contact).toHaveAttribute('aria-labelledby', 'contact-title');
    await expect(contact.locator('#contact-title')).toHaveText(/Let.s talk\./);
    await expect(contact).toContainText('South Africa');
  });
}
