// Shaders shared by the marbles: painted sky and ground shells, glass, weather and the hole
// between this dialog and the page behind it.
import {
  AddEquation,
  BackSide,
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  FrontSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  NormalBlending,
  OneFactor,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector2,
  Vector3,
  Vector4,
  ZeroFactor,
  type IUniform,
  type Side,
} from 'three';
import { rng } from '../../kit';

/** Uniforms every shader in one marble shares, updated once a frame. */
export interface Shared {
  uTime: IUniform<number>;
  /** How far this marble has faded into the space around it, 0..1. */
  uHaze: IUniform<number>;
  uHazeColor: IUniform<Color>;
  /** Extra weather, 0..1: rises when the marble is spun hard. */
  uStir: IUniform<number>;
  /** 0 outside, 1 when the camera is within the glass. */
  uInside: IUniform<number>;
  uNoise: IUniform<DataTexture>;
}
export const shared = (): Shared => ({
  uTime: { value: 0 },
  uHaze: { value: 0 },
  uHazeColor: { value: new Color() },
  uStir: { value: 0 },
  uInside: { value: 0 },
  uNoise: { value: noiseTable },
});

/** A colour literal for GLSL, in linear light. */
export const rgb = (hex: string) => {
  const c = new Color(hex);
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
};

/**
 * Value noise from a table. Working it out in the shader instead made Firefox, which compiles
 * shaders one at a time, freeze for seconds. Red is one slice of the noise, green the slice above.
 */
const noiseTable = (() => {
  const r = rng(5);
  const one = Uint8Array.from({ length: 65536 }, () => r() * 256);
  const data = new Uint8Array(65536 * 4);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      data[(y * 256 + x) * 4] = one[y * 256 + x];
      data[(y * 256 + x) * 4 + 1] = one[((y + 17) % 256) * 256 + ((x + 37) % 256)];
    }
  const t = new DataTexture(data, 256, 256);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
})();

/** Needs `uNoise` in the material's uniforms; everything in `shared()` has it. */
export const NOISE = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  uniform sampler2D uNoise;
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 rg = textureLod(uNoise, (i.xy + f.xy + i.z * vec2(37, 17) + 0.5) / 256.0, 0.0).rg;
    return mix(rg.x, rg.y, f.z);
  }
  float fbm(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return s;
  }
`;

const COMMON = /* glsl */ `
  uniform float uTime, uHaze, uStir, uInside;
  uniform vec3 uHazeColor;
  ${NOISE}
