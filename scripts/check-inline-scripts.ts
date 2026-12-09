// Fails the build if dist HTML contains an executable inline script not hashed in vercel.json's CSP.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { unhashedInlineScripts } from '../src/lib/inline-scripts';

const csp: string =
  JSON.parse(readFileSync('vercel.json', 'utf8'))
    .headers.flatMap((h: { headers: { key: string; value: string }[] }) => h.headers)
    .find((h: { key: string }) => h.key === 'Content-Security-Policy')?.value ?? '';
const allowed = csp.match(/'sha256-[A-Za-z0-9+/=]+'/g) ?? [];

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? htmlFiles(join(dir, e.name))
      : e.name.endsWith('.html')
        ? [join(dir, e.name)]
        : [],
  );
}

let failed = false;
for (const file of htmlFiles('dist')) {
  for (const body of unhashedInlineScripts(readFileSync(file, 'utf8'), allowed)) {
    failed = true;
    console.error(`${file}: unhashed inline script: ${body.trim().slice(0, 80)}`);
  }
}
if (failed) process.exit(1);
console.log('inline-script guard: ok');
