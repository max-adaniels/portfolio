// Everything drawn on the paper: outlines, dimension lines, leaders, hatching and lettering.
// Lettering uses a distance field made from the site's own fonts at start-up, so it stays sharp
// from right across the sheet to right up close, in one draw call per drawing.
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  Mesh,
  RedFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  type IUniform,
} from 'three';
import { breathe } from '../kit';
import { INK, lineGeometry, lineMaterial, SOFT, SOLID } from './ink';

type U = Record<string, IUniform>;
type P = [number, number];

const EM = 44;
const PAD = 7;
const CELL = 60;
const COLS = 17;
const CHARS =
  Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '°Ø×±’…–✓';
const FACES = {
  sign: `600 ${EM}px 'National Park', 'Atkinson Hyperlegible Next', sans-serif`,
  hand: `400 ${EM}px 'Architects Daughter', 'Comic Sans MS', cursive`,
};
export type Face = keyof typeof FACES;

/** Exact squared distance along one row or column (Felzenszwalb and Huttenlocher). */
function edt1d(f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array, n: number): void {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, j = 0; q < n; q++) {
    while (z[j + 1] < q) j++;
    d[q] = (q - v[j]) ** 2 + f[v[j]];
  }
}

export class Lettering {
  readonly texture: DataTexture;
  private widths = new Map<string, number>();
  private constructor(
    private rows: number,
    data: Uint8Array,
  ) {
    this.texture = new DataTexture(data, COLS * CELL, rows * CELL, RedFormat, UnsignedByteType);
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    this.texture.unpackAlignment = 1;
    this.texture.needsUpdate = true;
  }

  static async create(): Promise<Lettering> {
    const fonts = Promise.all(Object.values(FACES).map((f) => document.fonts.load(f, 'Ab1')));
    await Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).catch(() => undefined);
    const faces = Object.keys(FACES) as Face[];
    const rows = Math.ceil((CHARS.length * faces.length) / COLS);
    const data = new Uint8Array(COLS * CELL * rows * CELL);
    const out = new Lettering(rows, data);
    const c = document.createElement('canvas');
    c.width = c.height = CELL;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.textBaseline = 'alphabetic';
    const n = CELL * CELL;
    const outer = new Float64Array(n);
    const inner = new Float64Array(n);
    const f = new Float64Array(CELL);
    const d = new Float64Array(CELL);
    const v = new Int32Array(CELL);
    const z = new Float64Array(CELL + 1);
    const transform = (grid: Float64Array) => {
      for (let x = 0; x < CELL; x++) {
        for (let y = 0; y < CELL; y++) f[y] = grid[y * CELL + x];
        edt1d(f, d, v, z, CELL);
        for (let y = 0; y < CELL; y++) grid[y * CELL + x] = d[y];
      }
      for (let y = 0; y < CELL; y++) {
        for (let x = 0; x < CELL; x++) f[x] = grid[y * CELL + x];
        edt1d(f, d, v, z, CELL);
        for (let x = 0; x < CELL; x++) grid[y * CELL + x] = d[x];
      }
    };
    let i = 0;
    let t0 = performance.now();
    for (const face of faces) {
      for (const ch of CHARS) {
        g.font = FACES[face];
        g.clearRect(0, 0, CELL, CELL);
        g.fillText(ch, PAD, PAD + EM * 0.82);
        out.widths.set(face + ch, g.measureText(ch).width / EM);
        const img = g.getImageData(0, 0, CELL, CELL).data;
        for (let k = 0; k < n; k++) {
          const a = img[k * 4 + 3] / 255;
          outer[k] = a >= 1 ? 0 : a <= 0 ? 1e20 : Math.max(0, 0.5 - a) ** 2;
          inner[k] = a >= 1 ? 1e20 : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
        }
        transform(outer);
        transform(inner);
        const cx = (i % COLS) * CELL;
        const cy = Math.floor(i / COLS) * CELL;
        for (let y = 0; y < CELL; y++)
          for (let x = 0; x < CELL; x++) {
            const k = y * CELL + x;
            const dist = Math.sqrt(outer[k]) - Math.sqrt(inner[k]);
            data[(cy + y) * COLS * CELL + cx + x] = Math.max(
              0,
              Math.min(255, 128 - (dist / PAD) * 127),
            );
          }
        i++;
        if (performance.now() - t0 > 12) {
          await breathe();
          t0 = performance.now();
        }
      }
    }
    return out;
  }

  width(s: string, size: number, face: Face): number {
    let w = 0;
    for (const ch of s) w += this.widths.get(face + ch) ?? 0.5;
    return w * size;
  }

  /** [u0, v0, u1, v1] of a character's cell. */
  cell(ch: string, face: Face): [number, number, number, number] {
    const at = Math.max(0, CHARS.indexOf(ch)) + (face === 'hand' ? CHARS.length : 0);
    const x = at % COLS;
    const y = Math.floor(at / COLS);
    return [x / COLS, y / this.rows, (x + 1) / COLS, (y + 1) / this.rows];
  }
}

