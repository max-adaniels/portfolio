// Prints gzipped bytes of the JS and CSS a built page references.
// Usage: npx tsx scripts/measure-js.ts index.html [--max-js=61440] [--max-css=30720]
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const [page = 'index.html', ...flags] = process.argv.slice(2);
const opt = (name: string) => {
  const f = flags.find((x) => x.startsWith(`--${name}=`));
  return f ? Number(f.split('=')[1]) : undefined;
};

const html = readFileSync(join('dist', page), 'utf8');
const refs = (re: RegExp) =>
  [...new Set([...html.matchAll(re)].map((m) => m[1]))].filter((u) => u.startsWith('/'));
const scripts = refs(/<script[^>]+src="([^"]+)"/g);
const styles = refs(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g);

// Follow static imports one level deep so module chunks count too.
const seen = new Set<string>();
function jsBytes(url: string): number {
  if (seen.has(url)) return 0;
  seen.add(url);
  const file = join('dist', url);
  if (!existsSync(file)) return 0;
  const src = readFileSync(file);
  let total = gzipSync(src).length;
  for (const m of src.toString().matchAll(/(?:import|from)\s*["']([^"']+\.js)["']/g)) {
    const next = new URL(m[1], `http://x${url}`).pathname;
    total += jsBytes(next);
  }
  return total;
}

const js = scripts.reduce((n, u) => n + jsBytes(u), 0);
const css = styles.reduce((n, u) => n + gzipSync(readFileSync(join('dist', u))).length, 0);
console.log(
  `${page}: JS ${js} B gz (${seen.size} files), CSS ${css} B gz (${styles.length} files)`,
);

const maxJs = opt('max-js');
const maxCss = opt('max-css');
if ((maxJs !== undefined && js > maxJs) || (maxCss !== undefined && css > maxCss)) {
  console.error('Over budget');
  process.exit(1);
}
