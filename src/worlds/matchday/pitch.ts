// The pitch: mown stripes, painted lines for both codes, and grass blades up close.
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  Vector3,
  Vector4,
} from 'three';
import { rng } from '../kit';
import { FINISH, shader, type Shared } from './common';

const TURF = /* glsl */ `
uniform float uDry;
float ln(float d, float w, float aa){ return 1. - smoothstep(w - aa, w + aa, abs(d)); }
float football(vec2 p, float aa){
  vec2 q = abs(p); float w = .075, dz = 52.5 - q.y;
  float inX = step(q.x, 34. + w), inZ = step(q.y, 52.5 + w), m = 0.;
  m = max(m, ln(q.x - 34., w, aa) * inZ);
  m = max(m, ln(dz, w, aa) * inX);
  m = max(m, ln(p.y, w, aa) * inX);
  float r = length(p);
  m = max(m, ln(r - 9.15, w, aa));
  m = max(m, 1. - smoothstep(.17 - aa, .17 + aa, r));
  m = max(m, ln(q.x - 20.16, w, aa) * step(dz, 16.5 + w) * step(0., dz));
  m = max(m, ln(dz - 16.5, w, aa) * step(q.x, 20.16 + w));
  m = max(m, ln(q.x - 9.16, w, aa) * step(dz, 5.5 + w) * step(0., dz));
  m = max(m, ln(dz - 5.5, w, aa) * step(q.x, 9.16 + w));
  m = max(m, 1. - smoothstep(.15 - aa, .15 + aa, length(vec2(p.x, dz - 11.))));
  m = max(m, ln(length(vec2(p.x, dz - 11.)) - 9.15, w, aa) * step(16.5, dz));
  m = max(m, ln(length(vec2(34. - q.x, dz)) - 1., w, aa) * inX * step(0., dz) * step(q.x, 34.));
  return m;
}
float rugby(vec2 p, float aa){
  vec2 q = abs(p); float w = .075, dz = 52.5 - q.y;
  float inX = step(q.x, 34. + w), inZ = step(q.y, 58.), m = 0.;
  m = max(m, ln(q.x - 34., w, aa) * inZ);
  m = max(m, ln(dz, w, aa) * inX);
  m = max(m, ln(p.y, w, aa) * inX);
  m = max(m, ln(dz - 22., w, aa) * inX);
  float dashX = step(fract(q.x / 5. + .25), .5), dashZ = step(fract(q.y / 5. + .25), .5);
  m = max(m, ln(q.y - 10., w, aa) * inX * dashX);
  m = max(m, ln(dz - 5., w, aa) * inX * dashX);
  m = max(m, ln(q.x - 29., w, aa) * step(0., dz) * dashZ);
  m = max(m, ln(q.x - 19., w, aa) * step(0., dz) * dashZ);
  return m;
}
float lines(vec2 p, float aa){
  float r = length(p), k = step(r, uCodeR);
  return mix(football(p, aa), rugby(p, aa), k);
}
float dryness(vec2 p){
  float d = 1. - smoothstep(9., 27., length((p - vec2(-29., -13.)) * vec2(1., .9)));
  return uDry * d * smoothstep(.22, .62, fbm(p * .33 + 7.));
}
// Grass lies towards or away from you, which is all a mown stripe is.
vec3 turf(vec2 p, vec2 toCam){
  float band = sin(p.y * PI / 5.25), across = sin(p.x * PI / 5.67);
  float lean = smoothstep(-.12, .12, band) * 2. - 1.;
  float cross_ = smoothstep(-.12, .12, across) * 2. - 1.;
  float in_ = step(abs(p.x), 35.4) * step(abs(p.y), 53.9);
  float s = .5 + in_ * (lean * (.16 + .2 * abs(toCam.y)) + cross_ * (.05 + .12 * abs(toCam.x)));
  vec3 c = mix(vec3(.007, .031, .012), vec3(.034, .098, .024), s);
  float n = fbm(p * .55), wear = 1. - smoothstep(1.5, 7., length(vec2(p.x * .7, 52.5 - abs(p.y))));
  c *= .72 + .56 * n;
  c = mix(c, vec3(.062, .058, .022), wear * .45 * n);
  c = mix(c, vec3(.13, .098, .032), dryness(p) * .78);
  return c;
}
vec3 floodOn(vec3 w){
  float l = 0.;
  for (int i = 0; i < 4; i++) {
    vec3 d = uLampPos[i] - w;
    l += uLamp[i] * 9000. / (4500. + dot(d, d));
  }
  return vec3(.93, 1., 1.02) * l * .92 + vec3(.03, .045, .065);
}
`;

