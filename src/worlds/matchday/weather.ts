// Light beams, ground mist and confetti. All of it moves in the vertex shader.
import {
  AdditiveBlending,
  BackSide,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';
import { rng } from '../kit';
import { FINISH, LAMPS, shader, type Shared } from './common';

function instancedQuad(count: number, seed: number, w = 1, h = 1): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const q = new PlaneGeometry(w, h);
  g.index = q.index;
  g.setAttribute('position', q.getAttribute('position'));
  const r = rng(seed);
  const s = new Float32Array(count * 4);
  for (let i = 0; i < s.length; i++) s[i] = r();
  g.setAttribute('aSeed', new InstancedBufferAttribute(s, 4));
  g.instanceCount = count;
  return g;
}

export function buildWeather(shared: Shared, high: boolean) {
  const group = new Group();

  // ---- Beams: open cones from each rack, thick with night air ----
  const down = new Vector3(0, -1, 0);
  const aims: [number, Vector3, number][] = [];
  LAMPS.forEach((l, i) => {
    aims.push([i, new Vector3(l.x * -0.3, 0, l.z * 0.1), 13]);
    aims.push([i, new Vector3(l.x * 0.2, 0, l.z * -0.25), 11]);
    if (high) aims.push([i, new Vector3(l.x * -0.1, 0, l.z * 0.52), 9]);
  });
  for (const [i, to, wide] of aims) {
    const from = LAMPS[i];
    const dir = to.clone().sub(from);
    const len = dir.length();
    const geo = new CylinderGeometry(5.4, wide, len, 40, 1, true);
    geo.translate(0, -len / 2, 0);
    const m = new Mesh(
      geo,
      shader(
        shared,
        { uId: { value: i } },
        /* glsl */ `varying vec3 vW, vN; varying float vT, vRay;
        void main(){ vT = uv.y; vRay = uv.x; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        /* glsl */ `uniform int uId; varying vec3 vW, vN; varying float vT, vRay;
        void main(){
          vec3 V = normalize(cameraPosition - vW);
          float rim = pow(clamp(abs(dot(normalize(vN), V)), 0., 1.), 1.8);
          float p = uId == 0 ? uLamp.x : uId == 1 ? uLamp.y : uId == 2 ? uLamp.z : uLamp.w;
          float fall = pow(clamp(vT, 0., 1.), 1.5) * .95 + .05;
          float mist = .5 + .9 * vnoise(vec2((vW.x - vW.z) * .09, vW.y * .12 + uTime * .3) + float(uId) * 9.);
          float streak = .78 + .44 * vnoise(vec2(vRay * 70., vT * 2. + uTime * .6));
          // The near pair sit behind most cameras, where a full beam only fogs the picture.
          if (uId > 1) p *= .3;
          float floor_ = smoothstep(0., 9., vW.y);
          float close = smoothstep(4., 30., distance(cameraPosition, vW));
          gl_FragColor = vec4(vec3(.62, .8, .95) * rim * fall * mist * streak * floor_ * close * p * .38 * (1. + uPulse * .7), 1.);
          ${FINISH}
        }`,
        { transparent: true, blending: AdditiveBlending, depthWrite: false, side: BackSide },
      ),
    );
    m.quaternion.copy(new Quaternion().setFromUnitVectors(down, dir.normalize()));
    m.position.copy(from);
    m.renderOrder = 7;
    group.add(m);
  }

  // ---- Mist lying on the grass ----
  const mist = new Mesh(
    instancedQuad(high ? 26 : 10, 21, 2, 2),
    shader(
      shared,
      {},
      /* glsl */ `attribute vec4 aSeed; varying vec2 vUv; varying float vA, vS;
      void main(){
        vec3 p = vec3((aSeed.x - .5) * 92., 1.6 + aSeed.z * 2.6, (aSeed.y - .5) * 124.);
        p.x += sin(uTime * .05 + aSeed.w * 6.) * 7.;
        float d = distance(p, cameraPosition);
        vA = smoothstep(9., 30., d) * lampSum(); vS = aSeed.w; vUv = position.xy;
        vec4 c = viewMatrix * modelMatrix * vec4(p, 1.);
        c.xy += position.xy * vec2(17. + 9. * aSeed.z, 3. + 2. * aSeed.w);
        gl_Position = projectionMatrix * c;
      }`,
      /* glsl */ `varying vec2 vUv; varying float vA, vS;
      void main(){
        float r = length(vUv); if (r > 1.) discard;
        float n = fbm(vUv * vec2(3., 1.4) + vS * 30. + uTime * .05);
        gl_FragColor = vec4(vec3(.4, .52, .58) * pow(1. - r, 1.6) * n * vA * .07, 1.); ${FINISH}
      }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false },
    ),
  );
  mist.frustumCulled = false;
  mist.renderOrder = 3;
  group.add(mist);

  // ---- Confetti: two cannons by the goal, then a long flutter down ----
  const uAge = { value: 99 };
  const confetti = new Mesh(
    instancedQuad(high ? 1700 : 550, 77, 0.16, 0.1),
    shader(
      shared,
      { uAge },
      /* glsl */ `attribute vec4 aSeed; uniform float uAge; varying vec3 vC;
      void main(){
        float side = aSeed.x < .5 ? -1. : 1.;
        float t = max(uAge - aSeed.w * .5, 0.);
        vec3 v = vec3(-side * (2. + 9. * aSeed.y), 13. + 12. * aSeed.z, 3. + 15. * fract(aSeed.x * 7.3));
        float k = 1.15;
        vec3 p = vec3(side * 8.5, .4, -54.) + v * (1. - exp(-k * t)) / k;
        p.y -= 2.3 * max(t - .25, 0.) ;
        p.x += sin(t * 2.3 + aSeed.y * 20.) * .5 * min(t, 1.); p.z += cos(t * 1.9 + aSeed.z * 20.) * .4 * min(t, 1.);
        p.y = max(p.y, .03);
        float still = step(p.y, .031);
        float a = (t * (5. + 6. * aSeed.y) + aSeed.z * 9.) * (1. - still) + still * 1.57, b = aSeed.x * 6.28 + t * 2. * (1. - still);
        vec3 l = vec3(position.x, position.y * cos(a), position.y * sin(a));
        l.xz = mat2(cos(b), -sin(b), sin(b), cos(b)) * l.xz;
        float gone = step(.001, t) * (1. - smoothstep(6., 7.5, uAge));
        float pick = fract(aSeed.y * 13.);
        vec3 c = pick < .45 ? uKitA * 1.2 : pick < .8 ? uKitB : vec3(.95, .8, .4);
        vC = c * (.6 + .9 * abs(cos(a))) * (.22 + lampSum() * .55);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + l * gone, 1.);
      }`,
      /* glsl */ `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); ${FINISH} }`,
      { side: DoubleSide, blending: NormalBlending },
    ),
  );
  confetti.frustumCulled = false;
  confetti.visible = false;
  group.add(confetti);

  return {
    group,
    /** Fires the cannons. */
    fire() {
      uAge.value = 0;
      confetti.visible = true;
    },
    clear() {
      uAge.value = 99;
      confetti.visible = false;
    },
    step(dt: number) {
      if (!confetti.visible) return;
      uAge.value += dt;
      if (uAge.value > 8) confetti.visible = false;
    },
  };
}
