import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { WORLDS } from '../../src/worlds/registry';

// Software rendering on CI is slow, so these check that things work, not how fast.
test.describe.configure({ timeout: 120_000 });

const csp: string = JSON.parse(readFileSync('vercel.json', 'utf8'))
  .headers[0].headers.find((h: { key: string }) => h.key === 'Content-Security-Policy')
  .value.replace(/;\s*upgrade-insecure-requests/, '');

/** Serves pages with the live site's security policy, and collects every console error. */
async function watch(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route(
    (url) => !/\.\w+$/.test(url.pathname),
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'content-security-policy': csp },
      });
    },
  );
  return errors;
}

const html = (page: Page) => page.locator('html');
const ready = (page: Page) =>
  expect(html(page)).toHaveAttribute('data-world-ready', 'true', { timeout: 90_000 });
const picker = (page: Page) => page.locator('dialog[open]');
const pick = (page: Page, name: string) => page.getByRole('radio', { name: new RegExp(name) });

for (const { id } of WORLDS.filter((w) => w.load)) {
  test(`${id} runs under the live security policy, with a toy for every project`, async ({
    page,
  }) => {
    const errors = await watch(page);
    await page.goto(`/?world=${id}&3d=force`);
    await ready(page);
    for (const slug of ['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride'])
      await expect(
        page.locator(`.stage[data-zone="${slug}"] .stage-controls :is(button, input)`).first(),
      ).toBeAttached();
    expect(errors).toEqual([]);
  });
}

test.describe('Matchday, the world you drive round', () => {
  // Flights and shots take many frames, and CI draws them without a graphics card.
  test.describe.configure({ timeout: 300_000 });
  test.use({ viewport: { width: 800, height: 600 } });

  const stop = (page: Page, name: string) =>
    expect(html(page)).toHaveAttribute('data-roam-stop', name, { timeout: 60_000 });
  const card = (page: Page) =>
    page.locator('.waypoint-row[data-slug="smart-hydro"]').getByRole('link');

  test('it fills the screen without scrolling, and a shot opens a project', async ({ page }) => {
    const errors = await watch(page);
    await page.goto('/?world=matchday&3d=force');
    await expect(page.locator('.hero h1')).toBeVisible();
    await ready(page);
    await page.mouse.wheel(0, 2000);
    expect(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight])).toEqual([
      0,
      await page.evaluate(() => innerHeight),
    ]);
    await expect(card(page)).toBeHidden();

    await page.getByRole('button', { name: 'Take the pitch' }).press('Enter');
    await stop(page, 'roam');
    await expect(page.locator('.hero h1')).toBeHidden();
    const pick = page
      .getByRole('navigation', { name: 'Targets' })
      .getByRole('button', { name: 'SmartHydro' });
    await pick.press('Enter');
    await stop(page, 'smart-hydro');
    await expect(card(page)).toBeVisible();
    await expect(card(page)).toBeFocused();
    await expect(page.locator('.md-score')).toHaveText('1-0');

    expect(errors).toEqual([]);
  });

  test('Next goes on to another project, and Escape back to the cannon', async ({ page }) => {
    const errors = await watch(page);
    await page.goto('/?world=matchday&3d=force#smart-hydro');
    await ready(page);
    await stop(page, 'smart-hydro');
    await expect(card(page)).toBeVisible();
    await page.getByRole('button', { name: 'Next: Odyssey' }).press('Enter');
    await stop(page, 'odyssey');
    await expect(card(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await stop(page, 'roam');
    expect(errors).toEqual([]);
  });

  test('keys drive the cannon and fire it', async ({ page }) => {
    const errors = await watch(page);
    await page.goto('/?world=matchday&3d=force');
    await ready(page);
    const sign = page.locator('.roam-sign', { hasText: 'SmartHydro' });
    const where = () => sign.getAttribute('style');
    // The first key takes the pitch.
    await page.keyboard.press('w');
    await stop(page, 'roam');
    await expect.poll(where, { timeout: 60_000 }).toContain('translate');
    const before = await where();
    await page.keyboard.down('ArrowUp');
    await expect.poll(where, { timeout: 60_000 }).not.toBe(before);
    await page.keyboard.up('ArrowUp');
    // Something is always straight ahead from the start: the big screen, or the goal under it.
    await page.keyboard.press('Space');
    await expect(html(page)).toHaveAttribute('data-roam-stop', /beautiful-you|contact/, {
      timeout: 60_000,
    });
    expect(errors).toEqual([]);
  });

  test('coming back, Space fires where the cannon points, not at the last button', async ({
    page,
  }) => {
    await page.goto('/?world=matchday&3d=force');
    await ready(page);
    await page.keyboard.press('Space');
    await stop(page, 'roam');
    const sheet = page.getByRole('navigation', { name: 'Targets' });
    const pick = sheet.getByRole('button', { name: 'SmartHydro' });
    await pick.press('Enter');
    await stop(page, 'smart-hydro');
    // Signs belong to the view from the cannon.
    await expect(page.locator('.roam-sign:not([hidden])')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await stop(page, 'roam');
    await expect(pick).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.roam-field')).toBeFocused();
  });

  test('Escape closes the menu before the open project', async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 900 });
    await page.goto('/?world=matchday&3d=force#odyssey');
    await ready(page);
    await stop(page, 'odyssey');
    const menu = page.locator('.menu-button');
    await menu.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await stop(page, 'odyssey');
    await page.keyboard.press('Escape');
    await stop(page, 'roam');
  });

  test('the opening words fit a short screen', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/?world=matchday&3d=force');
    await ready(page);
    const [name, header] = await Promise.all(
      ['.hero h1', '.site-header'].map((s) => page.locator(s).boundingBox()),
    );
    expect(name!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
  });

  test('contact links open the contact panel, on this page and from another', async ({ page }) => {
    await page.goto('/?world=matchday&3d=force');
    await ready(page);
    const email = page.locator('.contact-address');
    await expect(email).toBeHidden();
    await page.locator('.site-header .header-cta').click();
    await stop(page, 'contact');
    await expect(email).toBeVisible();
    await page.goto('/about');
    await page.goto('/?world=matchday&3d=force#contact');
    await ready(page);
    await stop(page, 'contact');
    await expect(email).toBeVisible();
  });

  test('leaving for another world puts the page back', async ({ page }) => {
    await page.goto('/?world=matchday&3d=force');
    await ready(page);
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'simple';
      document.dispatchEvent(new CustomEvent('worldchange'));
    });
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.locator('.roam-field, .roam-sheet, .roam-bar')).toHaveCount(0);
    await expect(html(page)).not.toHaveAttribute('data-roam-stop');
    await page.mouse.wheel(0, 900);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  });
});

