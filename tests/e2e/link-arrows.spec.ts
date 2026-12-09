import { expect, test } from '@playwright/test';
import { gotoClean } from './helpers';

// Arrows after underlined text links are inline-block ::after pseudo-elements: an underline
// does not carry into an inline-block, so the arrow is never underlined, and there is no
// whitespace between text and arrow to underline either. Empty alt text keeps screen readers
// from reading them out.
const cases = [
  { path: '/', el: '.hero-link', name: 'See the work', arrow: '↓' },
  { path: '/', el: '.about-teaser a', name: 'How I work', arrow: '→' },
  { path: '/work/odyssey', el: '.next-title', name: null, arrow: '→' },
];

for (const { path, el, name, arrow } of cases) {
  test(`${el} on ${path}: the arrow is not underlined and not read out`, async ({ page }) => {
    await gotoClean(page, path);
    const target = page.locator(el);
    const after = await target.evaluate((e) => {
      const s = getComputedStyle(e, '::after');
      return { display: s.display, content: s.content };
    });
    expect(after.display).toBe('inline-block');
    // A flex or grid link would blockify the arrow into an item, and underlines do carry
    // into flex items. The arrow's parent must lay it out inline.
    const parentDisplay = await target.evaluate((e) => getComputedStyle(e).display);
    expect(parentDisplay).toMatch(/^(inline|inline-block|block)$/);
    expect(after.content).toContain(arrow);
    // No arrow and no trailing space in the underlined text itself.
    const text = await target.evaluate((e) => e.textContent ?? '');
    expect(text).not.toMatch(/[→↓]/);
    expect(text).toBe(text.trim());
    if (name) await expect(page.getByRole('link', { name, exact: true })).toHaveCount(1);
  });
}
