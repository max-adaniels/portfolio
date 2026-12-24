// The ink renderer. A model is one merged surface mesh plus one batch of screen-space lines, both
// moved by a small table of part matrices, so a fifty-part assembly costs a handful of draw calls.
//
// Smooth surfaces get their outline from "conditional" edges: an edge is drawn only while the two
// triangles beside it fall on the same side of it on screen, which is exactly where the surface
// turns away from you. That gives every curve a crisp silhouette at any zoom.
//
// uK is how much depth the model has. At 0 it is a true front elevation lying on the paper; its real
// depth still orders the drawing, so hidden lines stay hidden.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  FloatType,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NearestFilter,
  Object3D,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
  type IUniform,
  type Texture,
} from 'three';

export const PAPER = '#eef1f6';
/** Line colours, by index. */
export const PALETTE = [
  '#16223d',
  '#6d7d99',
  '#2442c9',
  '#c8391f',
  '#ffffff',
  '#a9b6ca',
  '#3f7a58',
];
export const INK = 0;
export const SOFT = 1;
export const COBALT = 2;
export const RED = 3;
export const WHITE = 4;
export const FAINT = 5;
export const GREEN = 6;

export const SOLID = 0;
export const DASHED = 1;
export const CENTRE = 2;
export const FLOW = 3;
export const PENCIL = 4;

type U = Record<string, IUniform>;

/** Uniforms every ink material shares. */
export function sharedUniforms(): U {
  return {
    uView: { value: new Vector2(1, 1) },
    uDpr: { value: 1 },
    uTime: { value: 0 },
    uFog: { value: new Vector2(60, 120) },
    uPaper: { value: new Color(PAPER) },
    uPal: { value: PALETTE.map((c) => new Color(c)) },
  };
}

/** The paper itself. Surfaces that are still flat use it too, so they match the sheet exactly. */
export const PAPER_GLSL = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float gridLine(vec2 p, float step_, float px){
  vec2 q = p / step_; vec2 w = fwidth(q); vec2 g = abs(fract(q - .5) - .5) / max(w, 1e-5);
  float fade = 1. - smoothstep(.12, .4, max(w.x, w.y));
  return (1. - min(min(g.x, g.y) / px, 1.)) * fade; }
vec3 paperAt(vec2 p, vec3 base){
  vec3 c = base;
  float near = 1. - smoothstep(.01, .06, fwidth(p.x));
  c *= 1. + (vnoise(p * 1.3) - .5) * .022;
  c *= 1. + (vnoise(p * vec2(46., 90.)) - .5) * .016 * near;
  c = mix(c, vec3(.40, .55, .84), gridLine(p, .5, 1.) * .13);
  c = mix(c, vec3(.34, .48, .82), gridLine(p, 2.5, 1.2) * .2);
  return c; }
`;

const RIG_GLSL = /* glsl */ `
uniform highp sampler2D uRig;
uniform float uK;
uniform vec3 uCut; // cutting line x, gap, on/off
attribute float aPart;
varying vec4 vRig; // glow, era, alpha, cut distance
mat4 rigMatrix(int i){ return mat4(texelFetch(uRig, ivec2(0, i), 0), texelFetch(uRig, ivec2(1, i), 0), texelFetch(uRig, ivec2(2, i), 0), texelFetch(uRig, ivec2(3, i), 0)); }
vec3 rigPoint(mat4 m, vec3 p, float era){
  vec3 q = (m * vec4(p, 1.)).xyz;
  vRig.w = (q.x - uCut.x) * era;
  q.x += era * uCut.y;
  return q; }
`;

const DEPTH_GLSL = /* glsl */ `
float inkDepth(float vz, float zFull, float k, float bias){
  float z = vz * (1. - bias * k) + (zFull * .02 + bias * .4) * (1. - k);
  return (projectionMatrix[2][2] * z + projectionMatrix[3][2]) / -z; }
