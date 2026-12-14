import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

const TEAM = new Set(['smart-hydro', 'odyssey']);
const SLUGS = ['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride'];

for (const slug of SLUGS) {
  test(`${slug}: sections appear in the 03 order`, async ({ page }) => {
    await gotoClean(page, `/work/${slug}`);
    await expect(page.locator('main h1')).toHaveCount(1);
    const ids = await page
      .locator('main [data-section]')
      .evaluateAll((els) => els.map((e) => e.id));
    const expected = ['the-problem', 'what-i-built', 'what-changed', 'the-detail'];
    if (slug === 'odyssey') expected.push('the-argument');
    expected.push('under-the-hood');
    if (TEAM.has(slug)) expected.push('my-part');
    expected.push('next-project');
    expect(ids.filter((id) => expected.includes(id))).toEqual(expected);
    await expect(page.getByRole('link', { name: 'Back to work' })).toHaveAttribute(
      'href',
      '/#work',
    );
  });
}

test('Under the hood works without JS', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/work/smart-hydro');
  const details = page.locator('details.under-the-hood');
  await expect(details.locator('.stack')).toBeHidden();
  await details.locator('summary').click();
  await expect(details.locator('.stack')).toBeVisible();
  await expect(details.locator('.stack')).toContainText('Kotlin');
  await ctx.close();
});

test('team credit exact', async ({ page }) => {
  await gotoClean(page, '/work/smart-hydro');
  const sh = page.locator('#my-part');
  await expect(sh).toContainText('Android app + Simple Mode');
  await expect(sh).toContainText('firmware / hardware');
  await gotoClean(page, '/work/odyssey');
  const od = page.locator('#my-part');
  await expect(od).toContainText('design system + UI');
  await expect(od).toContainText('login, settings, language and notifications');
  await expect(od).toContainText('backend / API work');
  await gotoClean(page, '/work/beautiful-you');
  await expect(page.locator('#my-part')).toHaveCount(0);
});

test('client names hidden without permission', async ({ page }) => {
  await gotoClean(page, '/work/smart-hydro');
  await expect(page.locator('body')).not.toContainText('Emeris');
});

test('next project loops', async ({ page }) => {
  await gotoClean(page, '/work/stride');
  await expect(page.locator('#next-project a')).toHaveAttribute('href', '/work/smart-hydro');
  await expect(page.locator('#next-project a')).toContainText('SmartHydro');
});

test('Stride is complete and shows its demo video', async ({ page }) => {
  await gotoClean(page, '/work/stride');
  await expect(page.locator('.case-header .status-tag')).toHaveCount(0);
  await expect(page.locator('.case-header')).not.toContainText('Repo public when finished');
  await expect(page.locator('.video-player')).toHaveCount(1);
  await expect(page.locator('.video-player')).toHaveAttribute('data-mp4', '/video/stride/demo.mp4');
});

test('hero image shares the view-transition name with the thumbnail', async ({ page }) => {
  await gotoClean(page, '/work/odyssey');
  await expect(page.locator('.case-hero img')).toHaveAttribute(
    'style',
    /view-transition-name:\s*thumb-odyssey/,
  );
});
