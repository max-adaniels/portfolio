import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// The public CV is built from cv/cv.html by `npm run cv`. Anyone can download it once the
// site is live, so it must not carry anything that is risky to publish.
const html = () => readFileSync('cv/cv.html', 'utf8');

test('no phone number', () => {
  expect(html()).not.toMatch(/\+\d{2}[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{4}/);
  expect(html()).not.toMatch(/\b0\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/);
});

test('links to the real LinkedIn profile, not the old short one', () => {
  expect(html()).toContain('https://www.linkedin.com/in/max-daniels-934231320/');
  expect(html()).not.toMatch(/linkedin\.com\/in\/max-daniels["'<\s/]/);
});

test('does not name the SmartHydro client site', () => {
  expect(html()).not.toMatch(/Emeris NMB/);
});

test('keeps the public contact details', () => {
  expect(html()).toContain('mailto:maxadaniels@icloud.com');
  expect(html()).toContain('https://github.com/max-adaniels');
});
