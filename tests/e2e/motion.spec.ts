import { expect, test, type Locator } from '@playwright/test';
import { gotoClean } from './helpers';

const after = (el: Locator, prop: string) =>
  el.evaluate((a, p) => getComputedStyle(a, '::after').getPropertyValue(p), prop);
const SHOWN = 'matrix(1, 0, 0, 1, 0, 0)';

test.describe('nav underline', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('nav underline is hidden at rest and drawn on hover', async ({ page }) => {
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    const bar = link.locator('.nav-label');
    expect(await after(bar, 'transform')).toBe('matrix(0, 0, 0, 1, 0, 0)');
    expect(await after(bar, 'transition-property')).toContain('transform');
    await link.hover();
    await expect.poll(() => after(bar, 'transform')).toBe(SHOWN);
  });

  test('nav underline shows on keyboard focus', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'WebKit Tab skips links unless the OS setting is on');
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    const bar = link.locator('.nav-label');
    for (let i = 0; i < 10 && !(await link.evaluate((a) => a === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(link).toBeFocused();
    await expect.poll(() => after(bar, 'transform')).toBe(SHOWN);
  });

  test('nav link does not move on hover', async ({ page }) => {
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    const before = await link.boundingBox();
    await link.hover();
    await page.waitForTimeout(300);
    expect(await link.boundingBox()).toEqual(before);
  });

  test('nav underline is as wide as the link text', async ({ page }) => {
    await gotoClean(page, '/');
    const widths = await page.locator('.nav-links a').evaluateAll((links) =>
      links.map((a) => {
        const range = document.createRange();
        range.selectNodeContents(a);
        const text = range.getBoundingClientRect().width;
        const host = a.querySelector('.nav-label') ?? a;
        const bar = parseFloat(getComputedStyle(host, '::after').width);
        return { text: Math.round(text), bar: Math.round(bar) };
      }),
    );
    for (const w of widths) expect(w.bar).toBe(w.text);
  });

  test('nav underline shows without motion under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoClean(page, '/');
    const link = page.locator('.nav-links a').first();
    const bar = link.locator('.nav-label');
    await link.hover();
    expect(await after(bar, 'transform')).toBe(SHOWN);
    expect(await after(bar, 'transition-duration')).toBe('0s');
  });
});

test('body links ease their underline', async ({ page }) => {
  await gotoClean(page, '/about');
  const link = page.locator('main a:not(.btn)').first();
  const style = await link.evaluate((a) => {
    const s = getComputedStyle(a);
    return { prop: s.transitionProperty, dur: s.transitionDuration };
  });
  expect(style.prop).toContain('text-decoration-thickness');
  expect(style.dur.startsWith('0.15s')).toBe(true);
});

test('next project title eases its underline', async ({ page }) => {
  await gotoClean(page, '/work/smart-hydro');
  const prop = await page
    .locator('.next-title')
    .evaluate((t) => getComputedStyle(t).transitionProperty);
  expect(prop).toContain('text-decoration-thickness');
});

test.describe('mobile menu', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('mobile menu fades in when opened', async ({ page }) => {
    await gotoClean(page, '/');
    await page.locator('.menu-button').click();
    const name = await page
      .locator('.header-nav')
      .evaluate((n) => getComputedStyle(n).animationName);
    expect(name).toBe('menu-in');
  });

  test('mobile menu opens at once under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoClean(page, '/');
    await page.locator('.menu-button').click();
    const name = await page
      .locator('.header-nav')
      .evaluate((n) => getComputedStyle(n).animationName);
    expect(name).toBe('none');
    await expect(page.locator('.nav-links a').first()).toBeVisible();
  });
});

// Records "pseudo|animation" for every view-transition animation while one runs.
const recordTransitions = () => {
  const w = window as unknown as { __vt: Set<string> };
  w.__vt = new Set();
  const grab = () =>
    document.getAnimations().forEach((a) => {
      const pseudo = (a.effect as KeyframeEffect | null)?.pseudoElement;
      if (pseudo) w.__vt.add(`${pseudo}|${(a as CSSAnimation).animationName}`);
    });
  window.addEventListener('pagereveal', () => requestAnimationFrame(grab));
  const iv = setInterval(grab, 16);
  setTimeout(() => clearInterval(iv), 3000);
};
const recorded = (page: import('@playwright/test').Page) =>
  page.evaluate(() => [...(window as unknown as { __vt: Set<string> }).__vt]);

test('opening the lightbox does not use the page drift', async ({ page }) => {
  await gotoClean(page, '/');
  await page.evaluate(recordTransitions);
  await page.locator('.waypoint[data-slug]').first().click();
  await expect(page.locator('#project-lightbox')).toBeVisible();
  await page.waitForTimeout(600);
  expect((await recorded(page)).filter((n) => n.endsWith('|page-in'))).toEqual([]);
});

