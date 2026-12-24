// Modelling bench for the room. Everything solid is merged into a few meshes that share one
// material: colour, roughness, metalness, glow and surface pattern all travel on the vertices.
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  LatheGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { uNoise, VN } from '../kit';
import { textRows } from './pixel';

type V3 = readonly [number, number, number];

/** Surface patterns drawn by the shared material. */
export const PAT = {
  plain: 0,
  woodX: 1,
  woodY: 2,
  woodZ: 3,
  cloth: 4,
  plaster: 5,
  knit: 6,
  leather: 7,
} as const;

export interface Look {
  c: string;
  /** Roughness. */
  r?: number;
  /** Metalness. */
  m?: number;
  /** Glow. Negative values follow the room's lamp switch. */
  e?: number;
  p?: number;
  /** Colour before restoration; only read by a `dual` build. */
  old?: string;
  /** Colour per face, from the face's centre in the part's own space. */
  paint?: (x: number, y: number, z: number) => string | null;
  /** Colour shift per vertex: return a brightness multiplier. */
  shade?: (x: number, y: number, z: number) => number;
}

// ---- Shapes. Every one stands on y = 0, centred on x and z, unless the name says otherwise ----
export const box = (w: number, h: number, d: number, r = Math.min(w, h, d) * 0.12, s = 2) =>
  new RoundedBoxGeometry(w, h, d, s, r).translate(0, h / 2, 0);
export const cbox = (w: number, h: number, d: number, r = Math.min(w, h, d) * 0.12, s = 2) =>
  new RoundedBoxGeometry(w, h, d, s, r);
export const ball = (r: number, w = 20, h = 14) => new SphereGeometry(r, w, h);
export const ring = (r: number, t: number, seg = 40, side = 10, arc = Math.PI * 2) =>
  new TorusGeometry(r, t, side, seg, arc);
export const lathe = (pts: readonly (readonly [number, number])[], seg = 32) =>
  new LatheGeometry(
    pts.map(([x, y]) => new Vector2(x, y)),
    seg,
  );

/** A cylinder with softened rims. */
export function cyl(rt: number, rb: number, h: number, b = 0.004, seg = 28): BufferGeometry {
  const k = Math.min(b, h * 0.45, Math.min(rt, rb) * 0.6 || b);
  const e = k * 0.15;
  return lathe(
    [
      [0, 0],
      [rb - k - e, 0],
      [rb - k, 0],
      [rb - k * 0.3, k * 0.3],
      [rb, k],
      [rb, k + e],
      [rt, h - k - e],
      [rt, h - k],
      [rt - k * 0.3, h - k * 0.3],
      [rt - k, h],
      [rt - k - e, h],
      [0, h],
    ],
    seg,
  );
}

export const tube = (pts: readonly V3[], r: number, seg = pts.length * 6, side = 7) =>
  new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), seg, r, side);