test.describe('First Light, the beach you run along', () => {
  test.describe.configure({ timeout: 300_000 });
  test.use({ viewport: { width: 800, height: 600 } });

  const open = '/?world=first-light&3d=force';
  const stop = (page: Page, name: string) =>
    expect(html(page)).toHaveAttribute('data-roam-stop', name, { timeout: 90_000 });
  const card = (page: Page) =>
    page.locator('.waypoint-row[data-slug="smart-hydro"]').getByRole('link');
  /** Minutes past four: the clock follows the runner up the beach. */
  const clock = async (page: Page) => {
    const [h, m] = (await page.locator('.fl-clock span').first().innerText()).split(':');
    return (Number(h) - 4) * 60 + Number(m);
  };

  test('it fills the screen without scrolling, and stopping opens a project', async ({ page }) => {
    const errors = await watch(page);
    // Skips the runs between stops, which take minutes to draw on CI. The other tests run.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(open);
    await expect(page.locator('.hero h1')).toBeVisible();
    await ready(page);
    await page.mouse.wheel(0, 2000);
    expect(await page.evaluate(() => [scrollY, document.documentElement.scrollHeight])).toEqual([
      0,
      await page.evaluate(() => innerHeight),
    ]);
    await expect(card(page)).toBeHidden();

    await page.getByRole('button', { name: 'Start running' }).press('Enter');
    await stop(page, 'roam');
    await expect(page.locator('.hero h1')).toBeHidden();
    await page
      .getByRole('navigation', { name: 'Stops' })
      .getByRole('button', { name: 'SmartHydro' })
      .press('Enter');
    await stop(page, 'smart-hydro');
    await expect(card(page)).toBeVisible();
    await expect(card(page)).toBeFocused();
    await expect(page.locator('.fl-stops')).toHaveText('1 of 8 stops');

    await page.getByRole('button', { name: 'Next: Odyssey' }).press('Enter');
    await stop(page, 'odyssey');
    await expect(card(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await stop(page, 'roam');
    expect(errors).toEqual([]);
  });

  test('running up the beach brings the sun up, and running back sinks it', async ({ page }) => {
    const errors = await watch(page);
    await page.goto(open);
    await ready(page);
    const start = await clock(page);
    // The first key sets off. Short runs: CI draws the beach slowly, and he slows down with it.
    await page.keyboard.down('w');
    await stop(page, 'roam');
    await expect.poll(() => clock(page), { timeout: 90_000 }).toBeGreaterThan(start + 2);
    await page.keyboard.up('w');
    await page.keyboard.down('s');
    const turned = await clock(page);
    await expect.poll(() => clock(page), { timeout: 90_000 }).toBeLessThan(turned - 1);
    await page.keyboard.up('s');
    expect(errors).toEqual([]);
  });

  test('Space stops at whatever is near', async ({ page }) => {
    await page.goto(`${open}#principles`);
    await ready(page);
    await stop(page, 'principles');
    await expect(page.locator('.principles h2')).toBeVisible();
    await page.keyboard.press('Escape');
    await stop(page, 'roam');
    await expect(page.getByRole('button', { name: 'Stop here' })).toBeVisible();
    await page.keyboard.press('Space');
    await stop(page, 'principles');
  });

  test('steering calls off a run to a stop', async ({ page }) => {
    await page.goto(open);
    await ready(page);
    await page.getByRole('button', { name: 'Start running' }).press('Enter');
    await stop(page, 'roam');
    await page.locator('.roam-pick[data-place="contact"]').press('Enter');
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(6000);
    await page.keyboard.up('ArrowLeft');
    await stop(page, 'roam');
    await expect(page.locator('.contact-address')).toBeHidden();
  });

  test('the beach takes no dragging while something is open', async ({ page }) => {
    await page.goto(`${open}#about`);
    await ready(page);
    await stop(page, 'about');
    await page.mouse.move(700, 400);
    await page.mouse.down();
    await expect(html(page)).not.toHaveAttribute('data-world-grab');
    await page.mouse.up();
  });

  test('on a short phone every contact link can be scrolled to', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${open}#contact`);
    await ready(page);
    await stop(page, 'contact');
    const panel = page.locator('.contact-inner');
    await expect(panel).toHaveCSS('touch-action', 'pan-y');
    await panel.evaluate((e) => e.scrollTo(0, e.scrollHeight));
    const [last, footer] = await Promise.all(
      ['.contact-location', '.site-footer'].map((s) => page.locator(s).boundingBox()),
    );
    expect(last!.y + last!.height).toBeLessThanOrEqual(footer!.y);
  });
});

for (const { id } of WORLDS.filter((w) => w.load))
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ])
    test(`${id}: nothing on the page jumps when the 3D starts, ${width} wide`, async ({
      page,
      browserName,
    }) => {
      test.skip(browserName === 'webkit', 'only Chromium reports layout shifts');
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        const w = window as unknown as { shift: number };
        w.shift = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) w.shift += (e as unknown as { value: number }).value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(`/?world=${id}&3d=force`);
      await ready(page);
      await page.waitForTimeout(500);
      const shift = await page.evaluate(() => (window as unknown as { shift: number }).shift);
      expect(shift).toBeLessThan(0.02);
    });