test('page navigation drifts the main content only', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Cross-document view transitions need Chromium here');
  await page.addInitScript(recordTransitions);
  await gotoClean(page, '/');
  await page.locator('.nav-links a[href="/about"]').click();
  await page.waitForURL('**/about');
  await expect.poll(() => recorded(page)).toContain('::view-transition-new(page-main)|page-in');
  expect(await recorded(page)).not.toContain('::view-transition-new(root)|page-in');
});

test.describe('lightbox motion', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const openFirst = async (page: import('@playwright/test').Page) => {
    await gotoClean(page, '/');
    await page.locator('.waypoint[data-slug]').first().click();
    await expect(page.locator('#project-lightbox')).toHaveAttribute('open', '');
  };
  const content = (page: import('@playwright/test').Page) =>
    page.locator('.lb-content').evaluate((c) => {
      const s = getComputedStyle(c);
      return `${s.animationName} ${s.getPropertyValue('--lb-dx').trim()}`;
    });

  test('next slides in from the right', async ({ page }) => {
    await openFirst(page);
    await page.locator('.lb-next').click();
    await expect.poll(() => content(page)).toBe('lb-slide 24px');
  });

  test('previous slides in from the left', async ({ page }) => {
    await openFirst(page);
    await page.locator('.lb-prev').click();
    await expect.poll(() => content(page)).toBe('lb-slide -24px');
  });

  test('rapid browsing lands on the last project asked for', async ({ page }) => {
    await openFirst(page);
    const target = page.locator('.waypoint[data-slug]').nth(3);
    const slug = await target.getAttribute('data-slug');
    const title = (await target.locator('.waypoint-title').textContent())!.trim();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('#lb-title')).toHaveText(title);
    await page.waitForTimeout(600);
    await expect(page.locator('#lb-title')).toHaveText(title);
    expect(page.url()).toContain(`/work/${slug}`);
  });

  const morphed = async (page: import('@playwright/test').Page) =>
    (await recorded(page)).some((n) => n.startsWith('::view-transition-group(lb-hero)'));

  test('closing morphs the image back into its card', async ({ page }) => {
    await openFirst(page);
    await page.waitForTimeout(600);
    await page.evaluate(recordTransitions);
    await page.locator('.lb-close').click();
    await expect(page.locator('#project-lightbox')).not.toHaveAttribute('open', '');
    await page.waitForTimeout(600);
    expect(await morphed(page)).toBe(true);
  });

  test('closing far from the card does not morph', async ({ page }) => {
    await openFirst(page);
    await page.keyboard.press('ArrowLeft');
    const last = page.locator('.waypoint[data-slug]').last();
    await expect(page).toHaveURL(new RegExp(`/work/${await last.getAttribute('data-slug')}$`));
    const top = await last.evaluate((a) => a.getBoundingClientRect().top);
    test.skip(top < 800, 'the last card is on screen at this size');
    await page.waitForTimeout(600);
    await page.evaluate(recordTransitions);
    await page.keyboard.press('Escape');
    await expect(page.locator('#project-lightbox')).not.toHaveAttribute('open', '');
    await page.waitForTimeout(600);
    expect(await morphed(page)).toBe(false);
  });

  test('with motion on, Back closes, restores scroll and focus', async ({ page }) => {
    await gotoClean(page, '/');
    const second = page.locator('.waypoint[data-slug]').nth(1);
    await second.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => window.scrollY);
    await second.click();
    await expect(page.locator('#project-lightbox')).toHaveAttribute('open', '');
    await page.goBack();
    await expect(page.locator('#project-lightbox')).not.toHaveAttribute('open', '');
    await expect(second).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('with motion on, a card clicked mid-close opens and stays open', async ({ page }) => {
    await openFirst(page);
    await page.locator('.lb-close').click();
    const b = page.locator('.waypoint[data-slug]').nth(1);
    const title = (await b.locator('.waypoint-title').textContent())!.trim();
    await b.click();
    await page.waitForTimeout(1000);
    await expect(page.locator('#project-lightbox')).toHaveAttribute('open', '');
    await expect(page.locator('#lb-title')).toHaveText(title);
  });

  test('a browse still loading when the lightbox closes does not touch history', async ({
    page,
  }) => {
    await openFirst(page);
    await page.waitForTimeout(600);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    await expect(page.locator('#project-lightbox')).not.toHaveAttribute('open', '');
    expect(new URL(page.url()).pathname).toBe('/');
    expect(
      await page.evaluate(() => (history.state as { lightbox?: string } | null)?.lightbox),
    ).toBeFalsy();
  });

  test('closing twice during the morph keeps the card names for page morphs', async ({ page }) => {
    await openFirst(page);
    await page.waitForTimeout(600);
    await page.locator('.lb-close').click();
    await page.locator('.lb-close').dispatchEvent('click');
    await page.waitForTimeout(1200);
    const names = await page
      .locator('.waypoint[data-slug]')
      .evaluateAll((cards) =>
        cards.map((a) => [
          a.getAttribute('data-slug'),
          a.querySelector('img')!.style.viewTransitionName,
        ]),
      );
    for (const [slug, name] of names) expect(name).toBe(`thumb-${slug}`);
  });

  test('the hidden lightbox cannot be clicked through while it closes', async ({ page }) => {
    await openFirst(page);
    await page.waitForTimeout(600);
    const story = await page.locator('.lb-story').boundingBox();
    await page.locator('.lb-close').click();
    await page.mouse.click(story!.x + story!.width / 2, story!.y + story!.height / 2);
    await page.waitForTimeout(1200);
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('reopening after browsing does not replay the slide', async ({ page }) => {
    await openFirst(page);
    await page.locator('.lb-next').click();
    await expect.poll(() => content(page)).toBe('lb-slide 24px');
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await expect(page.locator('#project-lightbox')).not.toHaveAttribute('open', '');
    await page.waitForTimeout(600);
    await page.locator('.waypoint[data-slug]').first().click();
    await expect(page.locator('#project-lightbox')).toHaveAttribute('open', '');
    expect((await content(page)).split(' ')[0]).toBe('none');
  });
});

test.describe('theme switch', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const armDurations = () => {
    const w = window as unknown as { __durs: Record<string, number> };
    w.__durs = {};
    const iv = setInterval(
      () =>
        document.getAnimations().forEach((a) => {
          const p = (a.effect as KeyframeEffect | null)?.pseudoElement;
          if (p) w.__durs[p] = Number(a.effect!.getTiming().duration);
        }),
      16,
    );
    setTimeout(() => clearInterval(iv), 1500);
  };
  const durations = (page: import('@playwright/test').Page) =>
    page.evaluate(() => (window as unknown as { __durs: Record<string, number> }).__durs);

  test('theme switch crossfades', async ({ page }) => {
    await gotoClean(page, '/');
    const before = await page.locator('html').getAttribute('data-theme');
    await page.evaluate(armDurations);
    await page.locator('.theme-toggle').first().click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', before ?? 'none');
    await expect.poll(async () => (await durations(page))['::view-transition-old(root)']).toBe(250);
  });

  test('theme switch under reduced motion flips at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoClean(page, '/');
    const before = await page.locator('html').getAttribute('data-theme');
    await page.evaluate(armDurations);
    await page.locator('.theme-toggle').first().click();
    const after = await page.locator('html').getAttribute('data-theme');
    expect(after).not.toBe(before);
    await page.waitForTimeout(500);
    expect(await durations(page)).toEqual({});
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(after);
  });
});

