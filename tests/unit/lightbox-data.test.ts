import { describe, expect, test } from 'vitest';
import { lightboxJson, toLightboxItems, type LightboxItem } from '../../src/lib/lightbox-data';

const image: LightboxItem['image'] = {
  src: '/a.webp',
  srcset: '/a.webp 800w',
  sizes: '100vw',
  width: 1600,
  height: 1000,
  alt: 'Alt',
};

const base = {
  outcome: 'o',
  kind: ['web'],
  year: 2026,
  team: { size: 1, myPart: [] },
  thumbnail: { src: 'x', alt: 'x' },
  hero: { src: 'x', alt: 'x' },
  stack: ['x'],
  heroImage: image,
};

const projects = [
  {
    ...base,
    slug: 'stride',
    title: 'Stride',
    order: 5,
    status: 'in-progress',
    summary: 'Stride summary',
    links: { repoNote: 'Repo public when finished' },
  },
  {
    ...base,
    slug: 'smart-hydro',
    title: 'SmartHydro',
    order: 1,
    status: 'complete',
    kind: ['iot', 'mobile', 'hardware'],
    summary: 'SH summary',
    links: { video: 'https://v' },
  },
  {
    ...base,
    slug: 'beautiful-you',
    title: 'Beautiful You',
    order: 3,
    status: 'launching',
    summary: 'BY summary',
    links: {},
  },
] as unknown as Parameters<typeof toLightboxItems>[0];

describe('toLightboxItems', () => {
  const items = toLightboxItems(projects);

  test('sorted by order', () => {
    expect(items.map((i) => i.slug)).toEqual(['smart-hydro', 'beautiful-you', 'stride']);
  });
  test('Beautiful You has no main link and the launching note', () => {
    const by = items.find((i) => i.slug === 'beautiful-you')!;
    expect(by.mainLink).toBeNull();
    expect(by.note).toBe('Live site coming soon');
  });
  test('Stride tags end with "In the works"', () => {
    const s = items.find((i) => i.slug === 'stride')!;
    expect(s.tags.at(-1)).toBe('In the works');
    expect(s.tags).toContain('2026');
  });
  test('SmartHydro tags are kind labels then year', () => {
    expect(items[0].tags).toEqual(['IoT', 'Android', 'Hardware', '2026']);
  });
  test('href points at the case study', () => {
    expect(items.find((i) => i.slug === 'stride')!.href).toBe('/work/stride');
  });
  test('summary passes through unchanged', () => {
    expect(items[0].summary).toBe('SH summary');
  });
  test('image passes through', () => {
    expect(items[0].image).toEqual(image);
  });
  test('a TBD URL is no link in draft, so the note shows instead', () => {
    const tbd = toLightboxItems([
      { ...projects[1], links: { video: 'TBD', repoNote: 'Available on request' } },
    ] as unknown as Parameters<typeof toLightboxItems>[0]);
    expect(tbd[0].mainLink).toBeNull();
    expect(tbd[0].note).toBe('Available on request');
  });
});

test('lightboxJson cannot close its <script> tag early and round-trips exactly', () => {
  const data = [{ title: 'A </script><script>alert(1)</script> <!-- &  ' }];
  const json = lightboxJson(data);
  expect(json).not.toMatch(/<\/?script|<!--/i);
  expect(JSON.parse(json)).toEqual(data);
});