export function extrude(shape: Shape, depth: number, bevel = 0.004, curve = 8): BufferGeometry {
  return new ExtrudeGeometry(shape, {
    depth: Math.max(0.0001, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: curve,
  }).translate(0, 0, bevel);
}

export function roundRect(w: number, h: number, r: number, s: Shape = new Shape()): Shape {
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** A sheet bent by `f`, for cloth, paper and leaves. u and v run 0..1. */
export function sheet(
  su: number,
  sv: number,
  f: (u: number, v: number, out: Vector3) => void,
): BufferGeometry {
  const g = new PlaneGeometry(1, 1, su, sv);
  const p = g.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    f(p.getX(i) + 0.5, p.getY(i) + 0.5, v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** A leaf growing along +z from the origin, arching over. */
export const leaf = (len: number, wid: number, curl: number, fold = 0.3, seg = 6) =>
  sheet(2, seg, (u, v, o) => {
    const w = Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)), 0.75) * wid * 0.5;
    const a = curl * v;
    const s = (u - 0.5) * 2;
    o.set(
      s * w,
      len * (Math.sin(a) / (curl || 1)) * 0.35 + Math.abs(s) * w * fold - v * v * curl * len * 0.35,
      len * v * (1 - 0.12 * curl * v),
    );
  });

export class Build {
  private chunks: { p: Float32Array; n: Float32Array; c: Float32Array; m: Float32Array }[] = [];
  private olds: Float32Array[] = [];
  private stack: Matrix4[] = [new Matrix4()];
  private seed = 0.05;

  constructor(private dual = false) {}

  /** Everything added inside `fn` is placed relative to this spot. */
  at(x: number, y: number, z: number, fn: (b: this) => void, ry = 0, rx = 0, rz = 0, s = 1): this {
    const m = new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')),
      new Vector3(s, s, s),
    );
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn(this);
    this.stack.pop();
    return this;
  }

  add(
    geo: BufferGeometry,
    look: Look,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    s: number | V3 = 1,
  ): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const src = g.attributes.position;
    const nrm = g.attributes.normal;
    const n = src.count;
    const m = this.stack[this.stack.length - 1]
      .clone()
      .multiply(
        new Matrix4().compose(
          new Vector3(x, y, z),
          new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
          typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s),
        ),
      );
    const nm = new Matrix3().getNormalMatrix(m);
    const chunk = {
      p: new Float32Array(n * 3),
      n: new Float32Array(n * 3),
      c: new Float32Array(n * 3),
      m: new Float32Array(n * 4),
    };
    this.seed = (this.seed * 1.618 + 0.137) % 0.88;
    const kind = (look.p ?? 0) + 0.05 + this.seed;
    const base = new Color(look.c);
    const old = this.dual ? new Color(look.old ?? look.c) : null;
    const oldArr = old ? new Float32Array(n * 3) : null;
    const col = new Color();
    const v = new Vector3();
    for (let i = 0; i < n; i++) {
      // Two triangles make a face, and share one colour so painted edges stay straight.
      if (i % 6 === 0) {
        col.copy(base);
        if (look.paint) {
          let [cx, cy, cz] = [0, 0, 0];
          for (let k = i; k < i + 6; k++) {
            cx += src.getX(k) / 6;
            cy += src.getY(k) / 6;
            cz += src.getZ(k) / 6;
          }
          const painted = look.paint(cx, cy, cz);
          if (painted) col.set(painted);
        }
      }
      const k = look.shade ? look.shade(src.getX(i), src.getY(i), src.getZ(i)) : 1;
      col.toArray(chunk.c, i * 3);
      chunk.c[i * 3] *= k;
      chunk.c[i * 3 + 1] *= k;
      chunk.c[i * 3 + 2] *= k;
      if (old && oldArr) old.toArray(oldArr, i * 3);
      v.fromBufferAttribute(src, i)
        .applyMatrix4(m)
        .toArray(chunk.p, i * 3);
      v.fromBufferAttribute(nrm, i)
        .applyMatrix3(nm)
        .normalize()
        .toArray(chunk.n, i * 3);
      chunk.m[i * 4] = look.r ?? 0.6;
      chunk.m[i * 4 + 1] = look.m ?? 0;
      chunk.m[i * 4 + 2] = look.e ?? 0;
      chunk.m[i * 4 + 3] = kind;
    }
    this.chunks.push(chunk);
    if (oldArr) this.olds.push(oldArr);
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }

  /** Raised pixel lettering, centred on x, standing on y = 0, facing +z. */
  text(str: string, px: number, depth: number, look: Look, x = 0, y = 0, z = 0): this {
    const rows = textRows(str);
    const w = rows[0].length;
    rows.forEach((row, ry) => {
      // Runs of lit pixels become one bar, which keeps the triangle count sensible.
      for (let i = 0; i < w; i++) {
        if (!row[i]) continue;
        let len = 1;
        while (row[i + len]) len++;
        this.add(
          cbox(px * len, px, depth, px * 0.1, 1),
          look,
          x + (i + len / 2 - w / 2) * px,
          y + (rows.length - ry - 0.5) * px,
          z,
        );
        i += len;
      }
    });
    return this;
  }

  geometry(): BufferGeometry {
    const total = this.chunks.reduce((a, c) => a + c.p.length / 3, 0);
    const join = (parts: Float32Array[], size: number) => {
      const out = new Float32Array(total * size);
      let o = 0;
      for (const a of parts) {
        out.set(a, o);
        o += a.length;
      }
      return new BufferAttribute(out, size);
    };
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      join(
        this.chunks.map((c) => c.p),
        3,
      ),
    );
    g.setAttribute(
      'normal',
      join(
        this.chunks.map((c) => c.n),
        3,
      ),
    );
    g.setAttribute(
      'color',
      join(
        this.chunks.map((c) => c.c),
        3,
      ),
    );
    g.setAttribute(
      'aMat',
      join(
        this.chunks.map((c) => c.m),
        4,
      ),
    );
    if (this.dual) g.setAttribute('aOld', join(this.olds, 3));
    this.chunks = [];
    this.olds = [];
    return g;
  }

  mesh(material: Material, cast = true): Mesh {
    const m = new Mesh(this.geometry(), material);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }
}

export const NOISE = /* glsl */ `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${VN}
float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.1 + 7.3) * .3 + vn(p * 4.3 + 1.7) * .15; }
`;

export interface Shared {
  /** Lamp brightness, 0..1. */
  lamp: { value: number };
  time: { value: number };
}

/**
 * The one material behind nearly everything in the room. `sweep` is for the thing that gets restored:
 * the rest is past the end of it, so everything can share one shader, which is slow to prepare.
 */
