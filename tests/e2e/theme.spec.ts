import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

const blockStorage = () => {
  const boom = () => {
    throw new DOMException('blocked', 'SecurityError');
  };
  Storage.prototype.getItem = boom;
  Storage.prototype.setItem = boom;
};

test('no flash: the saved world is set before first paint', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('theme', 'save-point');
    } catch {
      /* ignore */
    }
  });
  await page.goto('/', { waitUntil: 'commit' });
  await page.waitForSelector('body', { state: 'attached' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'save-point');
});

for (const [saved, scheme] of [
  [null, 'light'],
  [null, 'dark'],
  ['light', 'dark'],
  ['dark', 'light'],
  ['nonsense', 'light'],
] as const) {
  test(`saved "${saved}" on a ${scheme} system opens the simple world`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addInitScript((v) => {
      if (v) localStorage.setItem('theme', v);
    }, saved);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'simple');
  });
}

test('a world still opens when storage throws', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(blockStorage);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'simple');
  expect(errors).toEqual([]);
});

test('the world buttons are hidden without JS', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  for (const b of await page.locator('[data-world-open]').all()) await expect(b).toBeHidden();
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
