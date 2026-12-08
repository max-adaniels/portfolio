// F19: refuses a launch build while any content still says TBD or the CV is missing.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { parse } from 'yaml';
import { findTbd, scanTextForTbd, type TbdHit } from '../src/lib/tbd';

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name).split(sep).join('/')],
  );
}

/** Line of the first occurrence of `TBD` after the YAML key for `path`'s last segment. */
function lineFor(text: string, hit: TbdHit): number | undefined {
  const key =
    hit.path
      .split('.')
      .pop()
      ?.replace(/\[\d+\]$/, '') ?? '';
  const lines = text.split(/\r?\n/);
  const i = lines.findIndex((l) => l.includes(`${key}:`) && /\bTBD\b/.test(l));
  if (i >= 0) return i + 1;
  const j = lines.findIndex((l) => l.includes(hit.value.split('\n')[0]));
  return j >= 0 ? j + 1 : undefined;
}

const hits: TbdHit[] = [];
for (const file of files('src/content')) {
  const text = readFileSync(file, 'utf8');
  if (/\.ya?ml$/.test(file)) {
    for (const hit of findTbd(parse(text), file)) hits.push({ ...hit, line: lineFor(text, hit) });
  } else if (/\.mdx?$/.test(file)) {
    hits.push(...scanTextForTbd(text, file));
  }
}
// The live domain feeds canonicals, the sitemap and robots.txt.
for (const file of ['astro.config.mjs', 'public/robots.txt']) {
  hits.push(...scanTextForTbd(readFileSync(file, 'utf8'), file));
}

let failed = false;
for (const h of hits) {
  failed = true;
  console.error(
    `${h.file}:${h.line ?? '?'} ${h.path || '(text)'} → ${h.value.trim().slice(0, 80)}`,
  );
}
if (!existsSync('public/max-daniels-cv.pdf')) {
  failed = true;
  console.error('public/max-daniels-cv.pdf → missing CV');
}
if (failed) {
  console.error(`\nLaunch blocked: ${hits.length} TBD value(s) to fill.`);
  process.exit(1);
}
console.log('launch check: ok');
