import { expect, test, type Page } from '@playwright/test';
import { gotoClean } from './helpers';

const html = (page: Page) => page.locator('html');
const toggle = (page: Page) => page.getByRole('button', { name: 'Simple view' }).first();

async function setPrefBeforeLoad(page: Page, value: string) {
  await page.addInitScript((v) => {
    try {
      localStorage.setItem('view', v);
    } catch {
      /* ignore */
    }
  }, value);
}

test('toggle persists across reload', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('data-view', 'simple');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-view', 'simple');
  await toggle(page).click();
  await expect(html(page)).not.toHaveAttribute('data-view', 'simple');
});

test('no flash: simple view is set before DOMContentLoaded', async ({ page }) => {
  await setPrefBeforeLoad(page, 'simple');
  await page.goto('/', { waitUntil: 'commit' });
  const view = await page.evaluate(
    () =>
      new Promise<string | undefined>((resolve) => {
        if (document.readyState !== 'loading') resolve(document.documentElement.dataset.view);
        else
          document.addEventListener('DOMContentLoaded', () =>
            resolve(document.documentElement.dataset.view),
          );
      }),
  );
  expect(view).toBe('simple');
});

test('?simple=1 forces on and ?simple=0 forces off', async ({ page }) => {
  await gotoClean(page, '/?simple=1');
  await expect(html(page)).toHaveAttribute('data-view', 'simple');
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('data-view', 'simple');
  await page.goto('/?simple=0');
  await expect(html(page)).not.toHaveAttribute('data-view', 'simple');
  await page.goto('/');
  await expect(html(page)).not.toHaveAttribute('data-view', 'simple');
});

test('no thumbnail requests in simple view', async ({ page }) => {
  const thumbs: string[] = [];
  page.on('request', (r) => {
    // Every image on the home page is a waypoint thumbnail.
    if (/\/_astro\/.+\.(webp|png|avif|jpe?g)(\?|$)/.test(r.url())) thumbs.push(r.url());
  });
  await setPrefBeforeLoad(page, 'simple');
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  expect(thumbs).toEqual([]);
});

async function mainText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const main = document.querySelector('main')!.cloneNode(true) as HTMLElement;
    main.querySelectorAll('.simple-only').forEach((e) => e.remove());
    // innerText needs a rendered node: measure against the live tree minus simple-only text.
    const live = document.querySelector('main') as HTMLElement;
    const hidden = [...live.querySelectorAll<HTMLElement>('.simple-only')];
    const saved = hidden.map((e) => e.style.display);
    hidden.forEach((e) => (e.style.display = 'none'));
    const text = live.innerText.replace(/\s+/g, ' ').trim();
    hidden.forEach((e, i) => (e.style.display = saved[i]));
    return text;
  });
}

for (const path of ['/', '/work/odyssey']) {
  test(`same text in both views on ${path}`, async ({ page }) => {
    await gotoClean(page, `${path}?simple=0`);
    const standard = await mainText(page);
    await page.goto(`${path}?simple=1`);
    await expect(html(page)).toHaveAttribute('data-view', 'simple');
    const simple = await mainText(page);
    expect(simple).toBe(standard);
  });
}

test('case-study hero image becomes its alt-text caption', async ({ page }) => {
  await gotoClean(page, '/work/odyssey?simple=1');
  await expect(page.locator('.case-hero img')).toBeHidden();
  await expect(page.locator('.case-hero .simple-only')).toBeVisible();
  await expect(page.locator('.case-hero .simple-only')).toContainText('Odyssey');
});

test('works when storage throws', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const boom = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    Storage.prototype.getItem = boom;
    Storage.prototype.setItem = boom;
  });
  await page.goto('/?simple=1');
  await expect(html(page)).toHaveAttribute('data-view', 'simple');
  await toggle(page).click();
  await expect(html(page)).not.toHaveAttribute('data-view', 'simple');
  expect(errors).toEqual([]);
});

test('tooltip explains the toggle', async ({ page }) => {
  await gotoClean(page, '/');
  await toggle(page).focus();
  await expect(page.getByRole('tooltip')).toHaveText("Inspired by SmartHydro's Simple Mode.");
  await expect(page.getByRole('tooltip')).toBeVisible();
});
