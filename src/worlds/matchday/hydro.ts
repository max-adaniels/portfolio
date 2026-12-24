// SmartHydro: the groundskeeper's secret. A glass growing tower on the touchline feeds the pitch
// sprinklers, and a phone beside it keeps control over Bluetooth when the ground loses signal.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture, damp, rng } from '../kit';
import { FINISH, heavy, light, shader, Spring, type Shared, merge } from './common';

export const TOWER = new Vector3(-35.9, 0, -13);
const PHONE = new Vector3(-32.4, 0, -10.6);
const HEADS: [number, number][] = [
  [-29.5, -9],
  [-27, -21],
  [-19, -13],
  [-17, -25],
  [-22, -2],
];

const lathe = (pts: [number, number][], seg = 48) =>
  new LatheGeometry(
    pts.map(([x, y]) => new Vector2(x, y)),
    seg,
  );

/** One lettuce leaf: cupped, with a wavy edge. */
function leafGeometry(): BufferGeometry {
  const g = new PlaneGeometry(1, 1, 4, 5).translate(0, 0.5, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2;
    const y = p.getY(i);
    const w = Math.sin(Math.min(1, y * 1.02) * Math.PI * 0.86 + 0.14) * 0.36 + 0.03;
    const ruffle = Math.abs(x) > 0.9 ? Math.sin(y * 21) * 0.05 : 0;
    p.setXYZ(i, x * w, y * (1 - 0.35 * y), 0.55 * y * y + x * x * 0.12 + ruffle);
  }
  g.computeVertexNormals();
  return g;
}

