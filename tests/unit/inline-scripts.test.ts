import { expect, test } from 'vitest';
import { cspHash } from '../../src/lib/csp';
import { unhashedInlineScripts } from '../../src/lib/inline-scripts';

const ok = 'console.log(1)';
const allowed = [cspHash(ok)];

test('allows hashed inline scripts and external scripts', () => {
  const html = `<script>${ok}</script><script src="/a.js"></script><script type="module" src="/b.js"></script>`;
  expect(unhashedInlineScripts(html, allowed)).toEqual([]);
});

test('allows JSON data blocks', () => {
  const html = `<script type="application/json" id="x">{"a":1}</script><script type="application/ld+json">{}</script>`;
  expect(unhashedInlineScripts(html, allowed)).toEqual([]);
});

test('reports an inline script whose hash is not allowed', () => {
  const html = `<script type="module">evil()</script>`;
  expect(unhashedInlineScripts(html, allowed)).toEqual(['evil()']);
});