test('if the 3D cannot be downloaded, the page goes back to the plain one', async ({ page }) => {
  await page.route(/engine\.[^/]*\.js/, (route) => route.abort());
  await page.goto('/?world=matchday&3d=force');
  await expect(html(page)).not.toHaveAttribute('data-world-on');
  await expect(page.locator('.waypoint-thumb').first()).toBeVisible();
});

test('without 3D the page is the plain one, and nothing 3D is downloaded', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => scripts.push(r.url()));
  await page.goto('/?3d=off');
  await page.waitForTimeout(2500);
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('.waypoint-thumb').first()).toBeVisible();
  expect(scripts.filter((u) => /three|engine/.test(u))).toEqual([]);
});

test('the simple world is a plain page that never downloads any 3D', async ({ page }) => {
  const errors = await watch(page);
  const scripts: string[] = [];
  page.on('request', (r) => scripts.push(r.url()));
  await page.goto('/?world=simple&3d=force');
  await page.waitForTimeout(2500);
  await expect(html(page)).toHaveAttribute('data-theme', 'simple');
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('.waypoint-thumb').first()).toBeVisible();
  expect(scripts.filter((u) => /three|engine/.test(u))).toEqual([]);
  expect(errors).toEqual([]);
});

test('the simple world follows the visitor’s light or dark setting', async ({ page }) => {
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/about?world=simple');
  const light = await paper();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(paper).not.toBe(light);
});

