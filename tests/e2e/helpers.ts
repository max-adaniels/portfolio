import type { Page } from '@playwright/test';

/** Clears storage for the origin, then navigates to `path`. */
export async function gotoClean(page: Page, path: string): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      /* storage may be blocked */
    }
  });
  await page.goto(path);
}
