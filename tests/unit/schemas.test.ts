import { describe, expect, test } from 'vitest';
import type { ImageFunction } from 'astro/content/config';
import { z } from 'astro/zod';
import {
  PROJECT_SLUGS,
  pageSchema,
  projectCollectionRefinement,
  projectSchema,
  siteSchema,
} from '../../src/lib/schemas';

// A plain string stands in for Astro's image() so the schema can be tested without files.
const image = (() => z.string()) as unknown as ImageFunction;
const schema = projectSchema(image);

const smartHydro = {
  slug: 'smart-hydro',
  title: 'SmartHydro',
  order: 1,
  outcome: 'Rural farmers can run their tower from a phone, even offline.',
  summary: 'An IoT hydroponics tower for rural farmers.',
  kind: ['iot', 'mobile', 'hardware'],
  year: 2025,
  status: 'complete',
  team: { size: 6, context: 'Client project', myPart: ['Android app + Simple Mode'] },
  client: { name: 'Emeris', permission: false },
  links: { video: 'TBD', repoNote: 'Available on request' },
  thumbnail: { src: 'thumb.png', alt: 'SmartHydro app home screen' },
  hero: { src: 'hero.png', alt: 'SmartHydro app home screen' },
  stack: ['Kotlin', 'ESP32'],
};

const parse = (over: Record<string, unknown>) => schema.safeParse({ ...smartHydro, ...over });

describe('projectSchema', () => {
  test('accepts a valid SmartHydro fixture', () => {
    expect(schema.safeParse(smartHydro).success).toBe(true);
  });
  test('rejects a team project without myPart', () => {
    expect(parse({ team: { size: 6, myPart: [] } }).success).toBe(false);
  });
  test('accepts a solo project without myPart', () => {
    expect(parse({ team: { size: 1 } }).success).toBe(true);
  });
  test('rejects status live without links.live', () => {
    expect(parse({ status: 'live', links: {} }).success).toBe(false);
  });
  test('accepts status live with links.live', () => {
    expect(parse({ status: 'live', links: { live: 'https://example.com' } }).success).toBe(true);
  });
  test('rejects a metric without source', () => {
    expect(parse({ metrics: [{ label: 'Cost', value: '-40%' }] }).success).toBe(false);
  });
  test('rejects a summary of 281 characters', () => {
    expect(parse({ summary: 'a'.repeat(281) }).success).toBe(false);
    expect(parse({ summary: 'a'.repeat(280) }).success).toBe(true);
  });
  test('rejects an outcome over 110 characters', () => {
    expect(parse({ outcome: 'a'.repeat(111) }).success).toBe(false);
  });
  test('rejects empty alt text', () => {
    expect(parse({ hero: { src: 'hero.png', alt: '' } }).success).toBe(false);
    expect(parse({ hero: { src: 'hero.png', alt: '   ' } }).success).toBe(false);
  });
  test('rejects an unknown slug', () => {
    expect(parse({ slug: 'portfolio' }).success).toBe(false);
  });
  test('rejects a non-url link that is not TBD', () => {
    expect(parse({ links: { video: 'soon' } }).success).toBe(false);
  });
  test('accepts optional decisions, argument and beforeAfter', () => {
    const ok = parse({
      decisions: ['Bluetooth fallback when offline'],
      argument: [{ topic: 'Icon', mine: 'TBD', theirs: 'TBD', final: 'TBD', verdict: 'Conceded' }],
      beforeAfter: [
        {
          before: 'b.png',
          after: 'a.png',
          alt: 'Home page',
          viewport: 'desktop',
          url: 'example.com',
        },
      ],
    });
    expect(ok.success).toBe(true);
  });
});

test('PROJECT_SLUGS lists the five projects in order', () => {
  expect(PROJECT_SLUGS).toEqual([
    'smart-hydro',
    'odyssey',
    'beautiful-you',
    'wishwreath',
    'stride',
  ]);
});

test('projectCollectionRefinement reports a duplicate order', () => {
  const errors = projectCollectionRefinement([
    { slug: 'smart-hydro', order: 2 },
    { slug: 'odyssey', order: 2 },
  ]);
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain('order 2');
});

test('projectCollectionRefinement reports a duplicate slug', () => {
  const errors = projectCollectionRefinement([
    { slug: 'odyssey', order: 1 },
    { slug: 'odyssey', order: 2 },
  ]);
  expect(errors[0]).toContain('odyssey');
});

describe('siteSchema', () => {
  const site = {
    name: 'Max Daniels',
    positioning: 'I take messy processes and make simple tools.',
    whatIDo: 'Software engineer.',
    principles: [
      { title: 'A', body: 'a' },
      { title: 'B', body: 'b' },
      { title: 'C', body: 'c' },
    ],
    email: 'TBD',
    linkedin: 'TBD',
    github: 'https://github.com/max-adaniels',
    siteRepo: 'https://github.com/max-adaniels/portfolio',
    location: 'South Africa · SAST (UTC+2)',
    cvPath: '/max-daniels-cv.pdf',
    contactMicrocopy: 'Tell me.',
    footerLines: ['One'],
    easterEggs: {
      copyrightTooltip: 'x',
      notFoundTitle: 'x',
      notFoundLine: 'x',
      consoleMessage: 'x',
    },
  };
  test('accepts TBD email and linkedin in draft', () => {
    expect(siteSchema.safeParse(site).success).toBe(true);
  });
  test('rejects a bad email', () => {
    expect(siteSchema.safeParse({ ...site, email: 'nope' }).success).toBe(false);
  });
  test('requires exactly three principles', () => {
    expect(siteSchema.safeParse({ ...site, principles: site.principles.slice(0, 2) }).success).toBe(
      false,
    );
  });
  test('rejects a positioning line over 90 characters', () => {
    expect(siteSchema.safeParse({ ...site, positioning: 'a'.repeat(91) }).success).toBe(false);
  });
});

test('pageSchema caps description at 160', () => {
  const page = pageSchema(image);
  expect(page.safeParse({ title: 'About', description: 'a'.repeat(160) }).success).toBe(true);
  expect(page.safeParse({ title: 'About', description: 'a'.repeat(161) }).success).toBe(false);
});