test('leaving a 3D world for the simple one stops the 3D, and going back starts it', async ({
  page,
}) => {
  const errors = await watch(page);
  const go = (id: string) =>
    page.evaluate((to) => {
      document.documentElement.dataset.theme = to;
      document.dispatchEvent(new CustomEvent('worldchange'));
    }, id);
  await page.goto('/?world=drawing-office&3d=force');
  await ready(page);
  await go('simple');
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(html(page)).not.toHaveAttribute('data-world-on');
  await expect(page.locator('.stage-controls')).toHaveCount(0);
  await go('drawing-office');
  await ready(page);
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('reduced motion keeps 3D off until it is asked for', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.removeItem('3d'));
  await page.goto('/?world=drawing-office');
  await page.waitForTimeout(2500);
  await expect(page.locator('canvas')).toHaveCount(0);
});

for (const path of ['/', '/about', '/work/stride']) {
  test(`choose a world by keyboard on ${path}, and it sticks`, async ({ page }) => {
    const errors = await watch(page);
    await page.goto(path);
    const before = (await html(page).getAttribute('data-theme'))!;
    await page.locator('.site-header [data-world-open]').focus();
    await page.keyboard.press('Enter');
    await expect(picker(page)).toBeVisible();
    await expect(picker(page).getByRole('radio')).toHaveCount(WORLDS.length);
    await expect(picker(page).getByRole('radio', { checked: true })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(picker(page)).toHaveCount(0, { timeout: 30_000 });
    await expect(html(page)).not.toHaveAttribute('data-theme', before);
    const after = (await html(page).getAttribute('data-theme'))!;
    await page.reload();
    await expect(html(page)).toHaveAttribute('data-theme', after);
    expect(errors).toEqual([]);
  });
}

test('Escape closes the picker, changes nothing and returns focus', async ({ page }) => {
  await page.goto('/about');
  const before = (await html(page).getAttribute('data-theme'))!;
  const trigger = page.locator('.site-header [data-world-open]');
  await trigger.click();
  await expect(picker(page)).toBeVisible();
  await expect(pick(page, 'Matchday')).toBeAttached();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(picker(page)).toHaveCount(0);
  await expect(html(page)).toHaveAttribute('data-theme', before);
  await expect(trigger).toBeFocused();
});

test('starting 3D part way down keeps the visitor on the same project', async ({ page }) => {
  await page.goto('/?world=drawing-office&3d=off');
  await page.evaluate(() => {
    history.replaceState(null, '', '/?3d=force');
    document
      .querySelector('.waypoint-row[data-slug="wishwreath"]')!
      .scrollIntoView({ block: 'center', behavior: 'instant' });
    document.dispatchEvent(new CustomEvent('world3dchange', { detail: true }));
  });
  await ready(page);
  await expect(page.locator('.waypoint[data-slug="wishwreath"]')).toBeInViewport();
});

test('changing your mind while a world loads leaves nothing of it behind', async ({ page }) => {
  const errors = await watch(page);
  // First Light puts a clock on the page while it is still being built.
  await page.goto('/?world=first-light&3d=force');
  await expect(html(page)).toHaveAttribute('data-world-ready', 'false', { timeout: 30_000 });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'drawing-office';
    document.dispatchEvent(new CustomEvent('worldchange'));
  });
  await ready(page);
  await page.waitForTimeout(1500);
  await expect(page.locator('.callouts').first()).toBeAttached();
  await expect(page.locator('.fl-clock')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a world link opens that world, but a later choice wins', async ({ page }) => {
  await page.goto('/about?world=first-light');
  await expect(html(page)).toHaveAttribute('data-theme', 'first-light');
  await page.locator('.site-header [data-world-open]').click();
  await expect(picker(page)).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(html(page)).toHaveAttribute('data-theme', 'matchday', { timeout: 30_000 });
  await expect(picker(page)).toHaveCount(0, { timeout: 30_000 });
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-theme', 'matchday');
  await page.goto('/about?world=nonsense');
  await expect(html(page)).toHaveAttribute('data-theme', 'matchday');
});
