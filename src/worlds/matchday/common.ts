// Everything the ground shares: sizes, the uniforms every shader reads, and common GLSL.
import {
  AdditiveBlending,
  Color,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type BufferGeometry,
  type IUniform,
  type ShaderMaterialParameters,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uNoise, VN } from '../kit';

/** Metres. The pitch is centred on the origin and the move attacks -z. */
export const HALF_W = 34;
export const HALF_L = 52.5;

/** Floodlight pylons: far left, far right, near left, near right. */
export const LAMPS = [
  new Vector3(-62, 48, -84),
  new Vector3(62, 48, -84),
  new Vector3(-62, 48, 84),
  new Vector3(62, 48, 84),
];

export interface Shared {
  [name: string]: IUniform;
  uTime: IUniform<number>;
  uLamp: IUniform<Vector4>;
  uLampPos: IUniform<Vector3[]>;
  uHaze: IUniform<Color>;
  uHazeD: IUniform<number>;
  /** 0 football, 1 rugby. */
  uCode: IUniform<number>;
  /** Radius of the change sweeping out from the centre spot, in metres. */
  uCodeR: IUniform<number>;
  uKitA: IUniform<Color>;
  uKitB: IUniform<Color>;
  /** How loud the crowd is, 0..1. */
  uHype: IUniform<number>;
  /** Mexican wave: position round the ground (0..1) and height. */
  uWave: IUniform<Vector2>;
  /** Network signal: 1 fine, 0 gone. */
  uSignal: IUniform<number>;
  uPulse: IUniform<number>;
  /** 1 while the crowd in the right-hand stand ducks behind its cards. */
  uTifo: IUniform<number>;
}

export const makeShared = (): Shared => ({
  uTime: { value: 0 },
  uLamp: { value: new Vector4(0, 0, 0, 0) },
  uLampPos: { value: LAMPS },
  uHaze: { value: new Color(0, 0, 0) },
  uHazeD: { value: 0.0044 },
  uCode: { value: 0 },
  uCodeR: { value: 0 },
  uKitA: { value: new Color() },
  uKitB: { value: new Color() },
  uHype: { value: 0.2 },
  uWave: { value: new Vector2(0, 0) },
  uSignal: { value: 1 },
  uPulse: { value: 0 },
  uTifo: { value: 0 },
  uNoise,
});

export const KIT = {
  football: { a: new Color('#d3121f'), b: new Color('#f6f3ee') },
  rugby: { a: new Color('#00854a'), b: new Color('#ffb71b') },
};

export const COMMON = /* glsl */ `
#define PI 3.14159265
uniform float uTime, uHazeD, uCode, uCodeR, uHype, uSignal, uPulse, uTifo;
uniform vec4 uLamp;
uniform vec3 uLampPos[4];
uniform vec3 uHaze, uKitA, uKitB;
uniform vec2 uWave;
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${VN}
#define vnoise vn
float fbm(vec2 p){
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; }
  return s;
}
float lampSum(){ return dot(uLamp, vec4(.25)); }
vec3 air(vec3 c, float d){ return mix(uHaze, c, exp(-pow(d * uHazeD, 1.4))); }
`;

/** Keeps custom shaders right both with post-processing and drawn straight to the screen. */
export const FINISH = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

export function shader(
  shared: Shared,
  uniforms: Record<string, IUniform>,
  vertex: string,
  fragment: string,
  options: ShaderMaterialParameters = {},
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, ...uniforms },
    vertexShader: COMMON + vertex,
    fragmentShader: COMMON + fragment,
    ...options,
  });
}

/** A flat graphic laid on the grass, like the ones broadcasters paint in. */
export function pitchGraphic(
  shared: Shared,
  uniforms: Record<string, IUniform>,
  fragment: string,
  w: number,
  l: number,
  options: ShaderMaterialParameters = {},
): Mesh<BufferGeometry, ShaderMaterial> {
  const geo = new PlaneGeometry(w, l);
  geo.rotateX(-Math.PI / 2);
  const mat = shader(
    shared,
    uniforms,
    /* glsl */ `varying vec2 vUv; varying vec3 vW;
    void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragment,
    { transparent: true, depthWrite: false, blending: AdditiveBlending, ...options },
  );
  const m = new Mesh(geo, mat);
  m.position.y = 0.03;
  m.renderOrder = 2;
  return m;
}

export const FONT = '"Saira Extra Condensed", "Arial Narrow", sans-serif';
export const heavy = (px: number) => `800 ${px}px ${FONT}`;
export const light = (px: number) => `500 ${px}px ${FONT}`;

/** Joins parts into one draw call, whether or not they came with an index. */
export function merge(parts: BufferGeometry[]): BufferGeometry {
  const same = parts.every((g) => !g.index === !parts[0].index);
  return mergeGeometries(same ? parts : parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** A spring with a little overshoot, for anything that should feel physical. */
export class Spring {
  v = 0;
  constructor(
    public x: number,
    public target = x,
    public k = 90,
    public c = 11,
  ) {}
  step(dt: number): number {
    // Two half steps keep stiff springs stable at low frame rates.
    for (let i = 0; i < 2; i++) {
      this.v += ((this.target - this.x) * this.k - this.v * this.c) * dt * 0.5;
      this.x += this.v * dt * 0.5;
    }
    return this.x;
  }
  set(x: number): void {
    this.x = this.target = x;
    this.v = 0;
  }
}
