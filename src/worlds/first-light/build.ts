// A small modelling bench. Parts are coloured per vertex and merged, so a whole landmark is a
// handful of draw calls.
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type IUniform,
  type Material,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../kit';
import { glowMaterial } from './ink';

export type V3 = [number, number, number];
export const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** The inks. */
export const P = {
  plum: '#33123f',
  indigo: '#34307a',
  blue: '#3f6fb5',
  teal: '#1f8f92',
  mint: '#9fd6bd',
  leaf: '#4f8f52',
  leafDark: '#2f6650',
  olive: '#8c9152',
  straw: '#d9b76a',
  sand: '#f4cd98',
  sandDeep: '#e2a878',
  cream: '#fff0dc',
  white: '#fffaf0',
  sun: '#ffc23f',
  coral: '#ff6b4e',
  red: '#d93a45',
  pink: '#f7a1ac',
  wood: '#b9744f',
  woodDark: '#7a4650',
  stone: '#c9b3b0',
  steel: '#93a3bd',
  brass: '#e0a13a',
  skin: '#c98561',
};

export interface Place {
  p?: V3;
  r?: V3;
  s?: number | V3;
  emit?: number;
  /** Second colour, for things that get repainted. */
  old?: string;
  /** Darkens the bottom of the part by this much, like a wash of ink. */
  fade?: number;
}

const tmpM = new Matrix4();
const tmpQ = new Quaternion();

export function matrix(o: Place): Matrix4 {
  const s = o.s ?? 1;
  return new Matrix4().compose(
    v(...(o.p ?? [0, 0, 0])),
    new Quaternion().setFromEuler(new Euler(...(o.r ?? [0, 0, 0]))),
    typeof s === 'number' ? v(s, s, s) : v(...s),
  );
}

/** Collects coloured parts and welds them into one geometry. */
export class Bench {
  private parts: BufferGeometry[] = [];
  constructor(private twoTone = false) {}

  add(geometry: BufferGeometry, colour: string, o: Place = {}, by?: Matrix4): this {
    const g = geometry.clone();
    for (const k of Object.keys(g.attributes))
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(matrix(o));
    if (by) g.applyMatrix4(by);
    const n = g.attributes.position.count;
    if (!g.index) g.setIndex([...Array(n).keys()]);
    paint(g, 'color', colour, o.fade);
    if (this.twoTone) paint(g, 'color2', o.old ?? colour, o.fade);
    g.setAttribute('emit', new BufferAttribute(new Float32Array(n).fill(o.emit ?? 0), 1));
    this.parts.push(g);
    geometry.dispose();
    return this;
  }

  /** Adds the same shape many times without rebuilding it. */
  repeat(make: () => BufferGeometry, colour: string, places: Place[], by?: Matrix4): this {
    for (const o of places) this.add(make(), colour, o, by);
    return this;
  }

  geometry(): BufferGeometry {
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }

  mesh(material: Material, shadow = true): Mesh {
    const m = new Mesh(this.geometry(), material);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  }
}

function paint(g: BufferGeometry, name: string, hex: string, fade = 0): void {
  const c = new Color(hex);
  const pos = g.attributes.position;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const h = Math.max(1e-4, max.y - min.y);
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = 1 - fade * (1 - (pos.getY(i) - min.y) / h);
    out[i * 3] = c.r * k;
    out[i * 3 + 1] = c.g * k;
    out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute(name, new BufferAttribute(out, 3));
}

// ---- Shapes ----
export const box = (w: number, h: number, d: number, r = 0.02) =>
  new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r0: number, r1: number, h: number, seg = 16) =>
  new CylinderGeometry(r0, r1, h, seg);
export const ball = (r: number, seg = 16) => new SphereGeometry(r, seg, Math.ceil(seg * 0.7));
export const lathe = (pts: [number, number][], seg = 24) =>
  new LatheGeometry(
    pts.map(([r, y]) => new Vector2(r, y)),
    seg,
  );
