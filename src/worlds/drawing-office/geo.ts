// Shapes the models are built from. Everything has a chamfer or a thickness, because the ink picks
// out every edge.
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Euler,
  ExtrudeGeometry,
  Matrix4,
  Path,
  Quaternion,
  Shape,
  ShapeUtils,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

/** Position, rotation, scale. */
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | Vector3 = 1): Matrix4 {
  return new Matrix4().compose(
    V(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    typeof s === 'number' ? V(s, s, s) : s,
  );
}

function fromArrays(pos: number[], nor: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  return g;
}

/** A box with every edge chamfered. */
export function box(w: number, h: number, d: number, c = 0.02): BufferGeometry {
  const k = Math.min(c, w / 2.01, h / 2.01, d / 2.01);
  const pts: Vector3[] = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        const [x, y, z] = [(sx * w) / 2, (sy * h) / 2, (sz * d) / 2];
        const [ix, iy, iz] = [x - sx * k, y - sy * k, z - sz * k];
        pts.push(V(x, iy, iz), V(ix, y, iz), V(ix, iy, z));
      }
  return new ConvexGeometry(pts);
}

/** Convex hull of loose points: handy for wedges and tapers. */
export const hull = (pts: Vector3[]) => new ConvexGeometry(pts);

export interface RevolveOpts {
  from?: number;
  to?: number;
  /** Join the last profile point back to the first, for a solid of its own. */
  closed?: boolean;
}

/**
 * Turns an [r, y] profile round the y axis, bottom to top. Soft corners in the profile shade
 * smoothly and sharp ones stay sharp.
 */
export function revolve(
  profile: [number, number][],
  seg = 40,
  o: RevolveOpts = {},
): BufferGeometry {
  const from = o.from ?? 0;
  const to = o.to ?? Math.PI * 2;
  const p = o.closed ? [...profile, profile[0]] : profile;
  const n = p.length - 1;
  const segN = p.slice(0, n).map((a, i) => {
    const b = p[i + 1];
    return new Vector2(b[1] - a[1], a[0] - b[0]).normalize();
  });
  const at = (i: number, end: 0 | 1): Vector2 => {
    const me = segN[i];
    const j = end ? i + 1 : i - 1;
    const other = o.closed ? segN[(j + n) % n] : segN[j];
    return other && me.dot(other) > 0.86 ? me.clone().add(other).normalize() : me;
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const put = (r: number, y: number, a: number, m: Vector2) => {
    pos.push(r * Math.sin(a), y, r * Math.cos(a));
    nor.push(m.x * Math.sin(a), m.y, m.x * Math.cos(a));
  };
  for (let i = 0; i < n; i++) {
    const [r0, y0] = p[i];
    const [r1, y1] = p[i + 1];
    if (Math.abs(r0 - r1) + Math.abs(y0 - y1) < 1e-7) continue;
    const n0 = at(i, 0);
    const n1 = at(i, 1);
    for (let k = 0; k < seg; k++) {
      const a0 = from + ((to - from) * k) / seg;
      const a1 = from + ((to - from) * (k + 1)) / seg;
      if (r0 > 1e-6) {
        put(r0, y0, a0, n0);
        put(r0, y0, a1, n0);
        put(r1, y1, a1, n1);
      }
      if (r1 > 1e-6) {
        put(r0, y0, a0, n0);
        put(r1, y1, a1, n1);
        put(r1, y1, a0, n1);
      }
    }
  }
  return fromArrays(pos, nor);
}

/** The two flat faces left where a part turn was cut out of a revolved profile. */
export function revolveCaps(profile: [number, number][], from: number, to: number): BufferGeometry {
  const pts = profile.map(([r, y]) => new Vector2(r, y));
  const tris = ShapeUtils.triangulateShape(pts, []);
  const pos: number[] = [];
  const nor: number[] = [];
  for (const [angle, flip] of [
    [from, false],
    [to, true],
  ] as const) {
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    for (const t of tris) {
      for (const i of flip ? t : [t[0], t[2], t[1]]) {
        pos.push(pts[i].x * s, pts[i].y, pts[i].x * c);
        nor.push(flip ? c : -c, 0, flip ? -s : s);
      }
    }
  }
  return fromArrays(pos, nor);
}

/** A cylinder standing on y = 0 with chamfered rims. */
export function cyl(r: number, h: number, seg = 32, c = 0.02, r2 = r): BufferGeometry {
  const k = Math.min(c, r * 0.6, r2 * 0.6, h * 0.45);
  return revolve(
    [
      [0, 0],
      [r - k, 0],
      [r, k],
      [r2, h - k],
      [r2 - k, h],
      [0, h],
    ],
    seg,
  );
}

/** A flat ring of rectangular section, lying in the xz plane from y = 0 to h. */
export const ring = (r0: number, r1: number, h: number, seg = 48, o: RevolveOpts = {}) =>
  revolve(
    [
      [r0, 0],
      [r1, 0],
      [r1, h],
      [r0, h],
    ],
    seg,
    { closed: true, ...o },
  );

export function ball(r: number, seg = 24, sy = 1): BufferGeometry {
  const p: [number, number][] = [];
  const n = Math.round(seg / 2);
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / n;
    p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * sy]);
  }
  p[0][0] = 0;
  p[n][0] = 0;
  return revolve(p, seg);
}

