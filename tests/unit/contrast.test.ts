import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contrastRatio } from '../../src/lib/contrast';

const css = readFileSync('src/styles/tokens.css', 'utf8');

function block(selector: string): Record<string, string> {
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

describe.each([
  ['light', ':root {'],
  ['dark', "[data-theme='dark']"],
])('%s theme', (_name, selector) => {
  const t = block(selector);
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

test('system-dark block repeats the dark values', () => {
  const sys = css.slice(css.indexOf('prefers-color-scheme: dark'));
  expect(sys).toContain(':root:not([data-theme])');
  for (const hex of Object.values(block("[data-theme='dark']")))
    expect(sys.toLowerCase()).toContain(hex.toLowerCase());
});
