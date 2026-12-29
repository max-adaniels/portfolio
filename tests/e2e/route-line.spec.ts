import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { gotoClean } from './helpers';

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

async function expectFullyDrawn(page: Page) {
  const path = page.locator('.route-line path');
  await expect(path).toHaveCount(1);
  const offset = await path.evaluate((el) => getComputedStyle(el).strokeDashoffset);
  expect(offset).toBe('0px');
  const fills = await page
    .locator('.waypoint-dot')
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor));
  expect(fills).toHaveLength(5);
  for (const f of fills) expect(f).not.toBe(TRANSPARENT);
}

test('line is decorative', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.locator('#work svg.route-line')).toHaveAttribute('aria-hidden', 'true');
});

test('reduced motion shows the full line', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoClean(page, '/');
  await expect(page.locator('html')).not.toHaveAttribute('data-route-animate', /.*/);
  await expectFullyDrawn(page);
});

test('no JS shows the full line', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  await expectFullyDrawn(page);
  await ctx.close();
});

test('dots fill as the route reaches them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoClean(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-route-animate', 'scroll');
  const last = page.locator('.waypoint-dot').last();
  await expect(last).not.toHaveClass(/is-reached/);
  await page.locator('.waypoint').last().scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 400);
  await expect
    .poll(() => last.evaluate((e) => getComputedStyle(e).backgroundColor))
    .not.toBe(TRANSPARENT);
});

// The moment the line's drawn tip touches a dot, that dot is filled, and not before.
test('each dot fills exactly when the line reaches it', async ({ page }) => {
  // Walks the whole page 8px at a time, which takes WebKit up to 30 seconds on CI.
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoClean(page, '/');
  const mismatches = await page.evaluate(async () => {
    const route = document.querySelector<HTMLElement>('#work .route')!;
    const svg = route.querySelector<SVGSVGElement>('.route-line')!;
    const dots = [...route.querySelectorAll<HTMLElement>('.waypoint-dot')];
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // Bottom of the visible part of the line, from its clip-path inset (px or %).
    const tip = () => {
      const b = svg.getBoundingClientRect();
      const m = /inset\(\S+ \S+ ([\d.]+)(px|%)/.exec(getComputedStyle(svg).clipPath);
      if (!m) return b.bottom;
      const cut = m[2] === '%' ? (b.height * parseFloat(m[1])) / 100 : parseFloat(m[1]);
      return b.bottom - cut;
    };
    const out: string[] = [];
    const start = route.getBoundingClientRect().top + scrollY - innerHeight;
    const end = start + route.offsetHeight + innerHeight;
    for (let y = start; y < end; y += 8) {
      scrollTo({ top: y, behavior: 'instant' });
      await frame();
      const t = tip();
      dots.forEach((d, i) => {
        const top = d.getBoundingClientRect().top;
        const filled = getComputedStyle(d).backgroundColor !== 'rgba(0, 0, 0, 0)';
        // 2px of slack for subpixel rounding.
        if (filled && t < top - 2) out.push(`dot ${i} filled ${Math.round(top - t)}px early`);
        if (!filled && t > top + 2) out.push(`dot ${i} empty ${Math.round(t - top)}px late`);
      });
    }
    return out;
  });
  expect(mismatches).toEqual([]);
});

// A filled dot must have drawn line just above it. Checks real pixels, because computed
// styles can disagree with what the browser paints.
test('the drawn line has reached every filled dot', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoClean(page, '/');
  const dot = page.locator('.waypoint-dot').nth(1);
  await dot.scrollIntoViewIfNeeded();
  for (let i = 0; i < 20; i++) {
    const bg = await dot.evaluate((e) => getComputedStyle(e).backgroundColor);
    if (bg !== TRANSPARENT) break;
    await page.mouse.wheel(0, 60);
    await page.waitForTimeout(50);
  }
  await expect
    .poll(() => dot.evaluate((e) => getComputedStyle(e).backgroundColor))
    .not.toBe(TRANSPARENT);
  const box = (await dot.boundingBox())!;
  const shot = await page.screenshot({
    clip: { x: box.x - 4, y: box.y - 28, width: box.width + 8, height: 20 },
  });
  const { data } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
  let accentPixels = 0;
  for (let p = 0; p < data.length; p += 3) {
    const [r, b] = [data[p], data[p + 2]];
    if (b > 150 && b - r > 80) accentPixels++; // the cobalt accent, not paper or ink
  }
  expect(accentPixels, 'line pixels just above the filled dot').toBeGreaterThan(5);
});

test('the line ends at the last dot', async ({ page }) => {
  await gotoClean(page, '/');
  const gap = await page.evaluate(() => {
    const path = document.querySelector<SVGPathElement>('.route-line path')!;
    const end = path.getPointAtLength(path.getTotalLength());
    const svg = path.ownerSVGElement!.getBoundingClientRect();
    const endY = svg.top + (end.y / 1000) * svg.height;
    const dots = document.querySelectorAll('.waypoint-dot');
    const last = dots[dots.length - 1].getBoundingClientRect();
    return Math.abs(endY - (last.top + last.height / 2));
  });
  expect(gap).toBeLessThan(2);
});
