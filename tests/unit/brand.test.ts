import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Blueprint look (chosen 2026-12-09): cool grey paper, navy ink, one cobalt accent,
// Archivo Expanded headings. Guards against drifting back to the cream/terracotta/serif look.
const tokens = readFileSync('src/styles/tokens.css', 'utf8').toLowerCase();
const fonts = readFileSync('src/styles/fonts.css', 'utf8');

test('light and dark palettes are Blueprint', () => {
  for (const hex of ['#f2f4f7', '#141c2b', '#2442c9', '#0e1522', '#e6ebf3', '#8fa8ff'])
    expect(tokens).toContain(hex);
  for (const old of ['#f5f2eb', '#b0441c', '#141311', '#e2774b']) expect(tokens).not.toContain(old);
});

test('headings use Archivo Expanded', () => {
  expect(tokens).toMatch(/--font-display:\s*'archivo expanded'/);
  expect(fonts).toContain("font-family: 'Archivo Expanded'");
  expect(fonts).toContain('font-stretch: 125%');
  expect(existsSync('public/fonts/Archivo-OFL.txt')).toBe(true);
});

test('Zodiak is gone', () => {
  expect(fonts).not.toMatch(/zodiak/i);
  expect(existsSync('public/fonts/Zodiak-Regular.woff2')).toBe(false);
  expect(readFileSync('src/layouts/BaseLayout.astro', 'utf8')).not.toMatch(/zodiak/i);
  expect(readFileSync('src/pages/og/[slug].png.ts', 'utf8')).not.toMatch(/zodiak/i);
});
