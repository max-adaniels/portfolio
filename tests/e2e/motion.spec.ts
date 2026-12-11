import { expect, test, type Locator } from '@playwright/test';
import { gotoClean } from './helpers';

const after = (el: Locator, prop: string) =>
  el.evaluate((a, p) => getComputedStyle(a, '::after').getPropertyValue(p), prop);
const SHOWN = 'matrix(1, 0, 0, 1, 0, 0)';

test.describe('nav underline', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('nav underline is hidden at rest and drawn on hover', async ({ page }) => {
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    expect(await after(link, 'transform')).toBe('matrix(0, 0, 0, 1, 0, 0)');
    expect(await after(link, 'transition-property')).toContain('transform');
    await link.hover();
    await expect.poll(() => after(link, 'transform')).toBe(SHOWN);
  });

  test('nav underline shows on keyboard focus', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit Tab skips links unless the OS setting is on');
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    for (let i = 0; i < 10 && !(await link.evaluate((a) => a === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(link).toBeFocused();
    await expect.poll(() => after(link, 'transform')).toBe(SHOWN);
  });

  test('nav link does not move on hover', async ({ page }) => {
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    const before = await link.boundingBox();
    await link.hover();
    await page.waitForTimeout(300);
    expect(await link.boundingBox()).toEqual(before);
  });

  test('nav underline shows without motion under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    await link.hover();
    expect(await after(link, 'transform')).toBe(SHOWN);
    expect(await after(link, 'transition-duration')).toBe('0s');
  });
});