`;

// ---------------------------------------------------------------------------------------------
// Edges
// ---------------------------------------------------------------------------------------------
interface Edges {
  /** a, b, c0, c1 as 12 numbers per edge. */
  data: Float32Array;
  hard: Uint8Array;
}
const edgeCache = new WeakMap<BufferGeometry, Edges>();

function edgesOf(g: BufferGeometry, crease = 0.85): Edges {
  const cached = edgeCache.get(g);
  if (cached) return cached;
  const pos = g.attributes.position;
  const idx = g.index;
  const n = idx ? idx.count : pos.count;
  const ids = new Int32Array(pos.count);
  const seen = new Map<string, number>();
  const pts: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)}`;
    let id = seen.get(key);
    if (id === undefined) {
      id = pts.length / 3;
      pts.push(x, y, z);
      seen.set(key, id);
    }
    ids[i] = id;
  }
  const count = pts.length / 3;
  const map = new Map<number, number[]>();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  for (let i = 0; i < n; i += 3) {
    const t = [0, 1, 2].map((k) => ids[idx ? idx.getX(i + k) : i + k]);
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    a.fromArray(pts, t[0] * 3);
    b.fromArray(pts, t[1] * 3).sub(a);
    c.fromArray(pts, t[2] * 3).sub(a);
    b.cross(c);
    const l = b.length();
    if (l < 1e-10) continue;
    b.divideScalar(l);
    for (let k = 0; k < 3; k++) {
      const p = t[k];
      const q = t[(k + 1) % 3];
      const key = Math.min(p, q) * count + Math.max(p, q);
      const e = map.get(key);
      if (!e) map.set(key, [p, q, t[(k + 2) % 3], b.x, b.y, b.z, -1, 1]);
      else if (e[6] < 0) {
        e[6] = t[(k + 2) % 3];
        e[7] = e[3] * b.x + e[4] * b.y + e[5] * b.z;
      } else e[7] = -1;
    }
  }
  const data: number[] = [];
  const hard: number[] = [];
  for (const e of map.values()) {
    const isHard = e[6] < 0 || e[7] < crease;
    if (!isHard && e[7] > 0.99995) continue;
    const c1 = e[6] < 0 ? e[2] : e[6];
    for (const id of [e[0], e[1], e[2], c1])
      data.push(pts[id * 3], pts[id * 3 + 1], pts[id * 3 + 2]);
    hard.push(isHard ? 1 : 0);
  }
  const out = { data: new Float32Array(data), hard: new Uint8Array(hard) };
  edgeCache.set(g, out);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Line material and batches
