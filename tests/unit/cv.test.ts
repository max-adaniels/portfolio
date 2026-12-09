import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { cvExists } from '../../src/lib/cv';

test('cvExists is true only when the file is in public/', () => {
  const root = mkdtempSync(join(tmpdir(), 'cv-'));
  mkdirSync(join(root, 'public'));
  expect(cvExists('/max-daniels-cv.pdf', root)).toBe(false);
  writeFileSync(join(root, 'public', 'max-daniels-cv.pdf'), '%PDF');
  expect(cvExists('/max-daniels-cv.pdf', root)).toBe(true);
});
