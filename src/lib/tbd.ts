export interface TbdHit {
  file: string;
  path: string;
  line?: number;
  value: string;
}

const TBD_RE = /\bTBD\b/;

/** Walks parsed YAML/JSON data and returns every string containing a standalone `TBD`. */
export function findTbd(data: unknown, file: string): TbdHit[] {
  const hits: TbdHit[] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string') {
      if (TBD_RE.test(value)) hits.push({ file, path, value });
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(data, '');
  return hits;
}

/** Returns one hit per line (1-based) of free text that contains a standalone `TBD`. */
export function scanTextForTbd(text: string, file: string): TbdHit[] {
  return text
    .split(/\r?\n/)
    .flatMap((value, i) => (TBD_RE.test(value) ? [{ file, path: '', line: i + 1, value }] : []));
}
