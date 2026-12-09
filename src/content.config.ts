import { existsSync, readFileSync } from 'node:fs';
import { defineCollection, reference } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { parse } from 'yaml';
import { pageSchema, projectSchema, siteSchema } from './lib/schemas';

const SITE_FILE = 'src/content/site.yaml';

const site = defineCollection({
  loader: async () =>
    existsSync(SITE_FILE) ? [{ id: 'site', ...parse(readFileSync(SITE_FILE, 'utf8')) }] : [],
  schema: siteSchema,
});

const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/projects' }),
  schema: ({ image }) => projectSchema(image),
});

const caseStudies = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/case-studies' }),
  schema: z.object({ project: reference('projects') }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/pages' }),
  schema: ({ image }) => pageSchema(image),
});

export const collections = { site, projects, 'case-studies': caseStudies, pages };