test('under the hood slides open', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'interpolate-size is Chromium-only for now');
  await gotoClean(page, '/work/smart-hydro');
  const prop = await page
    .locator('.under-the-hood')
    .evaluate((d) => getComputedStyle(d, '::details-content').transitionProperty);
  expect(prop).toContain('block-size');
});

test('under the hood opens in every browser', async ({ page }) => {
  await gotoClean(page, '/work/smart-hydro');
  await page.locator('.under-the-hood summary').click();
  await expect(page.locator('.under-the-hood .uth-body')).toBeVisible();
});

test('route dots ease their fill', async ({ page }) => {
  await gotoClean(page, '/');
  await expect(page.locator('html')).toHaveAttribute('data-route-animate', /.+/);
  const s = await page
    .locator('.waypoint-dot')
    .last()
    .evaluate((d) => {
      const read = () => {
        const cs = getComputedStyle(d);
        return { prop: cs.transitionProperty, dur: cs.transitionDuration };
      };
      const empty = read();
      d.classList.add('is-reached');
      return { empty, reached: read() };
    });
  // Filling eases; an empty dot (including the switch to animate mode on load) stays instant.
  expect(s.reached.prop).toContain('background-color');
  expect(s.reached.dur.startsWith('0.24s')).toBe(true);
  expect(s.empty.prop).not.toContain('background-color');
});

test('copy email button eases its colour', async ({ page }) => {
  await gotoClean(page, '/');
  const prop = await page
    .locator('[data-copy]')
    .first()
    .evaluate((b) => getComputedStyle(b).transitionProperty);
  expect(prop).toContain('border-color');
  expect(prop.split(', ')).toContain('color');
});
