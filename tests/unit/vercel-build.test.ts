import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildScriptFor } from '../../scripts/vercel-build';

test('production deploys run the launch build; previews allow drafts', () => {
  expect(buildScriptFor({ VERCEL_ENV: 'production' })).toBe('build:launch');
  expect(buildScriptFor({ VERCEL_ENV: 'preview' })).toBe('build');
  expect(buildScriptFor({})).toBe('build');
});

test('Vercel is told to use it', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  expect(vercel.buildCommand).toBe('npm run build:vercel');
  expect(pkg.scripts['build:vercel']).toBe('tsx scripts/vercel-build.ts');
});