// ---------------------------------------------------------------------------------------------
const LINE_VERT = /* glsl */ `
attribute vec3 a0; attribute vec3 a1;
attribute vec4 aStyle; // width, colour, dash, unused
attribute vec3 aRun;   // draw-on start, draw-on end, distance along the stroke
#ifdef RIG
attribute vec3 aC0; attribute vec3 aC1;
${RIG_GLSL}
#endif
uniform vec2 uView; uniform float uDpr; uniform float uAlpha; uniform float uBias; uniform vec2 uFog;
uniform vec3 uPal[7]; uniform float uWeight;
varying vec2 vP; varying vec4 vLine; varying vec3 vCol; varying vec3 vRun; varying float vA;
${DEPTH_GLSL}
void main(){
  gl_Position = vec4(2., 2., 2., 1.);
  float z0 = 0., z1 = 0., k = 1.;
  vec3 p0 = a0, p1 = a1;
  vA = uAlpha;
#ifdef RIG
  int part = int(aPart + .5);
  mat4 m = rigMatrix(part);
  vec4 info = texelFetch(uRig, ivec2(4, part), 0);
  vRig = info; k = uK;
  float cut1;
  p1 = rigPoint(m, a1, info.y); cut1 = vRig.w;
  p0 = rigPoint(m, a0, info.y);
  vRig.w = mix(vRig.w, cut1, position.x);
  vA *= info.z;
  if (vA < .01) return;
  z0 = p0.z; z1 = p1.z; p0.z *= k; p1.z *= k;
#endif
  vec4 v0 = modelViewMatrix * vec4(p0, 1.), v1 = modelViewMatrix * vec4(p1, 1.);
  const float near = .3;
  if (v0.z > -near && v1.z > -near) return;
  if (v0.z > -near) v0 = mix(v1, v0, (-near - v1.z) / (v0.z - v1.z));
  if (v1.z > -near) v1 = mix(v0, v1, (-near - v0.z) / (v1.z - v0.z));
  vec4 c0 = projectionMatrix * v0, c1 = projectionMatrix * v1;
  vec2 half_ = uView * .5;
  vec2 s0 = c0.xy / c0.w * half_, s1 = c1.xy / c1.w * half_;
  vec2 d = s1 - s0; float len = length(d);
#ifdef RIG
  if (aStyle.x < 0.) {
    vec3 q0 = rigPoint(m, aC0, info.y), q1 = rigPoint(m, aC1, info.y);
    q0.z *= k; q1.z *= k;
    vec4 e0 = projectionMatrix * modelViewMatrix * vec4(q0, 1.), e1 = projectionMatrix * modelViewMatrix * vec4(q1, 1.);
    vec2 t0 = e0.xy / e0.w * half_ - s0, t1 = e1.xy / e1.w * half_ - s0;
    if ((d.x * t0.y - d.y * t0.x) * (d.x * t1.y - d.y * t1.x) < 0.) return;
  }
#endif
  vec2 dir = len > 1e-4 ? d / len : vec2(1., 0.);
  vec2 nrm = vec2(-dir.y, dir.x);
  float w = abs(aStyle.x) * uWeight;
  float dist = position.x < .5 ? c0.w : c1.w;
  float unit = half_.y * projectionMatrix[1][1] / dist;
  float px = min(w * uDpr, w * .021 * unit);
  vA *= clamp(px / .9, 0., 1.);
  px = max(px, .9);
  vA *= 1. - smoothstep(uFog.x, uFog.y, dist);
  float pad = px * .5 + 1.;
  vec2 s = (position.x < .5 ? s0 - dir * pad : s1 + dir * pad) + nrm * position.y * pad;
  float vz = position.x < .5 ? v0.z : v1.z;
  if (k < 1.) {
    // Flat on the paper: the stroke has width, so take the paper's own depth under this corner
    vec3 n = (modelViewMatrix * vec4(0., 0., 1., 0.)).xyz;
    vec2 q = s / half_;
    vec3 ray = vec3((q.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (q.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.);
    vz = mix(-dot(n, v0.xyz) / dot(n, ray), vz, k);
  }
  gl_Position = vec4(s / half_, inkDepth(vz, position.x < .5 ? z0 : z1, k, uBias), 1.);
  vP = vec2(position.x < .5 ? -pad : len + pad, position.y * pad);
  float world = length(p1 - p0);
  float over = len > 1. ? pad / len : 0.;
  float f = position.x < .5 ? -over : 1. + over;
  vRun = vec3(mix(aRun.x, aRun.y, clamp(f, 0., 1.)), aRun.z + world * f, aStyle.z);
  vLine = vec4(len, px * .5, unit, 0.);
  vCol = uPal[int(aStyle.y + .5)];
}`;

const LINE_FRAG = /* glsl */ `
uniform float uDraw; uniform float uTime;
varying vec2 vP; varying vec4 vLine; varying vec3 vCol; varying vec3 vRun; varying float vA;
#ifdef RIG
varying vec4 vRig;
#endif
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float inside(float a, float b, float x, float aa){ return smoothstep(a - aa, a + aa, x) * (1. - smoothstep(b - aa, b + aa, x)); }
void main(){
#ifdef RIG
  if (vRig.w < 0.) discard;
#endif
  if (vRun.x > uDraw) discard;
  float d = length(vec2(vP.x - clamp(vP.x, 0., vLine.x), vP.y));
  float a = clamp(vLine.y - d + .5, 0., 1.) * vA;
  float kind = vRun.z, s = vRun.y, aa = .6 / vLine.z;
  if (kind > .5 && kind < 1.5) a *= inside(.02, .13, mod(s, .19), aa);
  else if (kind > 1.5 && kind < 2.5) { float m = mod(s, .72); a *= max(inside(.02, .46, m, aa), inside(.55, .63, m, aa)); }
  else if (kind > 2.5 && kind < 3.5) a *= inside(.02, .16, mod(s - uTime * .8, .3), aa);
  else if (kind > 3.5) { float g = hash21(floor(gl_FragCoord.xy * .7)); a *= mix(1., .35 + g, .55); }
  if (a < .004) discard;
  gl_FragColor = vec4(vCol, a);
  #include <colorspace_fragment>
}`;

const QUAD = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);

export interface LineOpts {
  weight?: number;
  bias?: number;
  depthTest?: boolean;
}

