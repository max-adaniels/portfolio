import { expect, test, type Page } from '@playwright/test';
import { gotoClean } from './helpers';

const dialog = (page: Page) => page.locator('dialog#project-lightbox');
const card = (page: Page, slug: string) => page.locator(`.waypoint[data-slug="${slug}"]`);
const pathOf = (page: Page) => new URL(page.url()).pathname;

async function open(page: Page, slug: string) {
  await card(page, slug).click();
  await expect(dialog(page)).toHaveAttribute('open', '');
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('click opens lightbox and sets URL', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'smart-hydro');
  expect(pathOf(page)).toBe('/work/smart-hydro');
  await expect(dialog(page).locator('h2#lb-title')).toHaveText('SmartHydro');
  await expect(dialog(page).locator('.lb-summary')).toContainText('hydroponic tower');
  await expect(dialog(page).locator('.lb-pos')).toHaveText('1 / 5');
});

test('Back closes and restores focus', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'smart-hydro');
  await page.goBack();
  await expect(dialog(page)).not.toHaveAttribute('open', '');
  expect(pathOf(page)).toBe('/');
  await expect(card(page, 'smart-hydro')).toBeFocused();
});

test('Back after browsing closes in one step', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'smart-hydro');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(dialog(page).locator('h2#lb-title')).toHaveText('Wishwreath');
  expect(pathOf(page)).toBe('/work/wishwreath');
  await page.goBack();
  await expect(dialog(page)).not.toHaveAttribute('open', '');
  expect(pathOf(page)).toBe('/');
  await expect(card(page, 'wishwreath')).toBeFocused();
});

test('Esc closes', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'odyssey');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).not.toHaveAttribute('open', '');
  await expect.poll(() => pathOf(page)).toBe('/');
});

test('backdrop click closes', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'odyssey');
  await page.mouse.click(5, 5);
  await expect(dialog(page)).not.toHaveAttribute('open', '');
  await expect.poll(() => pathOf(page)).toBe('/');
});

test('close button closes', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'odyssey');
  await dialog(page)
    .getByRole('button', { name: /^Close/ })
    .click();
  await expect(dialog(page)).not.toHaveAttribute('open', '');
  await expect.poll(() => pathOf(page)).toBe('/');
});

test('wraps around', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'stride');
  await expect(dialog(page).locator('.lb-next')).toHaveAttribute(
    'aria-label',
    'Next project: SmartHydro',
  );
  await page.keyboard.press('ArrowRight');
  await expect(dialog(page).locator('h2#lb-title')).toHaveText('SmartHydro');
  await page.keyboard.press('ArrowLeft');
  await expect(dialog(page).locator('h2#lb-title')).toHaveText('Stride');
  await dialog(page).locator('.lb-prev').click();
  await expect(dialog(page).locator('h2#lb-title')).toHaveText('Wishwreath');
});

test('scroll position kept', async ({ page }) => {
  await gotoClean(page, '/');
  await card(page, 'stride').scrollIntoViewIfNeeded();
  const from = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(from);
  // WebKit on Linux glides to a stop, slowly on CI: measure once the page has come to rest.
  const before = await page.evaluate(async () => {
    let last = window.scrollY;
    for (let still = 0; still < 20;) {
      await new Promise(requestAnimationFrame);
      still = window.scrollY === last ? still + 1 : 0;
      last = window.scrollY;
    }
    return last;
  });
  // Click without Playwright's scroll-into-view, so only the lightbox can move the page.
  await card(page, 'stride').evaluate((a: HTMLElement) => a.click());
  await expect(dialog(page)).toHaveAttribute('open', '');
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(2);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(2);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).not.toHaveAttribute('open', '');
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before))
    .toBeLessThanOrEqual(2);
});

test('refresh shows full page', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'smart-hydro');
  await page.reload();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('main h1')).toHaveText('SmartHydro');
});

test('modified click opens the page, not the lightbox', async ({ page, context }) => {
  await gotoClean(page, '/');
  const popup = context.waitForEvent('page', { timeout: 5000 }).catch(() => null);
  await card(page, 'odyssey').click({ modifiers: ['ControlOrMeta'] });
  const opened = await popup;
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  if (opened) {
    await opened.waitForLoadState();
    expect(new URL(opened.url()).pathname).toBe('/work/odyssey');
  } else {
    await expect.poll(() => pathOf(page)).toBe('/work/odyssey');
  }
});