const TEXT_VERT = /* glsl */ `
attribute vec2 aUv; attribute vec2 aInk; uniform vec3 uPal[7]; uniform vec2 uFog; uniform float uBias;
varying vec2 vUv2; varying vec3 vCol; varying float vT; varying float vA;
void main(){ vUv2 = aUv; vCol = uPal[int(aInk.x + .5)]; vT = aInk.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
  mv.z *= 1. - uBias; vec4 c = projectionMatrix * mv; gl_Position.z = c.z / c.w * gl_Position.w;
  vA = 1. - smoothstep(uFog.x, uFog.y, -mv.z); }`;
const TEXT_FRAG = /* glsl */ `
uniform sampler2D uAtlas; uniform float uAlpha; uniform float uDraw;
varying vec2 vUv2; varying vec3 vCol; varying float vT; varying float vA;
void main(){
  if (vT > uDraw) discard;
  float d = texture2D(uAtlas, vUv2).r - .5; float w = fwidth(d) * .75 + 1e-4;
  float a = smoothstep(-w, w, d) * uAlpha * vA * (1. - smoothstep(.18, .5, w));
  if (a < .01) discard;
  gl_FragColor = vec4(vCol, a);
  #include <colorspace_fragment>
}`;

export interface Stroke {
  w?: number;
  c?: number;
  dash?: number;
  /** When this is drawn, along the drawing's own 0..1. */
  t?: [number, number];
}
export interface TextOpts {
  face?: Face;
  c?: number;
  align?: 'left' | 'centre' | 'right';
  rot?: number;
  t?: number;
}

/** Collects strokes and lettering in sheet units, then makes them into two meshes. */
export class Pen {
  private a0: number[] = [];
  private a1: number[] = [];
  private style: number[] = [];
  private run: number[] = [];
  private pos: number[] = [];
  private uv: number[] = [];
  private ink: number[] = [];
  /** Default timing for anything without its own. */
  t: [number, number] = [0, 0];

  constructor(private letters: Lettering) {}