export function lineMaterial(shared: U, extra: U, rig: boolean, o: LineOpts = {}): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: LINE_VERT,
    fragmentShader: LINE_FRAG,
    defines: rig ? { RIG: 1 } : {},
    uniforms: {
      ...shared,
      uAlpha: { value: 1 },
      uDraw: { value: 2 },
      uBias: { value: o.bias ?? 0.0022 },
      uWeight: { value: o.weight ?? 1 },
      ...extra,
    },
    transparent: true,
    depthWrite: false,
    depthTest: o.depthTest ?? true,
    side: DoubleSide,
  });
}

interface LineArrays {
  a0: number[];
  a1: number[];
  style: number[];
  run: number[];
  c0?: number[];
  c1?: number[];
  part?: number[];
}

export function lineGeometry(l: LineArrays): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(QUAD, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const put = (name: string, v: number[] | undefined, size: number) => {
    if (v) g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(v), size));
  };
  put('a0', l.a0, 3);
  put('a1', l.a1, 3);
  put('aStyle', l.style, 4);
  put('aRun', l.run, 3);
  put('aC0', l.c0, 3);
  put('aC1', l.c1, 3);
  put('aPart', l.part, 1);
  g.instanceCount = l.a0.length / 3;
  return g;
}

// ---------------------------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------------------------
const SURF_VERT_PARS = /* glsl */ `
${RIG_GLSL}
attribute vec4 aSurf;
varying vec4 vSurf; varying vec3 vObj; varying vec2 vSheet; varying vec3 vPosed;
${DEPTH_GLSL}
`;
const SURF_FRAG_PARS = /* glsl */ `
uniform float uMat; uniform float uDpr; uniform vec2 uOrigin; uniform vec3 uPaper; uniform vec3 uEye;
uniform vec3 uCut; uniform vec3 uPal[7];
varying vec4 vRig; varying vec4 vSurf; varying vec3 vObj; varying vec2 vSheet; varying vec3 vPosed;
${PAPER_GLSL}
float stripes(float x, float duty){ float w = fwidth(x); float f = abs(fract(x) - .5) * 2.; return smoothstep(1. - duty - w, 1. - duty + w, f); }
`;

function surfaceMaterial(shared: U, own: U, opts: { glass?: boolean; map?: Texture }) {
  // Every variant is another shader for the graphics driver to prepare, at a third of a second each
  // in Firefox. So nothing is left out for models that aren't cut open, and glass draws in one pass.
  const m = new MeshStandardMaterial({
    vertexColors: true,
    side: DoubleSide,
    forceSinglePass: true,
    transparent: opts.glass ?? false,
    depthWrite: !opts.glass,
    map: opts.map ?? null,
  });
  if (opts.glass) m.defines = { ...m.defines, GLASS: 1 };
  m.customProgramCacheKey = () => `ink-${opts.glass ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${SURF_VERT_PARS}`)
      .replace(
        '#include <beginnormal_vertex>',
        `int part_ = int(aPart + .5); mat4 rig_ = rigMatrix(part_); vec4 info_ = texelFetch(uRig, ivec2(4, part_), 0);
        vRig = info_; vSurf = aSurf; vObj = position;
        vec3 objectNormal = normalize(mat3(rig_) * normal);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = rigPoint(rig_, position, info_.y);
        float zFull_ = transformed.z; transformed.z *= uK; vPosed = transformed;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        gl_Position.z = inkDepth(mvPosition.z, zFull_, uK, 0.) * gl_Position.w;
        vSheet = (modelMatrix * vec4(transformed, 1.)).xy;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURF_FRAG_PARS}`)
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = vSurf.x;
        if (vRig.w < 0. || vRig.z < .02) discard;`,
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec3 inkCol = uPal[0];
        float lum = dot(outgoingLight, vec3(.3, .6, .1)) / max(dot(diffuseColor.rgb, vec3(.3, .6, .1)), .06);
        lum = mix(lum, 1., metalnessFactor * .6);
        vec2 q = (gl_FragCoord.xy - uOrigin) / uDpr;
        float h = stripes((q.x + q.y) / 6.5, .22) * smoothstep(.74, .5, lum);
        h = max(h, stripes((q.x - q.y) / 6.5, .22) * smoothstep(.5, .3, lum));
        outgoingLight = mix(outgoingLight, mix(outgoingLight, inkCol, .55), h * uMat);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.15, clamp(vRig.x, 0., 1.));
        vec3 flatPaper = paperAt(vSheet, uPaper);
        outgoingLight = mix(flatPaper, outgoingLight, uMat);
        if (vSurf.z > .5) {
          float cutHatch = stripes((vObj.x + vObj.y + vObj.z) * 9., .16);
          outgoingLight = mix(mix(flatPaper, vec3(.93, .95, .985), uMat), uPal[2], cutHatch * .75);
        }
        if (!gl_FrontFacing && abs(vRig.y) > .5) {
          float plane = uCut.x + vRig.y * uCut.y;
          vec3 ray = vPosed - uEye;
          vec3 hit = uEye + ray * ((plane - uEye.x) / ray.x);
          float capHatch = stripes((hit.y + hit.z * vRig.y) * 9., .2);
          outgoingLight = mix(vec3(.95, .965, .99), vRig.y > 0. ? uPal[1] : uPal[2], capHatch * .85);
        }
        #ifdef GLASS
          diffuseColor.a = mix(.0, vSurf.w, uMat) * vRig.z + clamp(dot(totalSpecular, vec3(.4)), 0., .5) * uMat;
        #endif
        #include <opaque_fragment>`,
      );
  };
  return m;
}