`;

/**
 * A surface of the marble painted by `body`, which must define
 * `vec3 paint(vec3 p, vec3 n, vec3 v)`: p is the local position, v points at the camera.
 */
export function painted(
  u: Shared,
  body: string,
  opts: { side?: Side; uniforms?: Record<string, IUniform> } = {},
): ShaderMaterial {
  return new ShaderMaterial({
    side: opts.side ?? FrontSide,
    uniforms: { ...u, ...opts.uniforms },
    vertexShader: /* glsl */ `
      varying vec3 vP, vN, vV;
      void main() {
        vP = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = mat3(modelMatrix) * normal;
        vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vN, vV;
      ${COMMON}
      ${body}
      void main() {
        vec3 c = paint(vP, normalize(vN), normalize(vV));
        gl_FragColor = vec4(mix(c, uHazeColor, uHaze), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export const skyMaterial = (u: Shared, body: string, uniforms = {}) =>
  painted(u, body, { side: BackSide, uniforms });

/** The shell: bright where it turns away from you, with a window reflected in the shoulder. */
export function glassMaterial(u: Shared, tint: string, strength: number): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...u, uTint: { value: new Color(tint) }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      varying vec3 vN, vV;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = mat3(modelMatrix) * normal;
        vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vV;
      uniform vec3 uTint;
      uniform float uStrength, uHaze;
      float pane(vec3 r, vec3 l, vec2 size) {
        float d = dot(r, l);
        if (d < 0.05) return 0.0;
        vec3 t = normalize(cross(vec3(0, 1, 0), l));
        vec2 q = vec2(dot(r, t), dot(r, cross(l, t))) / d;
        vec2 e = smoothstep(size, size - 0.05, abs(q));
        vec2 bar = smoothstep(vec2(0.012), vec2(0.035), abs(q));
        return e.x * e.y * bar.x * bar.y * (0.55 + 0.45 * smoothstep(-size.y, size.y, q.y));
      }
      void main() {
        vec3 n = normalize(vN), v = normalize(vV), r = reflect(-v, n);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 3.0);
        float edge = smoothstep(0.86, 1.0, 1.0 - ndv);
        float window = pane(r, normalize(vec3(-0.62, 0.62, 0.5)), vec2(0.34, 0.46));
        float strip = pane(r, normalize(vec3(0.9, 0.12, -0.1)), vec2(0.16, 0.7)) * 0.5;
        float bounce = pow(max(dot(r, normalize(vec3(0.35, -0.9, 0.1))), 0.0), 7.0) * rim * 1.6;
        // A little oil-film colour where the glass is steepest.
        vec3 film = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + ndv * 2.2 + n.y * 0.4));
        vec3 c = mix(uTint, film, 0.22 * rim) * (rim * 0.75 + edge * 0.35 + bounce);
        float glint = (window * 0.5 + strip * 0.35) * uStrength;
        float a = clamp(rim * 0.62 + edge * 0.3 + bounce + glint, 0.0, 1.0);
        c += glint;
        a *= 1.0 - uHaze * 0.75;
        gl_FragColor = vec4(c / max(a, 0.001), a);
        #include <colorspace_fragment>
      }`,
  });
}

/** The space around the marbles: a soft pool of light behind the one in front. */
export function backdropMaterial() {
  return new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTop: { value: new Color() },
      uBottom: { value: new Color() },
      uGlow: { value: new Color() },
      uCentre: { value: new Vector2() },
      uAspect: { value: 1 },
      uTime: { value: 0 },
      uStars: { value: 0 },
      uGrid: { value: 0 },
      uSize: { value: 0.6 },
      uNoise: { value: noiseTable },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uTop, uBottom, uGlow;
      uniform vec2 uCentre;
      uniform float uAspect, uTime, uStars, uGrid, uSize;
      ${NOISE}
      void main() {
        vec2 q = (vUv - uCentre) * vec2(uAspect, 1.0);
        float t = smoothstep(-1.0, 1.0, vUv.y + 0.12 * sin(vUv.x * 1.7 + uTime * 0.08));
        vec3 c = mix(uBottom, uTop, t);
        float r = length(q) / uSize;
        float haze = fbm(vec3(q * 1.1, uTime * 0.04));
        c = mix(c, uGlow, exp(-r * r * 0.42) * (0.5 + 0.5 * haze));
        // Light falling through the marble onto nothing in particular.
        vec2 f = (q - vec2(0.0, -uSize * 1.22)) / vec2(uSize * 0.95, uSize * 0.15);
        c = mix(c, uGlow * 1.12, 0.6 * exp(-dot(f, f)));
        vec2 s = (q - vec2(0.0, -uSize * 1.2)) / vec2(uSize * 0.5, uSize * 0.06);
        c *= 1.0 - 0.16 * exp(-dot(s, s));
        // Faint drafting rings for the paper world, stars for the night ones.
        float ring = abs(fract(r * 2.0) - 0.5) * 2.0;
        float w = fwidth(r * 2.0) * 2.0;
        c = mix(c, vec3(0.03, 0.06, 0.5), uGrid * 0.13 * (1.0 - smoothstep(0.0, w, ring)) * smoothstep(3.4, 1.0, r));
        vec2 g = q * 34.0;
        float h = hash(vec3(floor(g), 3.0));
        float tw = 0.6 + 0.4 * sin(uTime * (0.6 + h * 2.0) + h * 40.0);
        c += uStars * step(0.972, h) * tw * smoothstep(0.14, 0.0, length(fract(g) - 0.5)) * 0.7;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
      }`,
  });
}

/** Each world tears open in its own way. */
export type Edge = 'paper' | 'foam' | 'light' | 'pixel';
const EDGES: Edge[] = ['paper', 'foam', 'light', 'pixel'];

/**
 * Two full-screen passes. `rim` paints the lip of the hole; `cut` erases what is inside it, colour
 * and alpha together, so the live page shows through the canvas.
 */
