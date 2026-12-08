// @ts-check
import { defineConfig } from 'astro/config';

const isLaunch = process.env.LAUNCH === '1' || process.env.npm_lifecycle_event === 'build:launch';

export default defineConfig({
  site: 'https://TBD.vercel.app',
  output: 'static',
  build: { format: 'file', inlineStylesheets: 'never' },
  vite: {
    build: { assetsInlineLimit: 0 },
    define: { 'import.meta.env.PUBLIC_DRAFT': JSON.stringify(!isLaunch) },
  },
});
