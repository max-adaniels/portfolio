// Renders cv/cv.html to public/max-daniels-cv.pdf with Playwright's Chromium.
// Run: npm run cv
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const source = pathToFileURL(resolve('cv/cv.html')).href;
const out = resolve('public/max-daniels-cv.pdf');

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(source);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  console.log(`CV written to ${out}`);
} finally {
  await browser.close();
}
