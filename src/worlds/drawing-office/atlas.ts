// Unpacks the country outlines and answers "which country is this?".
import { ARCS, COUNTRIES } from './world-data';

export type LonLat = [number, number];
export interface Country {
  name: string;
  /** Polygons, each a list of rings: outline first, then holes. */
  polys: LonLat[][][];
}
export interface Atlas {
  countries: Country[];
  /** Shared outlines: a coast belongs to one country, a border to two. */
  arcs: { pts: LonLat[]; border: boolean }[];
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function readAtlas(): Atlas {
  const pts = ARCS.split(' ').map((s) => {
    const out: LonLat[] = [];
    let shift = 0;
    let acc = 0;
    let x = 0;
    let y = 0;
    let isY = false;
    for (const ch of s) {
      const d = B64.indexOf(ch);
      acc |= (d & 31) << shift;
      if (d & 32) {
        shift += 5;
        continue;
      }
      const v = acc & 1 ? -(acc >> 1) : acc >> 1;
      if (isY) {
        y += v;
        out.push([x / 10, y / 10]);
      } else x += v;
      isY = !isY;
      shift = acc = 0;
    }
    return out;
  });
  const uses = new Array<number>(pts.length).fill(0);
  const countries = COUNTRIES.split('|').map((entry) => {
    const at = entry.indexOf(':');
    const polys = entry
      .slice(at + 1)
      .split(';')
      .map((poly) =>
        poly.split('/').map((ring) => {
          const out: LonLat[] = [];
          for (const n of ring.split(' ').map(Number)) {
            const i = n < 0 ? ~n : n;
            uses[i]++;
            const a = n < 0 ? [...pts[i]].reverse() : pts[i];
            out.push(...(out.length ? a.slice(1) : a));
          }
          return out;
        }),
      );
    return { name: entry.slice(0, at), polys };
  });
  return { countries, arcs: pts.map((p, i) => ({ pts: p, border: uses[i] > 1 })) };
}

export function countryAt(a: Atlas, lon: number, lat: number): Country | null {
  for (const c of a.countries)
    for (const [outline] of c.polys) {
      let inside = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const [xi, yi] = outline[i];
        const [xj, yj] = outline[j];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
          inside = !inside;
      }
      if (inside) return c;
    }
  return null;
}