function shadowMaterial(own: U) {
  const m = new MeshDepthMaterial({ side: DoubleSide });
  m.customProgramCacheKey = () => 'ink-depth';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${RIG_GLSL}`)
      .replace(
        '#include <begin_vertex>',
        `int part_ = int(aPart + .5); vRig = texelFetch(uRig, ivec2(4, part_), 0);
        vec3 transformed = rigPoint(rigMatrix(part_), position, vRig.y); transformed.z *= uK;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vRig;')
      .replace('#include <map_fragment>', 'if (vRig.w < 0. || vRig.z < .5) discard;');
  };
  return m;
}

// ---------------------------------------------------------------------------------------------
// Building
// ---------------------------------------------------------------------------------------------
export interface SurfaceOpts {
  rough?: number;
  metal?: number;
  /** Draw this surface as a sectioned (cut) face. */
  section?: boolean;
  /** 0..1 opacity: moves the surface to the glass layer. */
  glass?: number;
  /** Uses the model's map texture and the geometry's own uv. */
  map?: boolean;
  /** Line weight multiplier; 0 for no lines. */
  line?: number;
  lineColor?: number;
}

/** A moving piece of a model. Nest parts to make linkages. */
export class Part extends Object3D {
  glow = 0;
  alpha = 1;
  /** Which side of the cutting line this belongs to: 1 right, -1 left, 0 both. */
  era = 0;
  index = 0;
}

interface Layer {
  pos: number[];
  nor: number[];
  col: number[];
  uv: number[];
  part: number[];
  surf: number[];
}
const layer = (): Layer => ({ pos: [], nor: [], col: [], uv: [], part: [], surf: [] });

export class InkBuilder {
  readonly root = new Object3D();
  readonly parts: Part[] = [];
  private solid = layer();
  private glass = layer();
  private mapped = layer();
  private lines: Required<LineArrays> = {
    a0: [],
    a1: [],
    style: [],
    run: [],
    c0: [],
    c1: [],
    part: [],
  };

  part(name: string, parent: Object3D = this.root): Part {
    const p = new Part();
    p.name = name;
    p.index = this.parts.length;
    this.parts.push(p);
    parent.add(p);
    return p;
  }

