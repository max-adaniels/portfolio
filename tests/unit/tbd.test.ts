import { expect, test } from 'vitest';
import { findTbd, scanTextForTbd } from '../../src/lib/tbd';

test('finds TBD in links.live with its path', () => {
  expect(findTbd({ links: { live: 'TBD' } }, 'a.yaml')).toEqual([
    { file: 'a.yaml', path: 'links.live', value: 'TBD' },
  ]);
});

test('finds TBD inside arrays', () => {
  const hits = findTbd({ principles: [{ body: 'ok' }, { body: 'TBD later' }] }, 's.yaml');
  expect(hits.map((h) => h.path)).toEqual(['principles[1].body']);
});

test('ignores TBDX and stbd', () => {
  expect(findTbd({ a: 'TBDX', b: 'stbd', c: 'ok' }, 'x.yaml')).toEqual([]);
});

test('scanTextForTbd reports 1-based line numbers', () => {
  expect(scanTextForTbd('a\nb\nTBD here', 'x.mdx')).toEqual([
    { file: 'x.mdx', path: '', line: 3, value: 'TBD here' },
  ]);
});
