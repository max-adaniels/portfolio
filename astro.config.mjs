// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { remarkHeadingOrder } from './src/lib/remark-heading-order.ts';

const isLaunch = process.env.LAUNCH === '1' || process.env.npm_lifecycle_event === 'build:launch';

export default defineConfig({
  site: 'https://TBD.vercel.app',
  output: 'static',
  build: { format: 'file', inlineStylesheets: 'never' },
  integrations: [mdx()],
  markdown: { remarkPlugins: [remarkHeadingOrder] },
  vite: {
    build: { assetsInlineLimit: 0 },
    define: { 'import.meta.env.PUBLIC_DRAFT': JSON.stringify(!isLaunch) },
  },
});
