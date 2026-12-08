import { expect, test } from '@playwright/test';

const SLUGS = ['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride'];
const PAGES = ['/', '/about', '/privacy', ...SLUGS.map((s) => `/work/${s}`)];

test('every page has a unique title, a short description and a social card', async ({
  page,
  request,
}) => {
  const titles = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    const title = await page.title();
    expect(title, path).not.toBe('');
    titles.add(title);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.length, path).toBeGreaterThan(0);
    expect(description!.length, path).toBeLessThanOrEqual(160);
    await expect(page.locator('link[rel="canonical"]'), path).toHaveCount(1);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    const res = await request.get(new URL(og!).pathname);
    expect(res.status(), og!).toBe(200);
    expect(res.headers()['content-type']).toContain('image/png');
  }
  expect(titles.size).toBe(PAGES.length);
});

test('home has Person JSON-LD', async ({ page }) => {
  await page.goto('/');
  const raw = await page.locator('script[type="application/ld+json"]').textContent();
  const data = JSON.parse(raw!);
  expect(data['@type']).toBe('Person');
  expect(data.jobTitle).toBe('Software engineer');
  expect(data.sameAs).toContain('https://github.com/max-adaniels');
});

test('sitemap lists the case studies, not the private pages', async ({ request }) => {
  const index = await request.get('/sitemap-index.xml');
  expect(index.status()).toBe(200);
  const loc = (await index.text()).match(/<loc>([^<]+)<\/loc>/)![1];
  const map = await (await request.get(new URL(loc).pathname)).text();
  for (const slug of SLUGS) expect(map).toContain(`/work/${slug}`);
  expect(map).not.toContain('/privacy');
});

test('robots.txt points to the sitemap', async ({ request }) => {
  const res = await request.get('/robots.txt');
  expect(res.status()).toBe(200);
  expect(await res.text()).toMatch(/^Sitemap: https?:\/\/.+\/sitemap-index\.xml$/m);
});

test('no cookies anywhere', async ({ page, context }) => {
  const setCookie: string[] = [];
  page.on('response', (r) => {
    if (r.headers()['set-cookie']) setCookie.push(r.url());
  });
  for (const path of PAGES) await page.goto(path);
  expect(setCookie).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});
