// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://TBD.vercel.app',
  output: 'static',
  build: { format: 'file', inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
