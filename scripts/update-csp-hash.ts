// Recomputes the boot script hash in vercel.json. Run: npx tsx scripts/update-csp-hash.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { cspHash } from '../src/lib/csp';

const src = readFileSync('src/scripts/boot.inline.js', 'utf8');
const raw = readFileSync('vercel.json', 'utf8');
const next = raw.replace(/'sha256-[A-Za-z0-9+/=]+'/, cspHash(src));
writeFileSync('vercel.json', next);
console.log(`boot hash: ${cspHash(src)}`);
