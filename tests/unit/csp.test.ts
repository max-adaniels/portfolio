import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { cspHash } from '../../src/lib/csp';

type Header = { key: string; value: string };
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  headers: { source: string; headers: Header[] }[];
};
const all = vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? [];
const get = (k: string) => all.find((h) => h.key === k)?.value ?? '';
const csp = get('Content-Security-Policy');

describe('security headers', () => {
  test('vercel.json CSP contains the boot script hash', () => {
    const src = readFileSync('src/scripts/boot.inline.js', 'utf8');
    expect(csp).toContain(cspHash(src));
  });

  test('cspHash matches a known sha256 value', () => {
    // echo -n "alert(1)" | openssl dgst -sha256 -binary | base64
    expect(cspHash('alert(1)')).toBe("'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='");
  });

  test('CSP is self-only', () => {
    for (const part of [
      "default-src 'self'",
      "script-src 'self' 'sha256-",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "media-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'none'",
    ]) {
      expect(csp).toContain(part);
    }
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toMatch(/(^|\s)\*/);
  });

  test('other headers present', () => {
    expect(get('X-Content-Type-Options')).toBe('nosniff');
    expect(get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()');
    expect(get('Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains; preload');
  });
});
