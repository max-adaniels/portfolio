import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

test('skip link is first and moves focus to main', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit Tab skips links unless the OS setting is on');
  await gotoClean(page, '/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: /skip to/i });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('every interactive element on / is reachable with a 2 px focus outline', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit Tab skips links unless the OS setting is on');
  test.setTimeout(90_000);
  await gotoClean(page, '/');
  const expected = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('a[href], button, [tabindex="0"], summary')]
      .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
      .filter((el) => !el.closest('dialog, [hidden], [inert]'))
      .filter(
        (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
      )
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  const reached = new Set<string>();
  const thin: string[] = [];
  for (let i = 0; i < expected.length + 10; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const target = el.matches('.ba-handle') ? el.querySelector('.ba-grip')! : el;
      const s = getComputedStyle(target);
      return {
        html: el.outerHTML.slice(0, 80),
        width: parseFloat(s.outlineWidth),
        style: s.outlineStyle,
      };
    });
    if (!info) continue;
    reached.add(info.html);
    if (info.style === 'none' || info.width < 2) thin.push(`${info.html} (${info.width}px)`);
  }
  expect(expected.filter((h) => !reached.has(h))).toEqual([]);
  expect(thin).toEqual([]);
});

test('targets are at least 44×44 (except links inside prose)', async ({ page }) => {
  for (const path of ['/', '/about', '/work/beautiful-you']) {
    await gotoClean(page, path);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('a[href], button, [role="slider"], summary')]
        .filter((el) => !el.closest('.prose, .case-body, p, li.footer-prose, dialog'))
        .filter(
          (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
        )
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 44 - 0.5 || r.height < 44 - 0.5)
        .map(
          ({ el, r }) =>
            `${el.outerHTML.slice(0, 70)} ${Math.round(r.width)}×${Math.round(r.height)}`,
        ),
    );
    expect(small, path).toEqual([]);
  }
});