export function buildHydro(shared: Shared, high: boolean) {
  const group = new Group();
  const tower = new Group();
  tower.position.copy(TOWER);
  group.add(tower);
  const spun = new Group();
  tower.add(spun);

  const white = new MeshStandardMaterial({ color: '#dfe5e6', roughness: 0.24 });
  const dark = new MeshStandardMaterial({ color: '#14191c', roughness: 0.45, metalness: 0.35 });
  const metal = new MeshStandardMaterial({ color: '#aab4b8', roughness: 0.25, metalness: 0.9 });

  // ---- Reservoir ----
  tower.add(
    new Mesh(
      merge([
        lathe([
          [0, 0.05],
          [1.42, 0.05],
          [1.5, 0.12],
          [1.5, 0.22],
          [1.36, 0.3],
          [1.36, 1.02],
          [1.42, 1.1],
          [1.42, 1.2],
          [1.32, 1.28],
          [0, 1.28],
        ]),
      ]),
      white,
    ),
  );
  const bands: BufferGeometry[] = [];
  for (const y of [0.4, 0.92])
    bands.push(new TorusGeometry(1.37, 0.035, 8, 56).rotateX(Math.PI / 2).translate(0, y, 0));
  // Rings and posts that hold the glass.
  for (const y of [1.32, 4.3, 7.24])
    bands.push(new TorusGeometry(1.24, 0.05, 10, 64).rotateX(Math.PI / 2).translate(0, y, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    bands.push(
      new CylinderGeometry(0.035, 0.035, 6, 8).translate(
        Math.cos(a) * 1.24,
        4.3,
        Math.sin(a) * 1.24,
      ),
    );
  }
  tower.add(new Mesh(merge(bands), metal));

  // Sight glass: how full the tank is.
  const sight = new MeshBasicMaterial({ color: new Color(0.2, 1.4, 1.5) });
  tower.add(
    new Mesh(new RoundedBoxGeometry(0.12, 0.5, 0.06, 3, 0.03).translate(0.55, 0.66, 1.26), sight),
  );

  // ---- Growing column with its spiral of pots ----
  const column: BufferGeometry[] = [
    lathe([
      [0, 1.28],
      [0.5, 1.28],
      [0.42, 1.42],
      [0.42, 6.95],
      [0.5, 7.1],
      [0, 7.1],
    ]),
  ];
  for (let i = 1; i < 6; i++)
    column.push(
      new TorusGeometry(0.42, 0.022, 6, 40).rotateX(Math.PI / 2).translate(0, 1.4 + i * 0.93, 0),
    );
  spun.add(new Mesh(merge(column), new MeshStandardMaterial({ color: '#39474a', roughness: 0.4 })));
  const POTS = 30;
  const pot = lathe(
    [
      [0, 0],
      [0.1, 0],
      [0.155, 0.28],
      [0.185, 0.29],
      [0.185, 0.33],
      [0.14, 0.33],
      [0.1, 0.22],
    ],
    18,
  );
  const pots = new InstancedMesh(pot, dark, POTS);
  const leafMat = new MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.55,
    side: DoubleSide,
    emissive: '#1d5a18',
    emissiveIntensity: 0.55,
  });
  const PER = high ? 13 : 8;
  const leaves = new InstancedMesh(leafGeometry(), leafMat, POTS * PER);
  const r = rng(4);
  const o = new Object3D();
  const holder = new Object3D();
  holder.add(o);
  const tint = new Color();
  for (let i = 0; i < POTS; i++) {
    const a = i * 2.39996;
    const y = 1.72 + (i / POTS) * 5.05;
    holder.position.set(Math.cos(a) * 0.4, y, Math.sin(a) * 0.4);
    holder.rotation.set(0, -a, -0.72);
    holder.updateMatrixWorld();
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
    o.updateMatrixWorld();
    pots.setMatrixAt(i, o.matrixWorld);
    const size = 0.85 + r() * 0.35;
    const red = r() < 0.2;
    for (let k = 0; k < PER; k++) {
      const inner = k / PER;
      o.position.set(0, 0.28, 0);
      o.rotation.set(0.85 - inner * 1.05, k * 2.4 + r() * 0.3, 0, 'YXZ');
      o.scale.setScalar((0.7 - inner * 0.3) * size);
      o.updateMatrixWorld();
      leaves.setMatrixAt(i * PER + k, o.matrixWorld);
      tint.setHSL(red ? 0.95 : 0.27 + r() * 0.05, red ? 0.4 : 0.72, red ? 0.2 : 0.2 + inner * 0.24);
      leaves.setColorAt(i * PER + k, tint);
    }
  }
  spun.add(pots, leaves);

  // Water running down the column.
  const film = new Mesh(
    new CylinderGeometry(0.47, 0.47, 5.6, 32, 1, true).translate(0, 4.2, 0),
    shader(
      shared,
      { uFlow: { value: 0.4 } },
      /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      /* glsl */ `varying vec2 vUv; uniform float uFlow;
      void main(){
        float c = floor(vUv.x * 26.), sp = .35 + h11(c) * .5;
        float t = fract(vUv.y * 1.6 + uTime * sp + h11(c + 7.));
        float s = smoothstep(.62, 1., t) * smoothstep(1., .97, t) * smoothstep(.5, .1, abs(fract(vUv.x * 26.) - .5)) * step(1. - uFlow, h11(c * 3.3));
        gl_FragColor = vec4(vec3(.45, .95, 1.) * s * 1.6, 1.); ${FINISH}
      }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false },
    ),
  );
  spun.add(film);

  // ---- Grow lights: three slim bars, and the glow they leave on the glass ----
  const barMat = new MeshBasicMaterial({ color: new Color(1.05, 0.9, 1) });
  const bars: BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.4;
    bars.push(
      new CylinderGeometry(0.035, 0.035, 5.6, 8).translate(
        Math.cos(a) * 1.08,
        4.25,
        Math.sin(a) * 1.08,
      ),
    );
  }
  tower.add(new Mesh(merge(bars), barMat));

  const glass = new Mesh(
    new CylinderGeometry(1.2, 1.2, 5.9, high ? 64 : 36, 1, true).translate(0, 4.28, 0),
    shader(
      shared,
      { uGlow: { value: 1 } },
      /* glsl */ `varying vec3 vN, vV, vW; varying vec2 vUv;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      /* glsl */ `varying vec3 vN, vV, vW; varying vec2 vUv; uniform float uGlow;
      void main(){
        vec3 N = normalize(vN), V = normalize(vV); float nv = abs(dot(N, V));
        float f = pow(1. - nv, 2.6);
        vec3 R = reflect(-V, N * sign(dot(N, V))); float s = 0.;
        for (int i = 0; i < 4; i++) s += uLamp[i] * pow(max(dot(R, normalize(uLampPos[i] - vW)), 0.), 160.);
        // Beads of rain on the outside, and mist inside.
        vec2 g = vec2(vUv.x * 60., vUv.y * 46.); vec2 id = floor(g); float hh = h21(id);
        float bead = smoothstep(.34, .1, length(fract(g) - .5 - (vec2(hh, h21(id + 5.)) - .5) * .5)) * step(.72, hh);
        float fog = fbm(vec2(vUv.x * 14., vUv.y * 5. - uTime * .1)) * .5;
        vec3 c = vec3(.75, .95, .9) * f * .34 + vec3(.55, .9, .62) * (fog * .035 + .002) * uGlow + s * vec3(.8) + bead * vec3(.5, .6, .6) * (.2 + f);
        gl_FragColor = vec4(c, 1.); ${FINISH}
      }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide },
    ),
  );
  glass.renderOrder = 4;
  tower.add(glass);

  // ---- Lid: fan, vents, mast ----
  tower.add(
    new Mesh(
      lathe([
        [0.62, 7.26],
        [1.34, 7.26],
        [1.42, 7.34],
        [1.42, 7.5],
        [1.2, 7.72],
        [0.74, 7.84],
        [0.7, 7.8],
        [0.7, 7.5],
      ]),
      white,
    ),
  );
  const fan = new Group();
  const blades: BufferGeometry[] = [new CylinderGeometry(0.13, 0.13, 0.12, 20)];
  for (let i = 0; i < 7; i++)
    blades.push(
      new BoxGeometry(0.52, 0.02, 0.2)
        .rotateX(0.5)
        .translate(0.36, 0, 0)
        .rotateY((i / 7) * Math.PI * 2),
    );
  fan.add(new Mesh(merge(blades), dark));
  fan.position.y = 7.66;
  tower.add(fan);
  const guard: BufferGeometry[] = [];
  for (let i = 1; i <= 4; i++)
    guard.push(
      new TorusGeometry(i * 0.17, 0.012, 6, 40).rotateX(Math.PI / 2).translate(0, 7.84, 0),
    );
  for (let i = 0; i < 3; i++)
    guard.push(
      new CylinderGeometry(0.012, 0.012, 1.4, 6)
        .rotateX(Math.PI / 2)
        .rotateY((i / 3) * Math.PI)
        .translate(0, 7.85, 0),
    );
  guard.push(new CylinderGeometry(0.02, 0.03, 1.5, 8).translate(1.05, 8.3, 0));
  tower.add(new Mesh(merge(guard), metal));
  const beaconMat = new MeshBasicMaterial({ color: new Color(0.2, 3, 0.9) });
  tower.add(new Mesh(new SphereGeometry(0.075, 14, 10).translate(1.05, 9.08, 0), beaconMat));

  // ---- Controller box and pipework ----
  const box = new Mesh(new RoundedBoxGeometry(0.62, 0.84, 0.26, 4, 0.05), dark);
  box.position.set(0.98, 0.78, 1.13);
  box.rotation.y = 0.72;
  const lcd = canvasTexture(256, 340, (g, w, h) => {
    g.fillStyle = '#061512';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#6ff0b2';
    ['WATER', 'FOOD', 'LIGHT', 'HEAT'].forEach((t, i) => {
      g.font = heavy(46);
      g.fillText(t, 18, 62 + i * 76);
      g.beginPath();
      g.arc(214, 46 + i * 76, 17, 0, 7);
      g.fill();
    });
  });
  const lcdMesh = new Mesh(new PlaneGeometry(0.44, 0.58), new MeshBasicMaterial({ map: lcd }));
  lcdMesh.position.z = 0.135;
  box.add(lcdMesh);
  tower.add(box);
  const pipe = (pts: [number, number, number][], rad: number) =>
    new TubeGeometry(
      new CatmullRomCurve3(
        pts.map((p) => new Vector3(...p)),
        false,
        'catmullrom',
        0.2,
      ),
      40,
      rad,
      10,
    );
  tower.add(
    new Mesh(
      merge([
        pipe(
          [
            [1.2, 0.35, 0.4],
            [1.9, 0.35, 0.6],
            [2.1, 0.12, 0.7],
            [3.2, 0.06, 1.6],
            [6.4, 0.03, 4],
          ],
          0.075,
        ),
        pipe(
          [
            [1.1, 0.35, -0.6],
            [1.8, 0.3, -1.2],
            [2.2, 0.08, -2],
            [5, 0.04, -4.5],
            [8.9, 0.03, -8],
          ],
          0.075,
        ),
        pipe(
          [
            [0.86, 0.45, 1.24],
            [0.5, 0.3, 1.6],
            [-0.2, 0.2, 1.62],
            [-0.7, 0.4, 1.2],
          ],
          0.03,
        ),
      ]),
      dark,
    ),
  );
  const valves: BufferGeometry[] = [];
  for (const [x, z] of [
    [1.75, 0.55],
    [1.7, -1.1],
  ]) {
    valves.push(
      new CylinderGeometry(0.13, 0.13, 0.2, 16).rotateZ(Math.PI / 2).translate(x, 0.35, z),
    );
    valves.push(new TorusGeometry(0.13, 0.025, 8, 24).rotateX(Math.PI / 2).translate(x, 0.6, z));
    valves.push(new CylinderGeometry(0.02, 0.02, 0.26, 6).translate(x, 0.48, z));
  }
  tower.add(
    new Mesh(merge(valves), new MeshStandardMaterial({ color: '#c3222d', roughness: 0.4 })),
  );

  // ---- The phone ----
  const phone = new Group();
  phone.position.copy(PHONE);
  phone.rotation.y = 0.12;
  const PH = 2.7;
  const body = new Mesh(new RoundedBoxGeometry(1.36, PH, 0.13, 6, 0.06), dark);
  body.position.y = PH / 2 + 0.28;
  body.rotation.x = -0.1;
  let pump = false;
  let signal = true;
  const ui = canvasTexture(512, 1040, () => {});
  const drawPhone = () => {
    const g = (ui.image as HTMLCanvasElement).getContext('2d')!;
    g.fillStyle = '#0b1512';
    g.fillRect(0, 0, 512, 1040);
    g.fillStyle = signal ? '#8aa198' : '#ff8b7d';
    g.font = heavy(50);
    g.fillText(signal ? 'ONLINE' : 'NO SIGNAL', 40, 82);
    for (let i = 0; i < 4; i++) {
      g.globalAlpha = signal ? 1 : 0.25;
      g.fillRect(396 + i * 21, 82 - 12 - i * 9, 14, 12 + i * 9);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#eaf6ef';
    g.font = heavy(118);
    g.fillText('Plants', 38, 236);
    g.fillText('are fine', 38, 340);
    g.fillStyle = '#7ff0b4';
    g.beginPath();
    g.arc(424, 300, 44, 0, 7);
    g.fill();
    g.strokeStyle = '#0b1512';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(404, 301);
    g.lineTo(419, 318);
    g.lineTo(446, 283);
    g.stroke();
    const row = (y: number, name: string, on: boolean) => {
      g.fillStyle = on ? '#7ff0b4' : '#182822';
      g.beginPath();
      g.roundRect(34, y, 444, 156, 34);
      g.fill();
      g.fillStyle = on ? '#06120d' : '#eaf6ef';
      g.font = heavy(84);
      g.fillText(name, 70, y + 108);
      g.textAlign = 'right';
      g.fillText(on ? 'ON' : 'OFF', 442, y + 108);
      g.textAlign = 'left';
    };
    row(408, 'Pump', pump);
    row(588, 'Lights', true);
    g.fillStyle = signal ? '#8aa198' : '#7fd0ff';
    g.font = light(58);
    g.fillText(signal ? 'Connected' : 'Bluetooth: still talking', 40, 850);
    g.fillText(signal ? 'to the tower' : 'to the tower', 40, 914);
    ui.needsUpdate = true;
  };
  drawPhone();
  const face = new Mesh(
    new PlaneGeometry(1.24, 2.52),
    new MeshBasicMaterial({ map: ui, color: new Color(1.15, 1.15, 1.15) }),
  );
  face.position.z = 0.071;
  body.add(face);
  const foot = new Mesh(
    merge([
      new RoundedBoxGeometry(1.1, 0.1, 0.8, 3, 0.04).translate(0, 0.07, -0.02),
      new CylinderGeometry(0.06, 0.06, 1.5, 12).rotateX(0.24).translate(0, 0.75, -0.26),
    ]),
    metal,
  );
  phone.add(body, foot);
  group.add(phone);

  // ---- Bluetooth: rings that hop from the phone to the tower ----
  const LINKS = 5;
  const linkMat = shader(
    shared,
    { uOn: { value: 0 } },
    /* glsl */ `attribute float aId; varying float vA; uniform float uOn;
    void main(){
      float t = fract(uTime * .42 + aId / ${LINKS}.);
      vA = sin(t * PI) * uOn; float s = .22 + .75 * t;
      vec3 a = vec3(${PHONE.x.toFixed(2)}, 3.2, ${PHONE.z.toFixed(2)}), b = vec3(${(TOWER.x + 0.6).toFixed(2)}, 4.6, ${(TOWER.z + 0.6).toFixed(2)});
      vec3 d = normalize(b - a), u = normalize(cross(d, vec3(0., 1., 0.))), w = cross(u, d);
      vec3 p = mix(a, b, t) + vec3(0., sin(t * PI) * .7, 0.) + (u * position.x + w * position.y + d * position.z) * s;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
    }`,
    /* glsl */ `varying float vA; void main(){ gl_FragColor = vec4(vec3(.25, .75, 1.6) * vA * 2.4, 1.); ${FINISH} }`,
    { transparent: true, blending: AdditiveBlending, depthWrite: false },
  );
  const ring = new TorusGeometry(1, 0.035, 8, 48);
  const linkGeo = new InstancedBufferGeometry();
  linkGeo.index = ring.index;
  linkGeo.setAttribute('position', ring.getAttribute('position'));
  linkGeo.setAttribute(
    'aId',
    new InstancedBufferAttribute(
      new Float32Array(LINKS).map((_, i) => i),
      1,
    ),
  );
  linkGeo.instanceCount = LINKS;
  const links = new Mesh(linkGeo, linkMat);
  links.frustumCulled = false;
  links.renderOrder = 6;
  group.add(links);

  // ---- Sprinklers ----
  const headGeo = lathe(
    [
      [0, 0],
      [0.1, 0],
      [0.1, 0.3],
      [0.14, 0.33],
      [0.14, 0.42],
      [0.05, 0.46],
      [0, 0.46],
    ],
    16,
  );
  const headMesh = new InstancedMesh(headGeo, metal, HEADS.length);
  const setHeads = (up: number) => {
    const m = new Matrix4();
    HEADS.forEach(([x, z], i) =>
      headMesh.setMatrixAt(i, m.makeTranslation(x, -0.44 + up * 0.44, z)),
    );
    headMesh.instanceMatrix.needsUpdate = true;
  };
  setHeads(0);
  headMesh.frustumCulled = false;
  group.add(headMesh);

  const drops = high ? 9000 : 2600;
  const dropGeo = new InstancedBufferGeometry();
  dropGeo.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const seeds = new Float32Array(drops * 4);
  const home = new Float32Array(drops * 3);
  for (let i = 0; i < drops; i++) {
    const h = i % HEADS.length;
    seeds.set([r(), r(), r(), r()], i * 4);
    home.set([HEADS[h][0], HEADS[h][1], h], i * 3);
  }
  dropGeo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  dropGeo.setAttribute('aHome', new InstancedBufferAttribute(home, 3));
  dropGeo.instanceCount = drops;
  const uFlow = { value: 0 };
  const uClock = { value: 0 };
  const spray = new Mesh(
    dropGeo,
    shader(
      shared,
      { uFlow, uClock },
      /* glsl */ `attribute vec4 aSeed; attribute vec3 aHome; uniform float uFlow, uClock; varying float vA;
      vec3 at(float t, float born){
        // The head swings back and forth, ticking as it goes.
        float swing = sin(born * .8 + aHome.z * 1.7);
        swing += .05 * sin(born * 19.);
        float a = swing * 1.5 + aHome.z * 1.9 + 1.2 + (aSeed.y - .5) * mix(.05, .5, aSeed.z * aSeed.z);
        float pw = mix(6.4, 11.4, sqrt(aSeed.z)) * (.55 + .45 * uFlow);
        float el = .74 + (aSeed.w - .5) * .1;
        vec3 v = vec3(cos(a) * cos(el), sin(el), sin(a) * cos(el)) * pw;
        return vec3(aHome.x, .42, aHome.y) + v * t + vec3(0., -4.6, 0.) * t * t;
      }
      void main(){
        float life = 1.75, t = fract(aSeed.x + uClock / life) * life, born = uClock - t;
        vec3 p = at(t, born), q = at(t + .035, born);
        vec3 V = p - cameraPosition; float d = length(V); V /= d;
        vec3 dir = q - p, side = normalize(cross(dir, V));
        float back = 0.;
        for (int i = 0; i < 4; i++) back += uLamp[i] * pow(max(dot(V, normalize(uLampPos[i] - p)), 0.), 3.);
        vA = step(aSeed.w, uFlow * 1.02) * step(.02, p.y) * (.07 * lampSum() + back * .26) * smoothstep(.0, .08, t) * smoothstep(3.5, 10., d);
        vec3 w = p + dir * position.y * 1.5 + side * position.x * (.004 + d * .0007);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(w, 1.);
      }`,
      /* glsl */ `varying float vA; void main(){ if (vA < .002) discard; gl_FragColor = vec4(vec3(.8, .95, 1.) * vA, 1.); ${FINISH} }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide },
    ),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 5;
  group.add(spray);

  const lamp = new PointLight('#e6ffe9', 13, 14, 1.8);
  lamp.position.set(TOWER.x + 1.9, 4.2, TOWER.z + 2.2);

  let spinV = 0.12;
  let up = 0;
  const heads = new Spring(0, 0, 160, 13);
  const uOn = linkMat.uniforms.uOn;
  return {
    group,
    /** Not in the group: hiding a light makes three rebuild every lit shader. */
    lamp,
    show(on: boolean) {
      group.visible = on;
      lamp.intensity = on ? 13 : 0;
    },
    get watering() {
      return pump;
    },
    water(on: boolean) {
      pump = on;
      drawPhone();
    },
    signal(on: boolean) {
      signal = on;
      drawPhone();
    },
    push(dx: number) {
      spinV += dx * 0.02;
    },
    /** Returns how far the water has got, 0..1. */
    step(dt: number, reduced: boolean): number {
      heads.target = pump ? 1 : 0;
      if (Math.abs(heads.x - heads.target) > 0.001 || Math.abs(heads.v) > 0.01)
        setHeads(Math.min(1.15, heads.step(dt)));
      up = damp(up, pump ? 1 : 0, pump ? 1.6 : 3, dt);
      uFlow.value = up;
      spray.visible = up > 0.01;
      uClock.value += dt;
      film.material.uniforms.uFlow.value = 0.35 + up * 0.6;
      spinV = damp(spinV, reduced ? 0 : 0.12, 1.4, dt);
      spun.rotation.y += spinV * dt;
      if (!reduced) fan.rotation.y += dt * (5 + up * 9);
      uOn.value = damp(uOn.value, signal ? 0 : 1, 5, dt);
      return up;
    },
    dispose() {
      ui.dispose();
      lcd.dispose();
    },
  };
}
