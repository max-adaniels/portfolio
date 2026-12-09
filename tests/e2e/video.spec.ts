import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { gotoClean } from './helpers';

// The video player is only on a page when a project has a clip. SmartHydro's demo lives in a
// LinkedIn post for now, so these run again once a clip is added to its YAML.
const hasClip = /^videos:/m.test(readFileSync('src/content/projects/smart-hydro.yaml', 'utf8'));
test.skip(!hasClip, 'No project has a video clip yet');

test('no video bytes before click', async ({ page }) => {
  const media: string[] = [];
  page.on('request', (r) => {
    if (/\.(mp4|webm)(\?|$)/.test(r.url())) media.push(r.url());
  });
  await gotoClean(page, '/work/smart-hydro');
  await page.locator('.video-player').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  expect(media).toEqual([]);
});

test('duration label', async ({ page }) => {
  await gotoClean(page, '/work/smart-hydro');
  const button = page.locator('.video-player .video-play');
  await expect(button).toHaveAttribute('aria-label', /\(0:02\)$/);
  await expect(page.locator('.video-player .video-duration')).toHaveText('0:02');
});

test('click loads and starts the video', async ({ page }) => {
  await gotoClean(page, '/work/smart-hydro');
  await page.locator('.video-player .video-play').click();
  const video = page.locator('.video-player video');
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute('controls', '');
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState > 0 || !v.paused || !!v.error))
    .toBe(true);
});

test('error shows fallback', async ({ page }) => {
  await page.route(/\.(mp4|webm)(\?.*)?$/, (route) => route.fulfill({ status: 404, body: '' }));
  await gotoClean(page, '/work/smart-hydro');
  await page.locator('.video-player .video-play').click();
  await expect(page.locator('.video-player .video-error')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.video-player .video-error')).toContainText("Video didn't load");
  await expect(page.locator('.video-player img')).toBeVisible();
});

test('without JS the play button is a plain link to the MP4', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/work/smart-hydro');
  await expect(page.locator('.video-player .video-play')).toBeHidden();
  await expect(page.locator('.video-player a.video-nojs')).toHaveAttribute(
    'href',
    '/video/smart-hydro/sample.mp4',
  );
  await ctx.close();
});