export const tube = (pts: V3[], r: number, seg = 24, sides = 6, closed = false) =>
  new TubeGeometry(
    new CatmullRomCurve3(
      pts.map((p) => v(...p)),
      closed,
    ),
    seg,
    r,
    sides,
    closed,
  );

/** A straight round bar between two points. */
export function bar(a: V3, b: V3, r: number, seg = 6): BufferGeometry {
  const A = v(...a);
  const d = v(...b).sub(A);
  const len = d.length();
  const g = new CylinderGeometry(r, r, len, seg);
  tmpQ.setFromUnitVectors(v(0, 1, 0), d.normalize());
  g.applyMatrix4(tmpM.compose(A.addScaledVector(d, len / 2), tmpQ, v(1, 1, 1)));
  return g;
}

export interface Ring {
  y: number;
  rx: number;
  rz?: number;
  x?: number;
  z?: number;
  /** Below 1 squares the section off. */
  sq?: number;
}
/** Skins a stack of ovals: limbs, heads, shoes, bags. No seam, closed at both ends. */
export function loft(rings: Ring[], seg = 14): BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of rings)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const e = r.sq ?? 1;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      pos.push(
        (r.x ?? 0) + Math.sign(cx) * Math.abs(cx) ** e * r.rx,
        r.y,
        (r.z ?? 0) + Math.sign(cz) * Math.abs(cz) ** e * (r.rz ?? r.rx),
      );
    }
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i;
      const b = j * seg + ((i + 1) % seg);
      idx.push(a, a + seg, b, b, a + seg, b + seg);
    }
  const first = rings[0];
  const last = rings[rings.length - 1];
  const c0 = pos.length / 3;
  pos.push(first.x ?? 0, first.y, first.z ?? 0, last.x ?? 0, last.y, last.z ?? 0);
  const top = (rings.length - 1) * seg;
  for (let i = 0; i < seg; i++) {
    const n = (i + 1) % seg;
    idx.push(c0, i, n, c0 + 1, top + n, top + i);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  // Rings may be listed upwards or downwards; keep the skin facing out either way.
  if (last.y < first.y) idx.reverse();
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Turns rings listed along y into a shape that runs along z (shoes, boats, birds). */
export const along = (g: BufferGeometry) => g.rotateX(Math.PI / 2);

export const DISPLAY = '"Dela Gothic One", "Arial Black", sans-serif';

export function label(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): Texture {
  const t = canvasTexture(w, h, draw);
  t.anisotropy = 8;
  return t;
}

/** Fits one line of display type into a box. */
export function type(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  size: number,
  fill: string,
): void {
  g.font = `400 ${size}px ${DISPLAY}`;
  const w = g.measureText(text).width;
  if (w > maxW) g.font = `400 ${(size * maxW) / w}px ${DISPLAY}`;
  g.fillStyle = fill;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}

export const plane = (w: number, h: number) => new PlaneGeometry(w, h);

/** Soft round lights that always face the camera, all in one draw call. */
export function halos(
  spots: { p: V3; size: number; colour: string }[],
  power: IUniform,
): Mesh<InstancedBufferGeometry> {
  const g = new InstancedBufferGeometry();
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const n = spots.length;
  const centre = new Float32Array(n * 3);
  const tint = new Float32Array(n * 3);
  const size = new Float32Array(n);
  spots.forEach((s, i) => {
    centre.set(s.p, i * 3);
    new Color(s.colour).toArray(tint, i * 3);
    size[i] = s.size;
  });
  g.setAttribute('centre', new InstancedBufferAttribute(centre, 3));
  g.setAttribute('tint', new InstancedBufferAttribute(tint, 3));
  g.setAttribute('size', new InstancedBufferAttribute(size, 1));
  g.instanceCount = n;
  const m = new Mesh(g, glowMaterial(power, true));
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}