/** Extrudes a shape along z, centred on z = 0. */
export function extrude(
  s: Shape,
  depth: number,
  bevel = 0.015,
  curveSegments = 12,
): BufferGeometry {
  const g = new ExtrudeGeometry(s, {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments,
  });
  g.translate(0, 0, -depth / 2 + bevel);
  return g;
}

export function roundedRect(w: number, h: number, r: number, x = 0, y = 0): Shape {
  const s = new Shape();
  const l = x - w / 2;
  const b = y - h / 2;
  s.moveTo(l + r, b);
  s.lineTo(l + w - r, b);
  s.absarc(l + w - r, b + r, r, -Math.PI / 2, 0, false);
  s.lineTo(l + w, b + h - r);
  s.absarc(l + w - r, b + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(l + r, b + h);
  s.absarc(l + r, b + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(l, b + r);
  s.absarc(l + r, b + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

export function disc(r: number, x = 0, y = 0): Shape {
  const s = new Shape();
  s.absarc(x, y, r, 0, Math.PI * 2, false);
  return s;
}
export function hole(r: number, x = 0, y = 0): Path {
  const s = new Path();
  s.absarc(x, y, r, 0, Math.PI * 2, true);
  return s;
}

/** A spoked gear wheel facing z. */
export function gear(
  teeth: number,
  r: number,
  thick: number,
  bore: number,
  spokes = 0,
): BufferGeometry {
  const m = (2 * r) / teeth;
  const s = new Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const p = (Math.PI * 2) / teeth;
    for (const [f, rr] of [
      [0, r - m * 1.05],
      [0.2, r - m * 1.05],
      [0.34, r + m * 0.9],
      [0.6, r + m * 0.9],
      [0.74, r - m * 1.05],
    ] as const) {
      const x = Math.cos(a + p * f) * rr;
      const y = Math.sin(a + p * f) * rr;
      if (i === 0 && f === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
  }
  s.closePath();
  s.holes.push(hole(bore));
  const inner = r * 0.36 + bore * 0.4;
  const outer = r - m * 2.3;
  for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * Math.PI * 2;
    const a1 = ((i + 1) / spokes) * Math.PI * 2;
    const web = r * 0.075;
    const h = new Path();
    h.absarc(0, 0, outer, a0 + web / outer, a1 - web / outer, false);
    h.absarc(0, 0, inner, a1 - web / inner, a0 + web / inner, true);
    h.closePath();
    s.holes.push(h);
  }
  return extrude(s, thick, Math.min(0.012, m * 0.12), 20);
}

export function tube(pts: Vector3[], r: number, along = 40, around = 10): BufferGeometry {
  return new TubeGeometry(new CatmullRomCurve3(pts, false, 'centripetal'), along, r, around, false);
}

/** A leaf growing from the origin along +z, curling up. */
export function leaf(len: number, wide: number, curl: number, cup = 0.25): BufferGeometry {
  const rows = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const half = wide * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.08 + t * 0.92)), 0.75);
    const a = curl * t;
    const z = len * t * Math.cos(a * 0.8);
    const y = len * Math.sin(a) * 0.55 * t + len * 0.16 * t;
    const ruffle = i % 2 ? 1.1 : 0.94;
    for (const s of [-1, 0, 1]) {
      pos.push(s * half * ruffle, y + Math.abs(s) * half * cup * (i % 2 ? 1.5 : 0.9), z);
    }
    if (i < rows) {
      const b = i * 3;
      for (const c of [0, 1])
        idx.push(b + c, b + c + 3, b + c + 1, b + c + 1, b + c + 3, b + c + 4);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Points round a circle in the xy plane. */
export function circlePts(r: number, seg = 48, from = 0, to = Math.PI * 2, z = 0): Vector3[] {
  return Array.from({ length: seg + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / seg;
    return V(Math.cos(a) * r, Math.sin(a) * r, z);
  });
}

/** A spring that overshoots and settles. */
export class Spring {
  v = 0;
  constructor(
    public x: number,
    public target = x,
    private stiff = 90,
    private drag = 11,
  ) {}
  step(dt: number): number {
    for (let i = 0; i < 2; i++) {
      this.v += ((this.target - this.x) * this.stiff - this.v * this.drag) * (dt / 2);
      this.x += this.v * (dt / 2);
    }
    return this.x;
  }
  snap(x: number): void {
    this.x = this.target = x;
    this.v = 0;
  }
}
