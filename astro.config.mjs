// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import { remarkHeadingOrder } from './src/lib/remark-heading-order.ts';

const isLaunch = process.env.LAUNCH === '1' || process.env.npm_lifecycle_event === 'build:launch';

export default defineConfig({
  site: 'https://max-daniels.vercel.app',
  output: 'static',
  build: { format: 'file', inlineStylesheets: 'never' },
  // Astro 7 defaults to 'jsx', which drops the space between inline elements on separate
  // lines. Keep the HTML whitespace the site was designed and tested with.
  compressHTML: true,
  integrations: [
    mdx(),
    // Privacy and 404 are noindex, so they stay out of the sitemap too.
    sitemap({ filter: (page) => !/\/(privacy|404)(\.html)?$/.test(new URL(page).pathname) }),
  ],
  // The heading-order check is a remark plugin, so keep the remark processor (Astro 7's
  // default is Sätteri). MDX inherits this.
  markdown: { processor: unified(), remarkPlugins: [remarkHeadingOrder] },
  vite: {
    // NO_HMR=1: several people editing at once, without reloading each other's pages.
    server: { hmr: process.env.NO_HMR ? false : undefined },
    build: { assetsInlineLimit: 0 },
    define: { 'import.meta.env.PUBLIC_DRAFT': JSON.stringify(!isLaunch) },
  },
});
