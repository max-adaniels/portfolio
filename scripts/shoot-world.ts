// Photographs a world along the page, for eyeballing work in progress.
//   npx tsx scripts/shoot-world.ts <world> <outDir> [--at=0,1,2.5,8] [--mobile] [--browser=firefox] [--url=http://localhost:4321]
// --at uses the engine's journey scale: 0 hero, 1 principles, 2-6 stations (2.5 = station one,
// halfway through its pin), 7 about, 8 contact.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit } from '@playwright/test';

const [world, outDir, ...flags] = process.argv.slice(2);
if (!world || !outDir) throw new Error('usage: shoot-world.ts <world> <outDir> [flags]');
const flag = (n: string) => flags.find((f) => f.startsWith(`--${n}=`))?.split('=')[1];
const at = (flag('at') ?? '0,1,2.5,3.5,4.5,5.5,6.5,7,8').split(',').map(Number);
const mobile = flags.includes('--mobile');
const name = (flag('browser') ?? 'chromium') as 'chromium' | 'firefox' | 'webkit';
const url = flag('url') ?? 'http://localhost:4321';

const browser = await { chromium, firefox, webkit }[name].launch(
  // Uses the real graphics card, so shots are quick and match what visitors see.
  name === 'chromium'
    ? { channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }
    : {},
);
const page = await browser.newPage({
  viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  hasTouch: mobile && name !== 'firefox',
});
// tsx wraps named functions in a __name helper that the page doesn't have.
await page.addInitScript('globalThis.__name = (f) => f');
let errors = 0;
page.on('pageerror', (e) => (errors++, console.log('PAGE ERROR', e.message)));
page.on('console', (m) => {
  if (m.type() === 'error' || /THREE|shader/i.test(m.text()))
    console.log(m.type().toUpperCase(), m.text().slice(0, 1500));
  if (m.type() === 'error') errors++;
});
mkdirSync(outDir, { recursive: true });
await page.goto(`${url}/?world=${world}&3d=force`);
await page.waitForSelector('html[data-world-ready="true"]', { state: 'attached', timeout: 45_000 });
await page.waitForTimeout(900);
const roams = world === 'matchday' || world === 'first-light';
for (const j of at) {
  // Some worlds have places rather than a page to scroll: go to the one for this number.
  if (roams && j >= 1)
    await page.evaluate(
      (place) => {
        const click = (sel: string) => document.querySelector<HTMLElement>(sel)!.click();
        click(`.roam-pick[data-place="${place}"]`);
      },
      [
        'principles',
        'smart-hydro',
        'odyssey',
        'beautiful-you',
        'wishwreath',
        'stride',
        'about',
        'contact',
      ][Math.min(8, Math.floor(j)) - 1],
    );
  if (roams) await page.waitForTimeout(3500);
  else
    await page.evaluate((n) => {
      const top = (el: Element) => el.getBoundingClientRect().top + scrollY;
      const mid = (sel: string) => {
        const el = document.querySelector(sel)!;
        return top(el) + el.getBoundingClientRect().height / 2 - innerHeight / 2;
      };
      const rows = [...document.querySelectorAll('.waypoint-row')];
      let y: number;
      if (n >= 8) y = document.documentElement.scrollHeight;
      else if (n >= 7) y = mid('.about-teaser');
      else if (n >= 2) {
        const row = rows[Math.floor(n) - 2];
        y = top(row) + (n % 1) * (row.getBoundingClientRect().height - innerHeight);
      } else y = n * mid('.principles');
      scrollTo({ top: y, behavior: 'instant' });
    }, j);
  await page.waitForTimeout(1400);
  const file = join(outDir, `${world}-${name}${mobile ? '-mobile' : ''}-${j}.png`);
  await page.screenshot({ path: file });
  console.log(file);
}
const fps = await page.evaluate(
  () =>
    new Promise<number>((done) => {
      let n = 0;
      const t0 = performance.now();
      const step = () => {
        n++;
        if (performance.now() - t0 > 1500) done((n * 1000) / (performance.now() - t0));
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }),
);
console.log(`fps ${fps.toFixed(0)}, errors ${errors}`);
await browser.close();
process.exit(errors ? 1 : 0);
