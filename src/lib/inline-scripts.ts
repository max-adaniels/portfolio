import { cspHash } from './csp';

// The end tag matches the way browsers read it: "</script" then whitespace, "/" or ">".
const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi;
const DATA_TYPES = new Set(['application/json', 'application/ld+json']);

/** Returns the bodies of executable inline scripts whose CSP hash is not in `allowed`. */
export function unhashedInlineScripts(html: string, allowed: string[]): string[] {
  const bad: string[] = [];
  for (const [, attrs, body] of html.matchAll(SCRIPT_RE)) {
    if (/\bsrc\s*=/.test(attrs)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase();
    if (type && DATA_TYPES.has(type)) continue;
    if (!allowed.includes(cspHash(body))) bad.push(body);
  }
  return bad;
}
