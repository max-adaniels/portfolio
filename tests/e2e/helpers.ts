import type { Page } from '@playwright/test';

/**
 * Clears storage for the origin, then navigates to `path`. 3D stays off, as in the config's
 * storageState: these tests are about the page, and worlds.spec.ts covers the scenes.
 */
export async function gotoClean(page: Page, path: string): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('3d', 'off');
    } catch {
      /* storage may be blocked */
    }
  });
  await page.goto(path);
}