  path(pts: (P | [number, number, number])[], o: Stroke = {}): this {
    const [t0, t1] = o.t ?? this.t;
    let total = 0;
    const len = pts.map((p, i) => {
      if (i)
        total += Math.hypot(
          p[0] - pts[i - 1][0],
          p[1] - pts[i - 1][1],
          (p[2] ?? 0) - (pts[i - 1][2] ?? 0),
        );
      return total;
    });
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay, az = 0] = pts[i - 1];
      const [bx, by, bz = 0] = pts[i];
      this.a0.push(ax, ay, az);
      this.a1.push(bx, by, bz);
      this.style.push(o.w ?? 0.9, o.c ?? INK, o.dash ?? SOLID, 0);
      const f = (v: number) => t0 + ((t1 - t0) * v) / (total || 1);
      this.run.push(f(len[i - 1]), f(len[i]), len[i - 1]);
    }
    return this;
  }
  rect(x: number, y: number, w: number, h: number, o: Stroke = {}): this {
    return this.path([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], o); // prettier-ignore
  }
  arc(x: number, y: number, r: number, from = 0, to = Math.PI * 2, o: Stroke = {}): this {
    const n = Math.max(6, Math.ceil((Math.abs(to - from) / (Math.PI * 2)) * (r > 2 ? 128 : 64)));
    const pts: P[] = [];
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    return this.path(pts, o);
  }
  arrow(x: number, y: number, angle: number, size = 0.16, o: Stroke = {}): this {
    for (const s of [-1, 0, 1])
      this.path(
        [
          [x, y],
          [x - Math.cos(angle + s * 0.17) * size, y - Math.sin(angle + s * 0.17) * size],
        ],
        { w: 0.9, ...o },
      );
    return this;
  }
  /** Centre lines through a point. */
  cross(x: number, y: number, rx: number, ry = rx, o: Stroke = {}): this {
    const s = { w: 0.6, c: SOFT, dash: 2, ...o };
    return this.path([[x - rx, y], [x + rx, y]], s).path([[x, y - ry], [x, y + ry]], s); // prettier-ignore
  }
  /** A dimension: witness lines, arrows and a letter instead of a made-up number. */
  dim(a: P, b: P, off: number, label: string, o: Stroke & { gap?: number } = {}): this {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const sg = Math.sign(off);
    const gap = o.gap ?? 0.12;
    const s: Stroke = { w: 0.55, c: SOFT, ...o };
    const at = (p: P, d: number): P => [p[0] + nx * d, p[1] + ny * d];
    for (const p of [a, b]) this.path([at(p, sg * gap), at(p, off + sg * 0.12)], s);
    const p = at(a, off);
    const q = at(b, off);
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const half = this.letters.width(label, 0.26, 'sign') / 2 + 0.09;
    const mid = (f: number): P => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    this.path([p, mid(0.5 - half / L)], s).path([mid(0.5 + half / L), q], s);
    this.arrow(p[0], p[1], ang + Math.PI, 0.15, s).arrow(q[0], q[1], ang, 0.15, s);
    const m = mid(0.5);
    const flip = ang > Math.PI / 2 + 0.01 || ang < -Math.PI / 2 + 0.01 ? Math.PI : 0;
    const rot = ang + flip;
    this.text(label, m[0] + Math.sin(rot) * 0.09, m[1] - Math.cos(rot) * 0.09, 0.26, {
      align: 'centre',
      rot,
      t: s.t?.[1],
    });
    return this;
  }
  /** Section hatching inside a rectangle. */
  hatch(x: number, y: number, w: number, h: number, step = 0.12, o: Stroke = {}): this {
    for (let d = step; d < w + h; d += step) {
      const a: P = d < h ? [x, y + d] : [x + d - h, y + h];
      const b: P = d < w ? [x + d, y] : [x + w, y + d - w];
      this.path([a, b], { w: 0.5, c: SOFT, ...o });
    }
    return this;
  }
  leader(from: P, elbow: P, to: P, o: Stroke = {}): this {
    const s: Stroke = { w: 0.6, c: INK, ...o };
    this.path([from, elbow, to], s);
    return this.arrow(
      from[0],
      from[1],
      Math.atan2(from[1] - elbow[1], from[0] - elbow[0]),
      0.13,
      s,
    );
  }
  text(str: string, x: number, y: number, size: number, o: TextOpts = {}): this {
    const face = o.face ?? 'sign';
    const rot = o.rot ?? 0;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const w = this.letters.width(str, size, face);
    let cx = o.align === 'centre' ? -w / 2 : o.align === 'right' ? -w : 0;
    const k = size / EM;
    const t0 = o.t ?? this.t[1];
    let i = 0;
    for (const ch of str) {
      if (ch !== ' ') {
        const [u0, v0, u1, v1] = this.letters.cell(ch, face);
        const l = cx - PAD * k;
        const top = (PAD + EM * 0.82) * k;
        const r = l + CELL * k;
        const b = top - CELL * k;
        const quad = [l, top, u0, v0, l, b, u0, v1, r, b, u1, v1, l, top, u0, v0, r, b, u1, v1, r, top, u1, v0]; // prettier-ignore
        for (let q = 0; q < 24; q += 4) {
          this.pos.push(
            x + quad[q] * cs - quad[q + 1] * sn,
            y + quad[q] * sn + quad[q + 1] * cs,
            0,
          );
          this.uv.push(quad[q + 2], quad[q + 3]);
          this.ink.push(o.c ?? INK, t0 + i * 0.004);
        }
      }
      cx += this.letters.width(ch, size, face);
      i++;
    }
    return this;
  }
  width(str: string, size: number, face: Face = 'sign'): number {
    return this.letters.width(str, size, face);
  }

  done(shared: U, o: { bias?: number; depthTest?: boolean; order?: number } = {}): Drawing {
    return new Drawing(shared, this.letters, this, o);
  }
  /** Internal: the collected arrays. */
  arrays() {
    return {
      lines: { a0: this.a0, a1: this.a1, style: this.style, run: this.run },
      pos: this.pos,
      uv: this.uv,
      ink: this.ink,
    };
  }
}

export class Drawing extends Group {
  readonly alpha = { value: 1 };
  /** How much of the drawing exists yet, 0..1. */
  readonly progress = { value: 2 };
  readonly fog?: Vector2;
  constructor(
    shared: U,
    letters: Lettering,
    pen: Pen,
    o: { bias?: number; depthTest?: boolean; order?: number },
  ) {
    super();
    const { lines, pos, uv, ink } = pen.arrays();
    const own = { uAlpha: this.alpha, uDraw: this.progress };
    if (lines.a0.length) {
      const m = new Mesh(
        lineGeometry(lines),
        lineMaterial(shared, own, false, { bias: o.bias ?? 0.0008, depthTest: o.depthTest }),
      );
      m.frustumCulled = false;
      m.renderOrder = o.order ?? 1;
      this.add(m);
    }
    if (pos.length) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('aUv', new BufferAttribute(new Float32Array(uv), 2));
      g.setAttribute('aInk', new BufferAttribute(new Float32Array(ink), 2));
      const m = new Mesh(
        g,
        new ShaderMaterial({
          vertexShader: TEXT_VERT,
          fragmentShader: TEXT_FRAG,
          uniforms: {
            ...shared,
            ...own,
            uAtlas: { value: letters.texture },
            uBias: { value: o.bias ?? 0.0008 },
          },
          transparent: true,
          depthWrite: false,
          depthTest: o.depthTest ?? true,
          side: DoubleSide,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = (o.order ?? 1) + 0.5;
      this.add(m);
    }
  }
}
