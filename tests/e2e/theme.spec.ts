import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

const blockStorage = () => {
  const boom = () => {
    throw new DOMException('blocked', 'SecurityError');
  };
  Storage.prototype.getItem = boom;
  Storage.prototype.setItem = boom;
};

test('theme toggle persists across reload', async ({ page }) => {
  await gotoClean(page, '/');
  await page.getByRole('button', { name: 'Dark theme' }).first().click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('no flash of wrong theme', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('theme', 'dark');
    } catch {
      /* ignore */
    }
  });
  await page.goto('/', { waitUntil: 'commit' });
  const theme = await page.evaluate(
    () =>
      new Promise<string | undefined>((resolve) => {
        if (document.readyState !== 'loading') resolve(document.documentElement.dataset.theme);
        else
          document.addEventListener('DOMContentLoaded', () =>
            resolve(document.documentElement.dataset.theme),
          );
      }),
  );
  expect(theme).toBe('dark');
});

test('toggle works when storage throws', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(blockStorage);
  await page.goto('/');
  const before = await page.locator('html').getAttribute('data-theme');
  await page.getByRole('button', { name: 'Dark theme' }).first().click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', before ?? 'none');
  expect(errors).toEqual([]);
});

test('toggle is hidden without JS', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveCount(0);
  await ctx.close();
});

test('header hides on scroll down and returns on scroll up', async ({ page }) => {
  await gotoClean(page, '/');
  await page.evaluate(() => {
    const filler = document.createElement('div');
    filler.style.height = '4000px';
    document.querySelector('main')!.append(filler);
  });
  const header = page.locator('.site-header');
  await page.mouse.wheel(0, 800);
  await expect(header).toHaveClass(/is-hidden/);
  // WebKit applies a wheel scroll over several frames: let it settle, or the next wheel
  // lands mid-scroll and the page never sees an upward move (seen on GitHub's runners).
  const settled = async () => {
    const a = await page.evaluate(() => scrollY);
    await page.waitForTimeout(100);
    return a === (await page.evaluate(() => scrollY));
  };
  await expect.poll(settled).toBe(true);
  await page.mouse.wheel(0, -300);
  await expect(header).not.toHaveClass(/is-hidden/);
  await expect(header).toHaveClass(/is-scrolled/);
});

test('layout has skip link, main and footer', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main');
  await expect(page.locator('main#main')).toHaveCount(1);
  await expect(page.locator('footer').getByRole('link', { name: 'Privacy' })).toHaveAttribute(
    'href',
    '/privacy',
  );
  await expect(page.locator('footer').getByRole('link', { name: 'Source on GitHub' })).toHaveCount(
    1,
  );
});
