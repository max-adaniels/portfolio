// Odyssey: an away day. Three thousand cards in the right-hand stand turn over into a world map,
// with routes strung between the cities, and big flags working away at the front.
import {
  AdditiveBlending,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { clamp, rng } from '../kit';
import { FINISH, heavy, shader, type Shared, merge } from './common';
import { LOWER, UPPER } from './ground';

// Land mask, 128 by 64, one bit a cell. Drawn from Natural Earth (public domain).
const MW = 128;
const MH = 64;
const LAND =
  'AABATz//+ABQAAAAgAAAAAAAfL4f//AAAABwB/AEAAAAADy+Af/4AAAAgB/wBoAAAAHAqQD/8AAAAQB//IIAAAAB/s+A//AAAAMN///HgAAYAD5v4H/////AH/////AAP8+/4vB////cf5/////wgP//////////gDwAAAAAAAf//////////wCoAAAAAAAB////////////////////63////Q4eAgD/////////+B////gwDgAB9/////////Afv//wOAAAAfP///////mABgf/+D8AAACz//////8DAAQD//w/AAAY5//////+BwAAAf//v4AACA///////AYAAAD//7/AAD3///////+EAAAA////wAAN////////gAAAAH///mAAD////////4AAAAB///4gAAf///////6AAAAAf///AAAH317////8AAAAAH//+AAAP28O////+IAAAAB///AAADwf/n////AAAAAAP//gAAA8Jf5///8hAAAAAD//4AAAC8D/////kwAAAAAf/8AAAB/AP////44AAAAAD/+AAAA/5j////+IAAAAAAf8gAAAP//+////gAAAAAAF4MAAAH///v///4AAAAAAA+AAAAD//99f//8AAAAAAADggAAA////4//+AAAAAAAA5ggAAP//7+Hx8AAAAAAAAH4AAAD///fA4fCAAAAAAAAHAAAA///3AMD4gAAAAAAAAQgAAP///ADAeAAAAAAAAAEfAAB///8AQJAAAAAAAAAAP4AAf///ACBAYAAAAAAAAD/gABj//gAAYQAAAAAAAAA/8AAAf/wAAGcAAAAAAAAAf/gAAH/4AABvyAAAAAAAAH//AAB/8AAAJocAAAAAAAB//4AAP/AAABAD0AAAAAAAf//AAD/wAAAMAcAAAAAAAD//gAA/8AAAAAAgAAAAAAA//wAAP/EAAAAMgAAAAAAAH/8AAD/zAAAAPMAAAAAAAA//AAA/5gAAAH/AAAAAAAAH/gAAP8YAAAH/4AAAAAAAB/4AAB/mAAAD/+AAAAAAAA/4AAAfwAAAA//wAAAAAAAP+AAAH8AAAAP/8AAAAAAAD/AAAA+AAAAD//AAAAAAAA/gAAAPAAAAAefwAAAAAAAPwAAACAAAAAED8AAAAAAAD8AAAAAAAAAAAeAAAAAAAB+AAAAAAAAAAAAACAAAAAAeAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAwAAAAABwAAAAAAAAAAAAAYAAAAAAcAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAAAAAAAAABiAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAA==';
const miller = (lat: number) =>
  1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180));

const Z0 = -18;
const WIDE = 66;
const COLS = 84;
const ROWS = LOWER.rows + UPPER.rows;
export const TIFO = new Vector3(52, 14, Z0);

/** Where column u, row v (0 bottom, 1 top) of the picture sits in the stand. */
function seat(u: number, v: number, out: Vector3): Vector3 {
  const row = v * ROWS;
  const z = Z0 + (u - 0.5) * WIDE;
  if (row < LOWER.rows)
    return out.set(41 + LOWER.d0 + row * LOWER.depth, LOWER.y0 + row * LOWER.rise, z);
  const i = row - LOWER.rows;
  return out.set(41 + UPPER.d0 + i * UPPER.depth, UPPER.y0 + i * UPPER.rise, z);
}
function place(lon: number, lat: number, out: Vector3): Vector3 {
  const l = lon < -168 ? lon + 360 : lon;
  return seat((l + 168) / 360, 1 - (miller(78) - miller(lat)) / (miller(78) - miller(-56)), out);
}