  add(p: Part, g: BufferGeometry, color: string, at?: Matrix4, o: SurfaceOpts = {}): this {
    const m = at ?? IDENTITY;
    const l = o.map ? this.mapped : o.glass ? this.glass : this.solid;
    if (!g.attributes.normal) g.computeVertexNormals();
    const { position, normal, uv } = g.attributes;
    const idx = g.index;
    const n = idx ? idx.count : position.count;
    const c = tint.set(color);
    const nm = m.determinant() < 0 ? -1 : 1;
    for (let k = 0; k < n; k++) {
      // Mirrored placements need their winding turned round to stay front-facing.
      const j = nm < 0 ? k - (k % 3) + (2 - (k % 3)) : k;
      const i = idx ? idx.getX(j) : j;
      va.fromBufferAttribute(position as BufferAttribute, i).applyMatrix4(m);
      vb.fromBufferAttribute(normal as BufferAttribute, i).transformDirection(m);
      l.pos.push(va.x, va.y, va.z);
      l.nor.push(vb.x, vb.y, vb.z);
      l.col.push(c.r, c.g, c.b);
      if (o.map) l.uv.push(uv.getX(i), uv.getY(i));
      l.part.push(p.index);
      l.surf.push(o.rough ?? 0.75, o.metal ?? 0, o.section ? 1 : 0, o.glass ?? 1);
    }
    if (o.line === 0) return this;
    const e = edgesOf(g);
    const w = o.line ?? 1;
    const L = this.lines;
    for (let i = 0; i < e.hard.length; i++) {
      const v = [0, 3, 6, 9].map((k) =>
        va
          .fromArray(e.data, i * 12 + k)
          .applyMatrix4(m)
          .toArray(),
      );
      L.a0.push(...v[0]);
      L.a1.push(...v[1]);
      L.c0.push(...v[2]);
      L.c1.push(...v[3]);
      L.style.push(e.hard[i] ? 1.15 * w : -1.7 * w, o.lineColor ?? INK, 0, 0);
      L.run.push(0, 0, 0);
      L.part.push(p.index);
    }
    return this;
  }

  /** A free ink line on a part, for detail that isn't an edge. */
  line(p: Part, pts: Vector3[], width = 0.8, color = INK, dash = SOLID): this {
    const L = this.lines;
    let s = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      L.a0.push(a.x, a.y, a.z);
      L.a1.push(b.x, b.y, b.z);
      L.c0.push(0, 0, 0);
      L.c1.push(0, 0, 0);
      L.style.push(width, color, dash, 0);
      L.run.push((i - 1) / (pts.length - 1), i / (pts.length - 1), s);
      L.part.push(p.index);
      s += a.distanceTo(b);
    }
    return this;
  }

  build(shared: U, o: { map?: Texture; ghost?: boolean } = {}): InkModel {
    return new InkModel(
      this.root,
      this.parts,
      [this.solid, this.mapped, this.glass],
      this.lines,
      shared,
      o,
    );
  }
}
const IDENTITY = new Matrix4();
const tint = new Color();
const va = new Vector3();
const vb = new Vector3();

function surfaceGeometry(l: Layer): BufferGeometry {
  const g = new BufferGeometry();
  const f = (v: number[], n: number) => new BufferAttribute(new Float32Array(v), n);
  g.setAttribute('position', f(l.pos, 3));
  g.setAttribute('normal', f(l.nor, 3));
  g.setAttribute('color', f(l.col, 3));
  if (l.uv.length) g.setAttribute('uv', f(l.uv, 2));
  g.setAttribute('aPart', f(l.part, 1));
  g.setAttribute('aSurf', f(l.surf, 4));
  return g;
}

export class InkModel {
  /** Place this on the sheet. The model hangs from it. */
  readonly group = new Group();
  /** The flat drawing left behind on the paper. */
  readonly ghost = new Group();
  readonly u: U;
  readonly lineUniforms: U;
  private rig: DataTexture;
  private rest: DataTexture | null = null;
  private ghostLines: ShaderMaterial | null = null;
  private ghostK = { value: 0 };
  private meshes: Mesh[] = [];

