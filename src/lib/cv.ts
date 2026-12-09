import { existsSync } from 'node:fs';
import { join } from 'node:path';

// The CV link only renders once Max drops the PDF into public/ (checked at build time).
export function cvExists(cvPath: string, root: string = process.cwd()): boolean {
  return existsSync(join(root, 'public', cvPath));
}
