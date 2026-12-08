// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { remarkHeadingOrder } from './src/lib/remark-heading-order.ts';

const isLaunch = process.env.LAUNCH === '1' || process.env.npm_lifecycle_event === 'build:launch';

export default defineConfig({
  site: 'https://TBD.vercel.app',
  output: 'static',
  build: { format: 'file', inlineStylesheets: 'never' },
  integrations: [
    mdx(),
    // Privacy and 404 are noindex, so they stay out of the sitemap too.
    sitemap({ filter: (page) => !/\/(privacy|404)(\.html)?$/.test(new URL(page).pathname) }),
  ],
  markdown: { remarkPlugins: [remarkHeadingOrder] },
  vite: {
    build: { assetsInlineLimit: 0 },
    define: { 'import.meta.env.PUBLIC_DRAFT': JSON.stringify(!isLaunch) },
  },
});