export function holeMaterials() {
  const uniforms = {
    uCentre: { value: new Vector2() },
    uRadius: { value: 0 },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    uEdge: { value: 0 },
    uColor: { value: new Color() },
    /** 0..1 as the camera meets the glass. */
    uRipple: { value: 0 },
    uPx: { value: 0.02 },
    uNoise: { value: noiseTable },
  };
  const vertexShader = `varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const head = /* glsl */ `
    varying vec2 vUv;
    uniform vec2 uCentre;
    uniform vec3 uColor;
    uniform float uRadius, uAspect, uTime, uEdge, uRipple, uPx;
    ${NOISE}
    float lip(vec2 q) {
      if (uRadius <= 0.0) return 0.0;
      float a = atan(q.y, q.x);
      vec3 ring = vec3(cos(a), sin(a), 0.0);
      float grow = min(uRadius * 1.3, 0.35 + uRadius);
      if (uEdge < 0.5) // torn paper
        return (fbm(ring * 3.5 + 2.0) - 0.47) * 0.30 * grow + (noise(ring * 46.0) - 0.5) * 0.028 * grow;
      if (uEdge < 1.5) // a wave going out
        return (sin(a * 5.0 + uTime * 2.2) * 0.028 + sin(a * 9.0 - uTime * 3.1) * 0.016
          + (fbm(ring * 4.0 + uTime * 0.4) - 0.47) * 0.16) * grow;
      return (fbm(ring * 2.0 + uTime * 0.6) - 0.47) * 0.1 * grow;
    }
    // Negative inside the hole.
    float field() {
      vec2 q = (vUv - uCentre) * vec2(uAspect, 1.0);
      if (uEdge > 2.5) {
        vec2 cell = floor(q / uPx) + 0.5;
        return length(cell * uPx) - uRadius + (hash(vec3(cell, 5.0)) - 0.5) * 0.34 * (0.3 + uRadius);
      }
      return length(q) - uRadius - lip(q);
    }
  `;
  const rim = new ShaderMaterial({
    uniforms,
    vertexShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: NormalBlending,
    fragmentShader: /* glsl */ `
      ${head}
      void main() {
        float a = 0.0;
        vec3 c = uColor;
        if (uRadius > 0.001) {
          float d = field(), g = 0.3 + uRadius;
          if (uEdge < 0.5) {
            float fibre = noise(vec3(vUv * 60.0, 2.0)) * 0.03;
            a = smoothstep(0.075 * g + fibre * g, 0.05 * g, d);
            c = mix(vec3(0.95, 0.96, 0.98), vec3(0.62, 0.67, 0.76), smoothstep(0.0, 0.08 * g, d));
            a = max(a, 0.42 * exp(-max(d - 0.05 * g, 0.0) / (0.09 * g)) );
          } else if (uEdge < 1.5) {
            float n = fbm(vec3(vUv * vec2(uAspect, 1.0) * 14.0, uTime * 0.7));
            a = smoothstep(0.16 * g, 0.0, d + (n - 0.5) * 0.12 * g);
            c = mix(uColor, vec3(1.0, 0.97, 0.93), smoothstep(0.1 * g, 0.0, d + (n - 0.5) * 0.1));
          } else if (uEdge < 2.5) {
            a = exp(-max(d, 0.0) / (0.13 * g));
            c = mix(uColor, vec3(1.0), exp(-max(d, 0.0) / (0.04 * g)));
          } else {
            a = step(d, 0.07 * g) + 0.45 * step(d, 0.17 * g);
            c = mix(uColor * 0.7, vec3(1.0), step(d, 0.035 * g));
          }
        }
        if (uRipple > 0.0 && uRipple < 1.0) {
          vec2 q = vUv * vec2(uAspect, 1.0);
          float r = length(q), fade = 1.0 - uRipple;
          float w = 0.0;
          for (int i = 0; i < 3; i++) {
            float at = uRipple * 2.6 - float(i) * 0.24;
            w += exp(-pow((r - at) / (0.03 + 0.05 * uRipple), 2.0)) / (1.0 + float(i)) * step(0.0, at);
          }
          float sheen = (w * 0.55 + 0.25 * fade * fade) * fade;
          c = mix(c, vec3(1.0), sheen / max(a + sheen, 0.001));
          a = clamp(a + sheen, 0.0, 1.0);
        }
        if (a < 0.002) discard;
        gl_FragColor = vec4(c, min(a, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const cut = new ShaderMaterial({
    uniforms,
    vertexShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: ZeroFactor,
    blendDst: SrcAlphaFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: SrcAlphaFactor,
    fragmentShader: /* glsl */ `
      ${head}
      void main() {
        float d = field();
        float soft = uEdge > 2.5 ? 0.0001 : uEdge > 0.5 ? 0.02 + 0.08 * uRadius : 0.004;
        gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(-soft, 0.0, d));
      }`,
  });
  return { uniforms, rim, cut, edgeIndex: (e: Edge) => EDGES.indexOf(e) };
}

/** Things flying past while you fall through a world. */
export interface RushStyle {
  shape: 'sheet' | 'spray' | 'pixel';
  colors: [string, string];
  count: number;
}
const SHAPES = ['sheet', 'spray', 'pixel'];
const SIZE: Record<RushStyle['shape'], [number, number]> = {
  sheet: [0.034, 0.046],
  spray: [0.007, 0.007],
  pixel: [0.0075, 0.0075],
};

export function makeRush(style: RushStyle): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const g = new InstancedBufferGeometry();
  const plane = new PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.getAttribute('position'));
  const r = rng(11);
  const seeds = new Float32Array(style.count * 4).map(() => r());
  g.setAttribute('seed', new InstancedBufferAttribute(seeds, 4));
  g.instanceCount = style.count;
  const m = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      uTravel: { value: 0 },
      uAmount: { value: 0 },
      uSize: { value: new Vector2(...SIZE[style.shape]) },
      uShape: { value: SHAPES.indexOf(style.shape) },
      uA: { value: new Color(style.colors[0]) },
      uB: { value: new Color(style.colors[1]) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uTravel, uAmount, uShape;
      uniform vec2 uSize;
      varying vec2 vQ;
      varying float vA, vS;
      void main() {
        vQ = position.xy;
        vS = seed.w;
        float k = fract(seed.z + uTravel * (0.7 + 0.6 * seed.w));
        vec2 at = (seed.xy * 2.0 - 1.0) * vec2(0.62, 0.42);
        at += normalize(at + 0.0001) * 0.055;
        vec3 p = vec3(at, mix(-0.8, -0.04, k));
        vec2 s = uSize * (0.6 + 0.8 * seed.w);
        if (uShape < 0.5) {
          float t = uTravel * (5.0 + 8.0 * seed.x) + seed.y * 6.28, c = cos(t), n = sin(t);
          vec3 q = vec3(position.xy * s, sin(position.x * 3.0) * 0.008);
          q.xz = mat2(c, -n, n, c) * q.xz;
          q.xy = mat2(n, c, -c, n) * q.xy;
          p += q;
        } else p.xy += position.xy * s;
        vA = uAmount * smoothstep(0.0, 0.25, k) * smoothstep(1.0, 0.9, k);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uA, uB;
      uniform float uShape;
      varying vec2 vQ;
      varying float vA, vS;
      void main() {
        float a = 1.0;
        vec3 c = mix(uA, uB, step(0.72, vS));
        if (uShape < 0.5) {
          vec2 e = abs(vQ);
          float line = step(0.43, max(e.x, e.y)) * step(max(e.x, e.y), 0.455);
          line += step(0.8, fract(vQ.y * 6.0)) * step(e.x, 0.3) * step(e.y, 0.32) * 0.5;
          c = mix(uA, uB, clamp(line, 0.0, 1.0));
        } else if (uShape < 1.5) a = smoothstep(0.5, 0.1, length(vQ));
        gl_FragColor = vec4(c, a * vA);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  mesh.visible = false;
  return mesh;
}

/** A soft round light that always faces you. */
export function glowMaterial(color: string, strength = 1): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    uniforms: { uColor: { value: new Color(color) }, uPower: { value: strength } },
    vertexShader: /* glsl */ `
      varying vec2 vQ;
      void main() {
        vQ = position.xy * 2.0;
        float s = length(modelMatrix[0].xyz);
        vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        c.xy += position.xy * s;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      uniform vec3 uColor;
      uniform float uPower;
      void main() {
        float r = length(vQ);
        float k = max(1.0 - r, 0.0);
        float a = k * k * k * 0.8 + 0.6 * exp(-r * r * 60.0) * step(r, 1.0);
        gl_FragColor = vec4(uColor * a * uPower, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const v4 = (x: number, y: number, z: number, w: number) => new Vector4(x, y, z, w);
