import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The metric-matched fallbacks stop the page jumping while the web fonts load. They only work
// if one of their local() fonts exists on the visitor's system: Arial/Helvetica (Windows, Mac),
// Liberation Sans or Arimo (Linux, ChromeOS: same metrics as Arial) and Roboto (Android).
// Without the Linux ones, Lighthouse on GitHub's runners measured a 0.21 layout shift.
const css = readFileSync('src/styles/fonts.css', 'utf8');

function srcOf(family: string): string {
  const block = css.split('@font-face').find((b) => b.includes(`font-family: '${family}'`));
  if (!block) throw new Error(`no @font-face for ${family}`);
  return /src:\s*([^;]+);/.exec(block)![1];
}

describe.each(['Archivo Fallback', 'Atkinson Fallback'])('%s', (family) => {
  for (const local of ['Arial', 'Helvetica', 'Liberation Sans', 'Arimo', 'Roboto']) {
    it(`falls back to local ${local}`, () => {
      expect(srcOf(family)).toContain(`local('${local}')`);
    });
  }

  it('lists the Arial-metric fonts before Roboto, whose metrics differ', () => {
    const src = srcOf(family);
    expect(src.indexOf("local('Arimo')")).toBeLessThan(src.indexOf("local('Roboto')"));
    expect(src.indexOf("local('Liberation Sans')")).toBeLessThan(src.indexOf("local('Roboto')"));
  });
});