export function surface(shared: Shared, sweep = { value: 99 }): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide });
  mat.customProgramCacheKey = () => 'save-point';
  mat.onBeforeCompile = (s) => {
    s.uniforms.uLamp = shared.lamp;
    s.uniforms.uNoise = uNoise;
    s.uniforms.uSweep = sweep;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aMat; varying vec4 vMat; varying vec3 vLP; varying vec3 vWP;
        attribute vec3 aOld; varying vec3 vOld;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMat = aMat; vLP = position; vOld = aOld;
        vec4 spw = vec4(position, 1.);
        #ifdef USE_INSTANCING
          spw = instanceMatrix * spw;
        #endif
        vWP = (modelMatrix * spw).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec4 vMat; varying vec3 vLP; varying vec3 vWP; uniform float uLamp;
        varying vec3 vOld; uniform float uSweep;
        ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float pid = floor(vMat.w), seed = fract(vMat.w) * 37., hgt = 0., fuzz = 0., dRough = 0.;
        float front = 99., fresh = 1.;
        if (uSweep < 1.5) {
          front = uSweep * .46 - .23 + (vn(vLP.yz * 60.) - .5) * .009;
          fresh = smoothstep(-.006, .006, front - vLP.x);
          vec3 worn = vOld * (.62 + .6 * fbm(vLP.xy * 46. + vLP.z * 30.));
          diffuseColor.rgb = mix(worn, diffuseColor.rgb, fresh);
        }
        if (pid > .5 && pid < 3.5) {
          vec3 w = pid < 1.5 ? vLP.xyz : pid < 2.5 ? vLP.yxz : vLP.zxy;
          vec2 g = vec2(w.x * 2.2 + seed, (w.y + w.z * .8) * 26. + seed * 3.);
          g.y += vn(vec2(w.x * 3. + seed, (w.y + w.z) * 5.)) * 3.;
          float grain = fbm(g);
          vec2 fg = vec2(w.x * 14., (w.y + w.z) * 240.);
          float fine = vn(fg) * (1. - smoothstep(.25, 1., fwidth(fg.y)));
          diffuseColor.rgb *= .66 + .52 * grain + .12 * fine;
          diffuseColor.r *= 1.03;
          dRough = (grain - .5) * .22; hgt = grain * .0006 + fine * .00025;
        } else if (pid < 4.5 && pid > 3.5) {
          vec3 q = vLP * 620.;
          float wv = sin(q.x + q.y) * sin(q.z + q.y * .5) * (1. - smoothstep(.5, 2., fwidth(q.x) + fwidth(q.z) + fwidth(q.y)));
          diffuseColor.rgb *= .92 + .1 * wv + .16 * (vn(vLP.xz * 22. + vLP.y * 13.) - .5);
          hgt = wv * .0004; fuzz = 1.;
        } else if (pid < 5.5 && pid > 4.5) {
          float n = fbm((vLP.xy + vLP.zy) * 3.2 + vLP.z);
          diffuseColor.rgb *= .9 + .2 * n;
          hgt = fbm((vLP.xy + vLP.zy) * 34.) * .0012;
        } else if (pid < 6.5 && pid > 5.5) {
          vec2 k = vec2(vLP.x + vLP.z * .35, vLP.y + vLP.z) * vec2(150., 190.);
          float fd = 1. - smoothstep(.5, 2., fwidth(k.x) + fwidth(k.y));
          float st = abs(sin(k.x)) * (.6 + .4 * sin(k.y + abs(fract(k.x / 6.2832) - .5) * 9.)) * fd;
          diffuseColor.rgb *= .78 + .34 * mix(.6, st, fd);
          hgt = st * .0014; fuzz = 1.4;
        } else if (pid > 6.5) {
          float n = vn(vLP.xy * 210. + vLP.z * 160.);
          diffuseColor.rgb *= .9 + .14 * fbm(vLP.xy * 18. + vLP.z * 14.);
          hgt = n * .0004; dRough = n * .1;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp(vMat.x + dRough, .05, 1.);',
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (pid > .5) {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float hx = dFdx(hgt), hy = dFdy(hgt);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) + vec3(0., 0., 1e-12));
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance += diffuseColor.rgb * (vMat.z >= 0. ? vMat.z : -vMat.z * uLamp)
          * mix(.02, 1., fresh);
        if (uSweep > .001 && uSweep < .999)
          totalEmissiveRadiance += vec3(1., .72, .36) * 1.1 * exp(-pow((front - vLP.x) * 170., 2.));`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // Corners of the room catch less bounced light; cloth catches a little at its edges.
        float nook = mix(.42, 1., smoothstep(-.02, .5, vWP.y)) * mix(.62, 1., smoothstep(0., .55, vWP.z + 2.))
          * mix(.62, 1., smoothstep(0., .55, vWP.x + 2.4));
        reflectedLight.indirectDiffuse *= nook;
        if (fuzz > 0.) {
          float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
          reflectedLight.indirectDiffuse *= 1. + 2.2 * fuzz * rim;
          reflectedLight.directDiffuse *= 1. + .8 * fuzz * rim;
        }`,
      );
  };
  return mat;
}

/** A value on a spring: overshoots a little, then settles. */
export class Spring {
  v = 0;
  constructor(
    public x = 0,
    public to = x,
    private k = 90,
    private d = 11,
  ) {}
  step(dt: number): number {
    // Two half steps keep stiff springs stable at low frame rates.
    for (let i = 0; i < 3; i++) {
      const h = dt / 3;
      this.v += ((this.to - this.x) * this.k - this.v * this.d) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  kick(v: number): void {
    this.v += v;
  }
}
