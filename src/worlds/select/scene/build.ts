// Modelling helpers for the miniatures: many small coloured parts merged into one mesh, so each
// marble costs a handful of draw calls however detailed it gets.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Matrix3,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type Vec3 = [number, number, number];
export interface Place {
  p?: Vec3;
  r?: Vec3;
  s?: number | Vec3;
}

export const matrix = ({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Place = {}) =>
  new Matrix4().compose(
    new Vector3(...p),
    new Quaternion().setFromEuler(new Euler(...r)),
    typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
  );

type Paint = string | ((p: Vector3, n: Vector3) => Color);

const built = new Map<string, unknown>();
/**
 * Shapes are worked out once per visit and kept, so opening the picker again is quick. Disposing a
 * geometry only frees the graphics card's copy; three uploads it again when it is next drawn.
 */
export function once<T>(key: string, make: () => T): T {
  if (!built.has(key)) built.set(key, make());
  return built.get(key) as T;
}

/** Collects parts, then hands back one geometry with a colour per vertex. */
export class Parts {
  private list: { pos: Float32Array; nor: Float32Array; col: Float32Array }[] = [];

  add(g: BufferGeometry, paint: Paint, ...places: (Place | Matrix4)[]): this {
    const P = g.getAttribute('position').array;
    const N = g.getAttribute('normal').array;
    const index = g.index?.array;
    const count = index ? index.length : P.length / 3;
    const flat = typeof paint === 'string' ? new Color(paint) : null;
    const p = new Vector3();
    const n = new Vector3();
    const turn = new Matrix3();
    for (const place of places.length ? places : [{}]) {
      const m = place instanceof Matrix4 ? place : matrix(place);
      turn.getNormalMatrix(m);
      const pos = new Float32Array(count * 3);
      const nor = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const k = (index ? index[i] : i) * 3;
        p.set(P[k], P[k + 1], P[k + 2])
          .applyMatrix4(m)
          .toArray(pos, i * 3);
        n.set(N[k], N[k + 1], N[k + 2])
          .applyMatrix3(turn)
          .normalize()
          .toArray(nor, i * 3);
        (flat ?? (paint as (p: Vector3, n: Vector3) => Color)(p, n)).toArray(col, i * 3);
      }
      this.list.push({ pos, nor, col });
    }
    return this;
  }

  /** `shade` darkens by position: a cheap stand-in for soft contact shadow. */
  build(shade?: (p: Vector3) => number): BufferGeometry {
    const total = this.list.reduce((sum, part) => sum + part.pos.length, 0);
    const g = new BufferGeometry();
    for (const [name, key] of [
      ['position', 'pos'],
      ['normal', 'nor'],
      ['color', 'col'],
    ] as const) {
      const all = new Float32Array(total);
      let at = 0;
      for (const part of this.list) {
        all.set(part[key], at);
        at += part[key].length;
      }
      g.setAttribute(name, new BufferAttribute(all, 3));
    }
    this.list = [];
    if (shade) {
      const pos = g.getAttribute('position').array;
      const col = g.getAttribute('color').array;
      const p = new Vector3();
      for (let i = 0; i < pos.length; i += 3) {
        const k = shade(p.set(pos[i], pos[i + 1], pos[i + 2]));
        col[i] *= k;
        col[i + 1] *= k;
        col[i + 2] *= k;
      }
    }
    return g;
  }
}

/** A box with softened edges. */
export const box = (w: number, h: number, d: number, bevel = 0.006) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(bevel, w / 2.01, h / 2.01, d / 2.01));

export const rod = (r: number, h: number, sides = 12, top = r) =>
  new CylinderGeometry(top, r, h, sides);

/** A rod between two points. */
export function strut(a: Vec3, b: Vec3, r: number, sides = 6): BufferGeometry {
  const from = new Vector3(...a);
  const dir = new Vector3(...b).sub(from);
  const g = new CylinderGeometry(r, r, dir.length(), sides);
  g.applyQuaternion(
    new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize()),
  );
  g.translate(...from.addScaledVector(dir, 0.5).toArray());
  return g;
}