  constructor(
    readonly root: Object3D,
    readonly parts: Part[],
    layers: Layer[],
    lines: LineArrays,
    shared: U,
    o: { map?: Texture; ghost?: boolean },
  ) {
    const tex = () => {
      const t = new DataTexture(
        new Float32Array(parts.length * 20),
        5,
        parts.length,
        RGBAFormat,
        FloatType,
      );
      t.minFilter = t.magFilter = NearestFilter;
      return t;
    };
    this.rig = tex();
    this.u = {
      uRig: { value: this.rig },
      uK: { value: 1 },
      uMat: { value: 1 },
      uCut: { value: new Vector3(0, 0, 0) },
      uOrigin: { value: new Vector2() },
      uEye: { value: new Vector3() },
    };
    const depth = shadowMaterial(this.u);
    layers.forEach((l, i) => {
      if (!l.pos.length) return;
      const glass = i === 2;
      const mat = surfaceMaterial(shared, this.u, {
        glass,
        map: i === 1 ? o.map : undefined,
      });
      const mesh = new Mesh(surfaceGeometry(l), mat);
      mesh.frustumCulled = false;
      mesh.castShadow = !glass;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = depth;
      mesh.renderOrder = glass ? 8 : 4;
      this.meshes.push(mesh);
      this.group.add(mesh);
    });
    const geo = lineGeometry(lines);
    const mat = lineMaterial(shared, this.u, true);
    this.lineUniforms = mat.uniforms;
    const mesh = new Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    this.group.add(mesh);
    this.sync();

    if (o.ghost !== false) {
      this.rest = tex();
      this.writeRest();
      const u = { ...this.u, uRig: { value: this.rest }, uK: this.ghostK };
      const fill = new MeshDepthMaterial({ colorWrite: false, side: DoubleSide });
      fill.customProgramCacheKey = () => 'ink-ghost';
      fill.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader
          .replace('#include <common>', `#include <common>\n${RIG_GLSL}${DEPTH_GLSL}`)
          .replace(
            '#include <begin_vertex>',
            `int part_ = int(aPart + .5); vRig = texelFetch(uRig, ivec2(4, part_), 0);
            vec3 transformed = rigPoint(rigMatrix(part_), position, vRig.y); float zFull_ = transformed.z; transformed.z = 0.;`,
          )
          .replace(
            '#include <project_vertex>',
            '#include <project_vertex>\ngl_Position.z = inkDepth(mvPosition.z, zFull_, 0., 0.) * gl_Position.w;',
          );
      };
      for (const m of this.meshes) {
        const g = new Mesh(m.geometry, fill);
        g.frustumCulled = false;
        g.renderOrder = 2;
        this.ghost.add(g);
      }
      this.ghostLines = lineMaterial(shared, u, true, { weight: 0.62 });
      const gl = new Mesh(geo, this.ghostLines);
      gl.frustumCulled = false;
      gl.renderOrder = 3;
      this.ghost.add(gl);
    }
  }

  /** Freezes the current pose as the drawing on the paper. */
  writeRest(): void {
    this.sync();
    if (!this.rest) return;
    (this.rest.image.data as Float32Array).set(this.rig.image.data as Float32Array);
    this.rest.needsUpdate = true;
  }

  /** Sends part positions to the GPU. Call after moving parts. */
  sync(): void {
    this.root.updateMatrixWorld(true);
    const d = this.rig.image.data as Float32Array;
    for (const p of this.parts) {
      p.matrixWorld.toArray(d, p.index * 20);
      d[p.index * 20 + 16] = p.glow;
      d[p.index * 20 + 17] = p.era;
      d[p.index * 20 + 18] = p.alpha;
    }
    this.rig.needsUpdate = true;
  }

  /** 0 is a drawing on the sheet, 1 is a solid thing. */
  setDepth(k: number, ghostAlpha: number): void {
    this.u.uK.value = Math.max(k, 0);
    this.u.uMat.value = Math.min(1, k * 1.4);
    this.ghost.visible = ghostAlpha > 0.01;
    if (this.ghostLines) this.ghostLines.uniforms.uAlpha.value = ghostAlpha;
  }

  /** A point on a part, in world space, including the flattening. */
  worldPoint(p: Part, local: Vector3, out: Vector3): Vector3 {
    out.copy(local).applyMatrix4(p.matrixWorld);
    out.x += p.era * (this.u.uCut.value as Vector3).y;
    out.z *= this.u.uK.value;
    return this.group.localToWorld(out);
  }

  /** Places another object (such as lettering) on a part, following the flattening. */
  carry(p: Part, o: Object3D): void {
    const k = Math.max(this.u.uK.value, 0.0001);
    o.matrixAutoUpdate = false;
    o.matrix.makeScale(1, 1, k).multiply(p.matrixWorld);
    o.matrixWorldNeedsUpdate = true;
  }

  dispose(): void {
    this.rig.dispose();
    this.rest?.dispose();
    this.meshes.forEach((m) => m.customDepthMaterial?.dispose());
  }
}
