import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { parse } from 'yaml';

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
}

function imagePaths(value: unknown): string[] {
  if (typeof value === 'string') return /\.(png|jpe?g|webp|avif)$/i.test(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(imagePaths);
  if (value && typeof value === 'object') return Object.values(value).flatMap(imagePaths);
  return [];
}

test('wishwreath images come only from demo/', () => {
  const data = parse(readFileSync('src/content/projects/wishwreath.yaml', 'utf8'));
  const paths = imagePaths(data);
  expect(paths.length).toBeGreaterThan(0);
  for (const p of paths) expect(p).toContain('/wishwreath/demo/');
});

test('banned phrases absent', () => {
  const banned =
    /passionate|pixel-perfect|cutting-edge|seamless|leverage|Hi, I'm Max|crafting digital experiences/i;
  const hits = files('src/content').filter((f) => banned.test(readFileSync(f, 'utf8')));
  expect(hits).toEqual([]);
});

test('team credit wording is verbatim', () => {
  const sh = parse(readFileSync('src/content/projects/smart-hydro.yaml', 'utf8'));
  const od = parse(readFileSync('src/content/projects/odyssey.yaml', 'utf8'));
  expect(sh.team.myPart.join('; ')).toBe('Android app + Simple Mode; firmware / hardware');
  expect(od.team.myPart.join('; ')).toBe(
    'design system + UI; login, settings, language and notifications; backend / API work',
  );
});