test('a launched project links to its live site, a finished one to its repo', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'beautiful-you');
  const story = dialog(page).getByRole('link', { name: 'Read the full story →' });
  await expect(story).toHaveAttribute('href', '/work/beautiful-you');
  await expect(dialog(page).locator('.lb-main')).toHaveText('Visit the live site ↗');
  await expect(dialog(page).locator('.lb-main')).toHaveAttribute(
    'href',
    'https://www.beautifulyou.co.za',
  );
  await expect(dialog(page).locator('.lb-note')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(dialog(page).locator('h2#lb-title')).toHaveText('Stride');
  // Stride is finished: its main link is the public repo, and the note is gone.
  await expect(dialog(page).locator('.lb-main')).toHaveAttribute(
    'href',
    'https://github.com/max-adaniels/stride',
  );
  await expect(dialog(page).locator('.lb-note')).toBeHidden();
});

test('a demo video link is the main link, and no TBD link is ever offered', async ({ page }) => {
  // SmartHydro's demo is a LinkedIn post. (Draft TBD URLs are filtered out by mainLink, unit-tested.)
  await gotoClean(page, '/');
  await open(page, 'smart-hydro');
  const main = dialog(page).locator('.lb-main');
  await expect(main).toBeVisible();
  await expect(main).toHaveText('Watch the demo ↗');
  await expect(main).toHaveAttribute('href', /^https:\/\/lnkd\.in\//);
  await expect(dialog(page).locator('.lb-note')).toBeHidden();
  await expect(dialog(page).locator('.btn-primary:visible')).toHaveCount(1);
  await expect(page.locator('a[href*="TBD"]')).toHaveCount(0);
  await gotoClean(page, '/work/smart-hydro');
  await expect(page.locator('.case-header a', { hasText: 'Watch the demo' })).toHaveCount(1);
  await expect(page.locator('a[href*="TBD"]')).toHaveCount(0);
});

test('image error fallback', async ({ page }) => {
  await page.route(/\/_astro\/.+\.(webp|png|avif|jpe?g)/, (r) => r.fulfill({ status: 404 }));
  await gotoClean(page, '/');
  await open(page, 'odyssey');
  const fallback = dialog(page).locator('.lb-image-fallback');
  await expect(fallback).toBeVisible();
  await expect(fallback).toContainText('Odyssey');
  await expect(dialog(page).locator('.lb-img')).toBeHidden();
});

test('a second close while closing does not lock scroll or leave the site', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'odyssey');
  // Simulates Chrome closing the dialog natively on a repeated Esc (non-cancelable cancel).
  await page.evaluate(() => {
    const d = document.querySelector<HTMLDialogElement>('dialog#project-lightbox')!;
    d.dispatchEvent(new Event('cancel', { cancelable: true }));
    d.close();
    d.dispatchEvent(new Event('cancel', { cancelable: true }));
  });
  await expect(dialog(page)).not.toHaveAttribute('open', '');
  await expect.poll(() => pathOf(page)).toBe('/');
  await expect(page.locator('html')).not.toHaveClass(/lb-open/);
  await page.waitForTimeout(300);
  expect(pathOf(page)).toBe('/');
});

test('a card clicked while a close is still going opens and stays open', async ({ page }) => {
  await gotoClean(page, '/');
  await open(page, 'odyssey');
  // Esc starts the close (history.back() is pending); the click lands before its popstate.
  await page.evaluate(() => {
    const d = document.querySelector('dialog#project-lightbox')!;
    d.dispatchEvent(new Event('cancel', { cancelable: true }));
    document.querySelector<HTMLElement>('.waypoint[data-slug="stride"]')!.click();
  });
  await expect.poll(() => pathOf(page)).toBe('/work/stride');
  // Give the late popstate time to land, then check it did not close the new lightbox.
  await page.waitForTimeout(300);
  await expect(dialog(page)).toHaveAttribute('open', '');
  await expect(dialog(page).locator('#lb-title')).toHaveText('Stride');
  expect(pathOf(page)).toBe('/work/stride');
});

test('a card clicked after the popstate but before the close cleanup stays open', async ({
  page,
}) => {
  await gotoClean(page, '/');
  await open(page, 'odyssey');
  // The popstate has closed the dialog, but its close event (which runs the cleanup) is
  // still queued: a slow machine lands a click right here.
  await page.evaluate(() =>
    addEventListener(
      'popstate',
      () => document.querySelector<HTMLElement>('.waypoint[data-slug="stride"]')!.click(),
      { once: true },
    ),
  );
  await page.keyboard.press('Escape');
  await expect.poll(() => pathOf(page)).toBe('/work/stride');
  await page.waitForTimeout(300);
  await expect(dialog(page)).toHaveAttribute('open', '');
  await expect(dialog(page).locator('#lb-title')).toHaveText('Stride');
  expect(pathOf(page)).toBe('/work/stride');
});
