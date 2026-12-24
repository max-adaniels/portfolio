import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5199',
    // Page tests run without the 3D scenes; worlds.spec.ts turns them on with ?3d=force.
    storageState: {
      cookies: [],
      origins: [{ origin: 'http://localhost:5199', localStorage: [{ name: '3d', value: 'off' }] }],
    },
  },
  webServer: {
    command: 'npm run build && npm run preview',
    port: 5199,
    reuseExistingServer: false,
    timeout: 240_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
