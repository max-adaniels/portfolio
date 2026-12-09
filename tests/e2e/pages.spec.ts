import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

test('about: one h1, short, links to the stories, no skill bars', async ({ page }) => {
  await gotoClean(page, '/about');
  await expect(page.locator('h1')).toHaveCount(1);
  const prose = await page.locator('main .prose').innerText();
  expect(prose.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(600);
  await expect(page.locator('main a[href="/work/odyssey#the-argument"]')).toHaveCount(1);
  await expect(page.locator('main a[href="/work/stride"]')).toHaveCount(1);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  expect(prose).not.toMatch(/\d+%/);
});

test('about: the argument link lands on the aside', async ({ page }) => {
  await gotoClean(page, '/about');
  await page.getByRole('link', { name: /how that went/ }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/work/odyssey');
  await expect(page.locator('#the-argument')).toBeInViewport();
});

test('about: no photo slot until a photo is set', async ({ page }) => {
  await gotoClean(page, '/about');
  await expect(page.locator('.about-photo')).toHaveCount(0);
});

test('privacy mentions Vercel and cookies, and is not indexed', async ({ page }) => {
  await gotoClean(page, '/privacy');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('main')).toContainText('Vercel');
  await expect(page.locator('main')).toContainText('cookies');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('404 is offside, with ways back', async ({ page }) => {
  const res = await page.goto('/does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('This page is offside.');
  await expect(page.locator('main')).toContainText("VAR check complete: this page doesn't exist.");
  await expect(page.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute('href', '/');
  await expect(page.getByRole('link', { name: 'See the work' })).toHaveAttribute('href', '/#work');
  await expect(page.locator('main svg[aria-hidden="true"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('privacy is honest about IP addresses and on-device preferences', async ({ page }) => {
  await gotoClean(page, '/privacy');
  const main = page.locator('main');
  await expect(main).toContainText('IP address');
  await expect(main).toContainText('on your device');
});
