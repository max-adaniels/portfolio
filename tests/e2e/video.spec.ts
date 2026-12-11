import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

// SmartHydro's demo video (1:22) is the player under test.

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
  await expect(button).toHaveAttribute('aria-label', /\(1:22\)$/);
  await expect(page.locator('.video-player .video-duration')).toHaveText('1:22');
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
  // A real missing file: WebKit loads media outside page.route, so intercepting can't fake a 404.
  await gotoClean(page, '/work/smart-hydro');
  await page
    .locator('.video-player')
    .evaluate((el: HTMLElement) => (el.dataset.mp4 = '/video/smart-hydro/missing.mp4'));
  await page.locator('.video-player .video-play').click();
  await expect(page.locator('.video-player .video-error')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.video-player .video-error')).toContainText("Video didn't load");
  await expect(page.locator('.video-player img')).toBeVisible();
});

test('a slow start on iOS does not show the error for a file that exists', async ({ page }) => {
  // iPhone WebKit can sit at readyState 0 / NETWORK_IDLE for seconds after play(), and can
  // refuse play() while still reporting NETWORK_NO_SOURCE. Neither means the file is missing.
  await page.addInitScript(() => {
    const proto = HTMLMediaElement.prototype;
    Object.defineProperty(proto, 'readyState', { get: () => 0 });
    Object.defineProperty(proto, 'networkState', { get: () => 3 });
    proto.play = () => Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await gotoClean(page, '/work/smart-hydro');
  await page.locator('.video-player .video-play').click();
  await page.waitForTimeout(4000);
  await expect(page.locator('.video-player .video-error')).toBeHidden();
  await expect(page.locator('.video-player video')).toHaveCount(1);
});

test('without JS the play button is a plain link to the MP4', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/work/smart-hydro');
  await expect(page.locator('.video-player .video-play')).toBeHidden();
  await expect(page.locator('.video-player a.video-nojs')).toHaveAttribute(
    'href',
    '/video/smart-hydro/demo.mp4',
  );
  await ctx.close();
});
