import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { mainLink, neighbours, sortByOrder } from '../../src/lib/projects';
import { PROJECT_SLUGS } from '../../src/lib/schemas';

const items = [
  { slug: 'stride', order: 5 },
  { slug: 'smart-hydro', order: 1 },
  { slug: 'wishwreath', order: 4 },
  { slug: 'odyssey', order: 2 },
  { slug: 'beautiful-you', order: 3 },
];

test('sortByOrder returns a new sorted array', () => {
  const sorted = sortByOrder(items);
  expect(sorted.map((i) => i.slug)).toEqual([...PROJECT_SLUGS]);
  expect(items[0].slug).toBe('stride');
});

describe('neighbours', () => {
  test('stride wraps to smart-hydro', () => {
    const { prev, next } = neighbours(items, 'stride');
    expect(next.slug).toBe('smart-hydro');
    expect(prev.slug).toBe('wishwreath');
  });
  test('smart-hydro wraps back to stride', () => {
    expect(neighbours(items, 'smart-hydro').prev.slug).toBe('stride');
  });
  test('throws on an unknown slug', () => {
    expect(() => neighbours(items, 'portfolio')).toThrow();
  });
});

describe('mainLink', () => {
  const live = 'https://example.com';
  test('live status with a live URL → live link', () => {
    expect(mainLink({ status: 'live', links: { live } })).toEqual({
      link: { kind: 'live', url: live, label: 'Visit the live site ↗' },
      note: null,
    });
  });
  test('launching with links.live set is not treated as live', () => {
    const r = mainLink({ status: 'launching', links: { live, repo: 'https://github.com/x' } });
    expect(r.link?.kind).toBe('repo');
  });
  test('repo beats video', () => {
    const r = mainLink({ status: 'complete', links: { repo: 'https://r', video: 'https://v' } });
    expect(r.link).toEqual({ kind: 'repo', url: 'https://r', label: 'View the code ↗' });
  });
  test('video only → video', () => {
    const r = mainLink({ status: 'complete', links: { video: 'https://v' } });
    expect(r.link).toEqual({ kind: 'video', url: 'https://v', label: 'Watch the demo ↗' });
    expect(r.note).toBeNull();
  });
  test('no link + launching → "Live site coming soon"', () => {
    expect(mainLink({ status: 'launching', links: {} })).toEqual({
      link: null,
      note: 'Live site coming soon',
    });
  });
  test('no link + in-progress → repoNote', () => {
    const r = mainLink({ status: 'in-progress', links: { repoNote: 'Repo public when finished' } });
    expect(r).toEqual({ link: null, note: 'Repo public when finished' });
  });
  test('a TBD url counts as no link (draft content never links to /TBD)', () => {
    const r = mainLink({
      status: 'complete',
      links: { video: 'TBD', repoNote: 'Available on request' },
    });
    expect(r).toEqual({ link: null, note: 'Available on request' });
    expect(mainLink({ status: 'live', links: { live: 'TBD', repo: 'https://r' } }).link?.url).toBe(
      'https://r',
    );
  });
  test('nothing at all → null link and null note', () => {
    expect(mainLink({ status: 'complete' })).toEqual({ link: null, note: null });
  });
});

test.each([
  // Draft content: their demo videos are still TBD, so the note shows until Max adds the URLs.
  ['smart-hydro', null, 'Available on request'],
  ['odyssey', null, 'Available on request'],
  ['beautiful-you', null, 'Live site coming soon'],
  ['wishwreath', null, 'Repo public when finished'],
  ['stride', null, 'Repo public when finished'],
])('seeded %s → %s', (slug, kind, note) => {
  const p = parse(readFileSync(`src/content/projects/${slug}.yaml`, 'utf8'));
  const r = mainLink(p);
  expect(r.link?.kind ?? null).toBe(kind);
  expect(r.note).toBe(note);
});