export function buildTifo(shared: Shared, high: boolean) {
  const group = new Group();
  const bytes = atob(LAND);
  const isLand = (x: number, y: number) => {
    const i = clamp(y, 0, MH - 1) * MW + clamp(x, 0, MW - 1);
    return (bytes.charCodeAt(i >> 3) & (128 >> (i & 7))) !== 0;
  };
  // The first face is lettering, sampled down to one card a pixel.
  const c = document.createElement('canvas');
  c.width = COLS * 4;
  c.height = ROWS * 4;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [t, y] of [
    ['AWAY', 0.27],
    ['DAYS', 0.75],
  ] as const) {
    g.font = heavy(112);
    const m = g.measureText(t).width;
    g.save();
    g.translate(c.width / 2, c.height * y);
    g.scale((c.width * 0.78) / m, 0.92);
    g.fillText(t, 0, 4);
    g.restore();
  }
  const shot = g.getImageData(0, 0, c.width, c.height).data;

  const n = COLS * ROWS;
  const spot = new Float32Array(n * 3);
  const face = new Float32Array(n * 4);
  const r = rng(99);
  const p = new Vector3();
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const k = j * COLS + i;
      const u = (i + 0.5) / COLS;
      const v = (j + 0.5) / ROWS;
      seat(u, j / ROWS, p);
      spot.set([p.x - 0.32, p.y + 1.02, p.z], k * 3);
      const px = Math.floor(u * c.width);
      const py = Math.floor((1 - v) * c.height);
      const letter = shot[(py * c.width + px) * 4] > 110 ? 1 : 0;
      const land = isLand(Math.floor(u * MW), Math.floor((1 - v) * MH)) ? 1 : 0;
      const ring =
        j < LOWER.rows
          ? -p.z / (4 * 73.5 + 2 * Math.PI * (14 + LOWER.d0 + j * LOWER.depth))
          : Math.atan2(-p.z / 1.4, p.x) / (Math.PI * 2);
      face.set([letter, land, ring, r()], k * 4);
    }
  const geo = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('aSpot', new InstancedBufferAttribute(spot, 3));
  geo.setAttribute('aFace', new InstancedBufferAttribute(face, 4));
  geo.instanceCount = n;
  const uTurn = { value: 0 };
  const uFrom = { value: 0 };
  const uTo = { value: 0 };
  const uAt = { value: 0.55 };
  const uShow = { value: 0 };
  const cards = new Mesh(
    geo,
    shader(
      shared,
      { uTurn, uFrom, uTo, uAt, uShow },
      /* glsl */ `attribute vec3 aSpot; attribute vec4 aFace; uniform float uTurn, uFrom, uTo, uAt, uShow;
      varying vec3 vC; varying float vD;
      void main(){
        float u = (aSpot.z - ${(Z0 - WIDE / 2).toFixed(1)}) / ${WIDE}.;
        float reach = abs(u - uAt) + abs(aSpot.y - 12.) * .006;
        float t = clamp((uTurn * 1.75 - reach - aFace.w * .16) * 4.2, 0., 1.);
        // Overshoots flat, then settles, the way a held card does.
        float e = 1. - pow(1. - t, 3.) * cos(t * 7.);
        float ang = PI * mix(uFrom, uTo, e);
        float wd = aFace.z - uWave.x; wd -= floor(wd + .5);
        float wave = exp(-wd * wd * 900.) * uWave.y;
        float flutter = sin(uTime * (1.8 + aFace.w * 2.) + aFace.w * 40.) * .07 * (1. + uHype);
        float a = ang + flutter + wave * .9;
        vec3 l = vec3(0., position.y * .78 * cos(a), position.x * .76);
        l.x = position.y * .78 * sin(a);
        vec3 p = aSpot; p.y += wave * .75 + sin(t * PI) * .25 + (uShow - 1.) * 1.1;
        // Cards lean back a little to face the pitch.
        p += vec3(l.x + l.y * .34, l.y, l.z) * smoothstep(0., .4, uShow - aFace.w * .3);
        bool back = cos(a) < 0.;
        vec3 one = mix(uKitA, uKitB, aFace.x) * (aFace.x > .5 ? .95 : .85);
        float grat = step(.93, fract(u * 12.)) * .5;
        vec3 sea = vec3(.012, .045, .16) * (1. + grat), land = vec3(.92, .86, .74) * (.8 + .3 * aFace.w);
        vec3 two = mix(sea, land, aFace.y);
        vC = back ? two : one;
        float lit = 0.;
        for (int i = 0; i < 4; i++) { vec3 d = uLampPos[i] - p; lit += uLamp[i] * step(d.x, 0.) * 5200. / (3600. + dot(d, d)); }
        vC *= (lit * .62 + .03) * (.72 + .28 * abs(cos(a))) * (.94 + .12 * aFace.w);
        vD = distance(cameraPosition, p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
      /* glsl */ `varying vec3 vC; varying float vD; void main(){ gl_FragColor = vec4(air(vC, vD), 1.); ${FINISH} }`,
      { side: DoubleSide },
    ),
  );
  cards.frustumCulled = false;
  group.add(cards);

  // ---- Routes ----
  const cities: [number, number][] = [
    [25.6, -33.9],
    [23.7, 38],
    [-0.1, 51.5],
    [-74, 40.7],
    [-58.4, -34.6],
    [139.7, 35.7],
    [151.2, -33.8],
  ];
  const routes: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [1, 5],
    [5, 6],
    [6, 0],
  ];
  const tubes: BufferGeometry[] = [];
  const a = new Vector3();
  const b = new Vector3();
  routes.forEach(([from, to], i) => {
    place(...cities[from], a);
    place(...cities[to], b);
    a.y += 1.4;
    b.y += 1.4;
    const span = a.distanceTo(b);
    const pts = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8;
      const q = a.clone().lerp(b, t);
      const h = Math.sin(Math.PI * t);
      return q.add(new Vector3(-h * (2.4 + span * 0.13), h * span * 0.16, 0));
    });
    const t = new TubeGeometry(new CatmullRomCurve3(pts), high ? 70 : 36, 0.11, 6);
    t.setAttribute(
      'aRoute',
      new Float32BufferAttribute(new Float32Array(t.getAttribute('position').count).fill(i), 1),
    );
    tubes.push(t);
  });
  const uDraw = { value: 0 };
  const lines = new Mesh(
    merge(tubes),
    shader(
      shared,
      { uDraw },
      /* glsl */ `attribute float aRoute; varying vec2 vUv; varying float vR; void main(){ vUv = uv; vR = aRoute; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uDraw; varying vec2 vUv; varying float vR;
      void main(){
        float d = uDraw * ${routes.length}.5 - vR; if (vUv.x > d) discard;
        float head = fract(uTime * .22 + vR * .37), s = vUv.x - head;
        float pulse = exp(-abs(s) * 26.) * 3. + smoothstep(.02, .0, d - vUv.x) * 3.;
        gl_FragColor = vec4(vec3(1., .72, .28) * (.95 + pulse), 1.); ${FINISH}
      }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false },
    ),
  );
  lines.renderOrder = 4;
  group.add(lines);
  const pins = new Mesh(
    merge(
      cities.map((q) => {
        place(...q, a);
        return new SphereGeometry(0.42, 14, 10).translate(a.x - 0.5, a.y + 1.4, a.z);
      }),
    ),
    shader(
      shared,
      { uDraw },
      /* glsl */ `uniform float uDraw; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uDraw; void main(){ if (uDraw < .02) discard; gl_FragColor = vec4(vec3(2.6, 1.5, .5), 1.); ${FINISH} }`,
    ),
  );
  group.add(pins);

  // ---- Flags on the touchline side of the stand ----
  const pole = new CylinderGeometry(0.05, 0.06, 8.6, 8).translate(0, -1.8, 0);
  const poleUv = pole.getAttribute('uv');
  // A negative u marks the pole, so one draw call covers both.
  for (let i = 0; i < poleUv.count; i++) poleUv.setX(i, -1);
  const flagGeo = merge([
    new PlaneGeometry(7.4, 4.6, high ? 36 : 18, high ? 18 : 9).translate(3.7, 0, 0),
    pole,
  ]);
  const flagMat = shader(
    shared,
    {},
    /* glsl */ `varying vec2 vUv; varying vec3 vN, vW; varying float vI;
    void main(){
      vUv = uv; vec3 p = position; float ph = instanceMatrix[3].z; vI = ph;
      float k = max(uv.x, 0.), t = uTime * 2.3 + ph;
      float amp = .75 * k;
      p.z += sin(p.x * 1.15 - t * 2.1) * amp + sin(p.x * .6 + p.y * .9 - t * 1.3) * amp * .6;
      p.y += sin(p.x * .8 - t) * .25 * k - k * k * .7;
      float dx = cos(p.x * 1.15 - t * 2.1) * 1.15 * amp + cos(p.x * .6 + p.y * .9 - t * 1.3) * .36 * amp;
      vec3 n = normalize(vec3(-dx, -.2 * k, 1.));
      float sw = sin(uTime * 1.1 + ph) * .42;
      mat2 r = mat2(cos(sw), sin(sw), -sin(sw), cos(sw));
      p.y += 6.; p.xy = r * p.xy; n.xy = r * n.xy; p.y -= 6.;
      vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vW = w.xyz;
      vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
    /* glsl */ `varying vec2 vUv; varying vec3 vN, vW; varying float vI;
    void main(){
      float chev = step(.5, fract((vUv.x * 1.6 - abs(vUv.y - .5) * 1.4) * 1.5 + step(0., sin(vI)) * .5));
      vec3 c = mix(uKitA, uKitB, chev) * .9; vec3 N = normalize(vN); float l = 0.;
      for (int i = 0; i < 4; i++) { vec3 d = uLampPos[i] - vW; float nd = dot(N, normalize(d)); l += uLamp[i] * (max(nd, 0.) + max(-nd, 0.) * .5) * 9000. / (4500. + dot(d, d)); }
      c *= l + .03; c *= .92 + .08 * step(.5, fract(vUv.x * 90.));
      if (vUv.x < 0.) c = vec3(.4) * l;
      gl_FragColor = vec4(air(c, distance(cameraPosition, vW)), 1.); ${FINISH}
    }`,
    { side: DoubleSide },
  );
  const flags = new InstancedMesh(flagGeo, flagMat, 2);
  const turn = new Matrix4().makeRotationY(-Math.PI / 2);
  [-47, 11].forEach((z, i) => flags.setMatrixAt(i, turn.setPosition(40.4, 8.6, z)));
  flags.frustumCulled = false;
  group.add(flags);

  let turned = 0;
  let draw = 0;
  let t = 1;
  return {
    group,
    get flipped() {
      return turned === 1;
    },
    /** Turns the picture over, starting from `at` (0 left edge, 1 right edge). */
    flip(to: boolean, at = 0.55) {
      const next = to ? 1 : 0;
      if (next === turned) return;
      uFrom.value = turned;
      uTo.value = next;
      uAt.value = at;
      turned = next;
      t = 0;
    },
    step(dt: number, near: number) {
      t = Math.min(1, t + dt / 1.7);
      uTurn.value = t;
      uShow.value = clamp(near * 1.6);
      draw = clamp(draw + (turned && t > 0.75 ? dt / 2.6 : -dt * 2.5));
      uDraw.value = draw;
      group.visible = near > 0.001;
      lines.visible = pins.visible = draw > 0.005;
    },
  };
}
