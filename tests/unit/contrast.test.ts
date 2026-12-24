import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contrastRatio } from '../../src/lib/contrast';
import { WORLDS } from '../../src/worlds/registry';

const css = readFileSync('src/styles/tokens.css', 'utf8');

function block(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  expect(start, `missing ${selector}`).toBeGreaterThan(-1);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]),
  );
}

test('contrastRatio matches the measured ink/paper value', () => {
  expect(Math.round(contrastRatio('#1D1C1A', '#F5F2EB') * 100) / 100).toBe(15.23);
});

const worldCss = (id: string) => readFileSync(`src/worlds/${id}/theme.css`, 'utf8');

describe.each([
  ['no-JS light', css, ':root {'],
  ['no-JS dark', css, ':root:not([data-theme])'],
  // The simple world has no colours of its own: it uses the two sets above.
  ...WORLDS.filter((w) => w.load).map(({ id }) => [id, worldCss(id), `html[data-theme='${id}'] {`]),
])('%s theme', (_name, source, selector) => {
  const t = block(source, selector);
  test('text and UI pairs meet their targets', () => {
    expect(contrastRatio(t.ink, t.paper)).toBeGreaterThanOrEqual(15);
    expect(contrastRatio(t['ink-muted'], t.paper)).toBeGreaterThanOrEqual(6);
    expect(contrastRatio(t.accent, t.paper)).toBeGreaterThanOrEqual(5);
    expect(contrastRatio(t['on-accent'], t.accent)).toBeGreaterThanOrEqual(5.5);
    expect(contrastRatio(t.success, t.paper)).toBeGreaterThanOrEqual(5.5);
    expect(contrastRatio(t['border-strong'], t.paper)).toBeGreaterThanOrEqual(3);
  });
  test('text tokens pass AA on paper-raised', () => {
    for (const k of ['ink', 'ink-muted', 'accent', 'success']) {
      expect(contrastRatio(t[k], t['paper-raised']), k).toBeGreaterThanOrEqual(4.5);
    }
  });
});
