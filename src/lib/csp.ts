import { createHash } from 'node:crypto';

/** CSP source expression for an inline script: `'sha256-<base64>'`. */
export function cspHash(source: string): string {
  return `'sha256-${createHash('sha256').update(source, 'utf8').digest('base64')}'`;
}