export interface Pitch {
  group: Group;
  /** Objects that throw the four floodlight shadows: x, z, radius, height; lift is metres off the grass. */
  casters: Vector4[];
  lifts: number[];
  dry: { value: number };
  wet: { value: number };
  focus(at: Vector3, radius: number): void;
}

const CASTERS = 9;

export function buildPitch(shared: Shared, high: boolean): Pitch {
  const group = new Group();
  const casters = Array.from({ length: CASTERS }, () => new Vector4(0, 0, 0, 0));
  const lifts = new Array<number>(CASTERS).fill(0);
  const dry = { value: 1 };
  const wet = { value: 0 };
  const uniforms = {
    uCast: { value: casters },
    uLift: { value: lifts },
    uDry: dry,
    uWet: wet,
  };

  const geo = new PlaneGeometry(300, 340);
  geo.rotateX(-Math.PI / 2);
  const mat = shader(
    shared,
    uniforms,
    /* glsl */ `
    varying vec3 vW;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
    /* glsl */ `
    ${TURF}
    uniform vec4 uCast[${CASTERS}]; uniform float uLift[${CASTERS}]; uniform float uWet;
    varying vec3 vW;
    float shadow(vec2 p, int i, out float ao){
      vec3 L = uLampPos[i]; float s = 0.; ao = 0.;
      for (int k = 0; k < ${CASTERS}; k++) {
        vec4 c = uCast[k]; if (c.z <= 0.) continue;
        vec2 dir = c.xy - L.xz; float len = length(dir); dir /= len;
        float run = len / L.y, lift = uLift[k];
        vec2 a = c.xy + dir * lift * run; float l = c.w * run;
        vec2 pa = p - a; float t = clamp(dot(pa, dir), 0., l);
        float soft = .06 + (lift + t / run) * .07;
        s = max(s, 1. - smoothstep(c.z - soft * .6, c.z + soft, length(pa - dir * t)));
        ao = max(ao, (1. - smoothstep(0., c.z * 1.9, length(p - c.xy))) / (1. + lift * 5.));
      }
      return s;
    }
    void main(){
      vec2 p = vW.xz; vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
      float aa = max(fwidth(p.x) + fwidth(p.y), .006) * .7;
      vec3 g = turf(p, normalize(V.xz + 1e-4));
      float near = exp(-dist * .05);
      float blades = vnoise(p * vec2(38., 15.)) * .6 + vnoise(p * vec2(90., 44.)) * .5;
      g *= mix(1., .45 + blades, near * .9);
      float line = lines(p, aa);
      float off = 1. - step(abs(p.x), 38.6) * step(abs(p.y), 57.6);
      g = mix(g, vec3(.009, .011, .013), off);
      g = mix(g, vec3(.5, .54, .52) * (.72 + .4 * vnoise(p * 9.)), line * (1. - off) * .92);

      float light = 0., ao = 0., a;
      for (int i = 0; i < 4; i++) {
        vec3 d = uLampPos[i] - vW;
        light += uLamp[i] * 9000. / (4500. + dot(d, d)) * (1. - .72 * shadow(p, i, a));
        ao = max(ao, a);
      }
      vec3 flood = (vec3(.93, 1., 1.02) * light * .92 + vec3(.03, .045, .065)) * (1. - .55 * ao);
      vec3 col = g * flood;

      // Where the sprinklers have been, the grass is darker and catches the lights.
      float damp = clamp(uWet * (1. - smoothstep(12., 30., length(p - vec2(-28., -13.)))), 0., 1.) * (1. - off);
      col *= 1. - damp * .4;
      vec3 N = normalize(vec3((vnoise(p * 7.) - .5) * .2, 1., (vnoise(p * 7. + 40.) - .5) * .2));
      for (int i = 0; i < 4; i++) {
        float nh = max(dot(N, normalize(normalize(uLampPos[i] - vW) + V)), 0.);
        col += vec3(.86, .95, 1.) * uLamp[i] * pow(nh, 60.) * mix(.02, .3, damp);
      }

      // The sweep that repaints the pitch when the codes switch.
      float edge = abs(length(p) - uCodeR);
      col += mix(uKitB, uKitA, .35) * exp(-edge * 1.6) * 2.4 * step(.5, uCodeR) * step(uCodeR, 94.);
      col += uKitB * uPulse * .02;
      gl_FragColor = vec4(air(col, dist), 1.);
      ${FINISH}
    }`,
  );
  const ground = new Mesh(geo, mat);
  ground.renderOrder = -1;
  group.add(ground);

  const grass = buildGrass(shared, { uDry: dry }, high ? 34000 : 8000);
  group.add(grass.mesh);

  return {
    group,
    casters,
    lifts,
    dry,
    wet,
    focus: grass.focus,
  };
}

function buildGrass(shared: Shared, uniforms: { uDry: { value: number } }, count: number) {
  const blade = new BufferGeometry();
  blade.setAttribute(
    'position',
    new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.62, 0.55, 0, 0.62, 0.55, 0, 0, 1, 0], 3),
  );
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const geo = new InstancedBufferGeometry();
  geo.index = blade.index;
  geo.setAttribute('position', blade.getAttribute('position'));
  const r = rng(11);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
  geo.instanceCount = count;
  const centre = { value: new Vector3() };
  const radius = { value: 8 };
  const mat = shader(
    shared,
    { ...uniforms, uCentre: centre, uRadius: radius },
    /* glsl */ `
    ${TURF}
    attribute vec4 aSeed; uniform vec3 uCentre; uniform float uRadius;
    varying vec3 vC; varying float vD;
    void main(){
      float S = uRadius * 2.;
      vec2 b = uCentre.xz + mod(aSeed.xy * S - uCentre.xz, S) - uRadius;
      float edge = 1. - smoothstep(uRadius * .55, uRadius, length(b - uCentre.xz));
      vec3 toCam = cameraPosition - vec3(b.x, 0., b.y); float d = length(toCam);
      float h = (.026 + .034 * aSeed.z) * edge * step(abs(b.x), 38.2) * step(abs(b.y), 57.2);
      float a = aSeed.w * 6.283;
      vec2 side = normalize(vec2(-toCam.z, toCam.x) + vec2(cos(a), sin(a)) * d * .5);
      float w = (.0036 + .0011 * d) * (.7 + .6 * aSeed.z);
      float gust = sin(uTime * 1.6 + b.x * .7 + b.y * .4) * .25 + sin(uTime * 4.1 + aSeed.x * 20.) * .08;
      float lean = smoothstep(-.12, .12, sin(b.y * PI / 5.25)) * 2. - 1.;
      vec3 p = vec3(b.x, 0., b.y);
      p.xz += side * position.x * w;
      p.y += position.y * h;
      p.xz += (vec2(cos(a), sin(a)) * .45 + vec2(gust, lean * .55)) * h * position.y * position.y;
      vec3 c = turf(b, normalize(toCam.xz));
      c = mix(c, vec3(.42, .46, .44), lines(b, .03) * .85);
      vec3 V = normalize(toCam);
      float rim = 0.;
      for (int i = 0; i < 4; i++) rim += uLamp[i] * pow(max(dot(normalize(p - uLampPos[i]), V), 0.), 5.);
      vC = c * floodOn(p) * (.42 + .85 * position.y) + vec3(.3, .42, .26) * rim * position.y * position.y * .34 * (.3 + aSeed.y);
      vD = d;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    /* glsl */ `varying vec3 vC; varying float vD;
    void main(){ gl_FragColor = vec4(air(vC, vD), 1.); ${FINISH} }`,
    { side: 2 },
  );
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    focus(at: Vector3, size: number) {
      centre.value.copy(at);
      radius.value = size;
      mesh.visible = size > 0.5;
    },
  };
}
