import { expect, test, type Page } from '@playwright/test';
import { gotoClean } from './helpers';

async function inViewport(page: Page, selector: string) {
  const box = await page.locator(selector).first().boundingBox();
  const vp = page.viewportSize()!;
  expect(box, selector).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height, `${selector} bottom`).toBeLessThanOrEqual(vp.height);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);
}

for (const size of [
  { width: 375, height: 667 },
  { width: 1440, height: 900 },
]) {
  test(`hero fits first viewport at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await gotoClean(page, '/');
    await inViewport(page, '.hero h1');
    await inViewport(page, '.hero .positioning');
    await inViewport(page, '.hero .btn-primary');
  });
}

test('exactly one filled button in hero', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.locator('.hero .btn-primary')).toHaveCount(1);
  await expect(page.locator('.hero .btn-primary')).toHaveText("Let's talk");
  await expect(
    page.locator('.hero').getByRole('link', { name: 'See the work', exact: true }),
  ).toHaveAttribute('href', '#work');
});

test('five waypoints in order', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.locator('#work .waypoint .waypoint-title')).toHaveText([
    'SmartHydro',
    'Odyssey',
    'Beautiful You',
    'Wishwreath',
    'Stride',
  ]);
});

test('status tags', async ({ page }) => {
  await gotoClean(page, '/');
  const card = (slug: string) => page.locator(`.waypoint[data-slug="${slug}"]`);
  await expect(card('wishwreath').locator('.status-tag')).toHaveCount(0);
  await expect(card('stride').locator('.status-tag')).toContainText('In the works');
  await expect(card('beautiful-you').locator('.status-tag')).toContainText('Launching soon');
  await expect(card('smart-hydro').locator('.status-tag')).toHaveCount(0);
});

test('waypoints are links to case studies', async ({ page }) => {
  await gotoClean(page, '/');
  const hrefs = await page
    .locator('#work .waypoint')
    .evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  expect(hrefs).toEqual([
    '/work/smart-hydro',
    '/work/odyssey',
    '/work/beautiful-you',
    '/work/wishwreath',
    '/work/stride',
  ]);
});

test('principles strip and about teaser', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.locator('.principles li')).toHaveCount(3);
  await expect(page.locator('.principles')).toContainText("If it needs a manual, I'm not done.");
  await expect(page.getByRole('link', { name: 'How I work', exact: true })).toHaveAttribute(
    'href',
    '/about',
  );
});

test('one section gap, not two, before "The work"', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoClean(page, '/');
  const last = await page.locator('.principles li').last().boundingBox();
  const title = await page.locator('#work-title').boundingBox();
  expect(title!.y - (last!.y + last!.height)).toBeLessThanOrEqual(96);
});

test('thumbnails are lazy with fixed dimensions', async ({ page }) => {
  await gotoClean(page, '/');
  const imgs = page.locator('.waypoint img');
  await expect(imgs).toHaveCount(5);
  for (const img of await imgs.all()) {
    await expect(img).toHaveAttribute('loading', 'lazy');
    await expect(img).toHaveAttribute('width', /\d+/);
    await expect(img).toHaveAttribute('height', /\d+/);
  }
});
