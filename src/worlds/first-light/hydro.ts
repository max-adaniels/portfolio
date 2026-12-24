// SmartHydro: a hydroponic tower by a dune-side farm stand, a wind pump, a gateway mast and a phone.
// Run the pump and water runs down the tower while the leaves perk up. Cut the signal and the
// mast dies, but the tower keeps talking to the phone over Bluetooth.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { damp, rng } from '../kit';
import { Bench, P, ball, bar, box, cyl, lathe, loft, matrix, tube, type V3 } from './build';
import { LIGHT, NOISE, U, ink } from './ink';
import type { Landmark, Tick } from './landmark';

/** A head of lettuce whose leaves know how far along they are, so they can droop. */
function lettuce(): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const colour: number[] = [];
  const bend: number[] = [];
  const idx: number[] = [];
  const inner = new Color('#b9d977');
  const outer = new Color('#3f8f58');
  const r = rng(8);
  for (let l = 0; l < 11; l++) {
    const a = l * 2.399;
    const t = l / 10;
    const len = 0.2 - t * 0.09;
    const wide = 0.075 - t * 0.03;
    const up = 0.5 + t * 0.75;
    const start = pos.length / 3;
    const c = outer.clone().lerp(inner, t * 0.8 + r() * 0.15);
    for (let j = 0; j <= 5; j++)
      for (let i = 0; i <= 4; i++) {
        const u = j / 5;
        const w = (i / 4) * 2 - 1;
        const width = wide * Math.sin(Math.PI * (0.12 + u * 0.8)) ** 0.7;
        const ruffle = Math.sin(i * 2.6 + j * 2.1 + l) * 0.014 * u;
        const out = u * len * Math.cos(up * u * 0.9 + 0.25);
        const y = u * len * Math.sin(up * u * 0.6 + 0.5) + w * w * 0.022 + ruffle;
        const x = w * width;
        pos.push(Math.cos(a) * out - Math.sin(a) * x, y, Math.sin(a) * out + Math.cos(a) * x);
        nor.push(-Math.cos(a) * 0.4, 0.9, -Math.sin(a) * 0.4);
        const k = c.clone().multiplyScalar(0.72 + 0.4 * u + (i === 2 ? 0.14 : 0));
        colour.push(k.r, k.g, k.b);
        bend.push(u);
        if (j < 5 && i < 4) {
          const q = start + j * 5 + i;
          idx.push(q, q + 1, q + 5, q + 1, q + 6, q + 5);
        }
      }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3));
  g.setAttribute('bend', new BufferAttribute(new Float32Array(bend), 1));
  g.setIndex(idx);
  return g;
}

/** Signal arcs: a stack of rings that light up in turn. */
function pulse(colour: string, count: number, size: number): { mesh: Mesh; on: { value: number } } {
  const on = { value: 0 };
  const pos: number[] = [];
  const t: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < count; k++)
    for (let i = 0; i <= 18; i++) {
      const a = -0.75 + (i / 18) * 1.5;
      const r = size * (0.35 + (k / count) * 0.9);
      for (const w of [-0.5, 0.5]) {
        const R = r + w * size * 0.11;
        pos.push(Math.sin(a) * R, Math.cos(a) * R, 0);
        t.push(k / count);
      }
      if (i < 18) {
        const q = k * 38 + i * 2;
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('t', new BufferAttribute(new Float32Array(t), 1));
  g.setIndex(idx);
  const m = new ShaderMaterial({
    uniforms: { ...U, uOn: on, uC: { value: new Color(colour) } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `attribute float t;varying float vT;void main(){vT=t;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 uC;uniform float uOn,uTime;varying float vT;void main(){
      float f=fract(uTime*.9-vT*.8); float a=uOn*smoothstep(0.,.15,f)*smoothstep(1.,.3,f);
      if(a<.02)discard; gl_FragColor=vec4(uC,a);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new Mesh(g, m);
  mesh.renderOrder = 6;
  return { mesh, on };
}

export function buildHydro(mat: Material): Landmark {
  const group = new Group();
  const b = new Bench();

  // ---- Farm stand ----
  const stand = new Matrix4().makeRotationY(0.28).setPosition(-1.95, 0, -1.0);
  for (const [x, z] of [
    [-1.15, -0.6],
    [1.15, -0.6],
    [-1.15, 0.6],
    [1.15, 0.6],
  ] as const)
    b.add(
      box(0.09, z < 0 ? 2.25 : 2.0, 0.09),
      P.woodDark,
      { p: [x, z < 0 ? 1.12 : 1, z], fade: 0.3 },
      stand,
    );
  for (let i = 0; i < 9; i++)
    b.add(
      box(0.25, 0.035, 1.12, 0.01),
      i % 2 ? '#c98560' : P.wood,
      { p: [-1.08 + i * 0.27, 0.82, 0.02] },
      stand,
    );
  for (let i = 0; i < 8; i++)
    b.add(
      box(0.29, 0.72, 0.03, 0.01),
      i % 2 ? '#c98560' : P.wood,
      { p: [-1.04 + i * 0.297, 0.43, 0.56], r: [0, 0, 0.012 * Math.sin(i * 5)], fade: 0.35 },
      stand,
    );
  // Striped canvas awning with a scalloped edge.
  for (let i = 0; i < 9; i++) {
    const x = -1.28 + i * 0.32;
    const c = i % 2 ? P.white : P.coral;
    b.add(box(0.325, 0.03, 1.75, 0.01), c, { p: [x, 2.2, 0.14], r: [0.17, 0, 0] }, stand);
    b.add(cyl(0.16, 0.16, 0.02, 14), c, { p: [x, 2.02, 1.01], r: [Math.PI / 2, 0, 0] }, stand);
  }
  // Crates of what the tower grew.
  const r = rng(4);
  for (const [cx, cz, kind] of [
    [-0.75, 0.15, 0],
    [0.02, 0.18, 1],
    [0.76, 0.12, 2],
  ] as const) {
    const crate = stand
      .clone()
      .multiply(matrix({ p: [cx, 0.84, cz], r: [0.16, r() * 0.2 - 0.1, 0] }));
    for (const s of [-1, 1]) {
      b.add(box(0.62, 0.06, 0.02, 0.005), '#dba06f', { p: [0, 0.05, s * 0.23] }, crate);
      b.add(box(0.62, 0.06, 0.02, 0.005), '#e3ae7c', { p: [0, 0.14, s * 0.23] }, crate);
      b.add(box(0.02, 0.17, 0.46, 0.005), '#c98b60', { p: [s * 0.31, 0.09, 0] }, crate);
    }
    b.add(box(0.6, 0.02, 0.45, 0.005), P.woodDark, { p: [0, 0.03, 0] }, crate);
    for (let i = 0; i < 12; i++) {
      const p: V3 = [
        -0.22 + (i % 4) * 0.147 + r() * 0.03,
        0.15 + r() * 0.04,
        -0.14 + Math.floor(i / 4) * 0.14,
      ];
      if (kind === 0) b.add(ball(0.072, 9), i % 3 ? P.red : '#f0603c', { p }, crate);
      else
        b.add(
          loft(
            [
              { y: -0.06, rx: 0.05 },
              { y: 0, rx: 0.095 },
              { y: 0.06, rx: 0.08 },
              { y: 0.09, rx: 0.02 },
            ],
            8,
          ),
          kind === 1 ? ['#74ad57', '#8fc164'][i % 2] : ['#7b3f78', '#955089'][i % 2],
          { p, r: [r(), r() * 6, r()] },
          crate,
        );
    }
  }
  b.add(box(0.9, 0.34, 0.03, 0.02), P.white, { p: [0, 0.48, 0.6], r: [0, 0, -0.03] }, stand);
  b.add(
    loft(
      [
        { y: -0.09, rx: 0.02 },
        { y: 0, rx: 0.075, rz: 0.012 },
        { y: 0.11, rx: 0.003 },
      ],
      10,
    ),
    P.leaf,
    { p: [-0.1, 0.48, 0.625], r: [0, 0, 0.5] },
    stand,
  );
  b.add(
    loft(
      [
        { y: -0.09, rx: 0.02 },
        { y: 0, rx: 0.075, rz: 0.012 },
        { y: 0.11, rx: 0.003 },
      ],
      10,
    ),
    '#6fae5c',
    { p: [0.1, 0.48, 0.625], r: [0, 0, -0.5] },
    stand,
  );

  // ---- Wind pump ----
  const pump = new Matrix4().setPosition(1.75, 0, -2.3);
  const H = 4.7;
  const legAt = (i: number, y: number): V3 => {
    const w = 0.72 * (1 - y / H) + 0.09;
    return [[-1, 1, 1, -1][i] * w, y, [-1, -1, 1, 1][i] * w];
  };
  for (let i = 0; i < 4; i++) {
    b.add(bar(legAt(i, 0), legAt(i, H), 0.032, 5), P.steel, {}, pump);
    for (let k = 0; k < 5; k++) {
      const y0 = 0.35 + k * 0.85;
      b.add(bar(legAt(i, y0), legAt((i + 1) % 4, y0), 0.016, 4), P.steel, {}, pump);
      b.add(bar(legAt(i, y0), legAt((i + 1) % 4, y0 + 0.85), 0.011, 4), '#a9b6cb', {}, pump);
    }
  }
  b.add(cyl(0.02, 0.02, H, 6), P.plum, { p: [0, H / 2, 0] }, pump);
  // Trough.
  b.add(
    lathe(
      [
        [0.001, 0.05],
        [0.62, 0.05],
        [0.66, 0.0],
        [0.7, 0.02],
        [0.7, 0.46],
        [0.64, 0.46],
        [0.63, 0.1],
      ],
      26,
    ),
    '#b7c4cf',
    { p: [1.75, 0, -1.1] },
  );
  b.add(cyl(0.63, 0.63, 0.01, 26), P.teal, { p: [1.75, 0.4, -1.1] });
  b.add(
    tube(
      [
        [1.75, 0.95, -2.2],
        [1.75, 0.95, -1.7],
        [1.75, 0.85, -1.45],
        [1.75, 0.6, -1.4],
      ],
      0.035,
      12,
      7,
    ),
    P.steel,
  );

  // ---- Gateway mast ----
  b.add(box(0.5, 0.16, 0.5, 0.04), '#c5a7a4', { p: [2.75, 0.08, 0.2] });
  b.add(cyl(0.035, 0.05, 3.3, 8), P.indigo, { p: [2.75, 1.75, 0.2] });
  b.add(box(0.26, 0.36, 0.14, 0.03), P.white, { p: [2.75, 1.5, 0.3] });
  b.add(box(0.16, 0.03, 0.02, 0.005), P.teal, { p: [2.75, 1.58, 0.376] });
  b.add(box(0.62, 0.02, 0.42, 0.008), P.indigo, { p: [2.75, 2.35, 0.36], r: [0.7, 0, 0] });
  for (const s of [-1, 1])
    b.add(cyl(0.012, 0.016, 0.7, 6), P.plum, { p: [2.75 + s * 0.17, 3.05, 0.2] });
  b.add(box(0.4, 0.03, 0.05, 0.01), P.indigo, { p: [2.75, 2.75, 0.2] });

  // ---- The phone, propped on an upturned crate ----
  const phoneAt = matrix({ p: [1.42, 0.44, 0.85], r: [-0.28, -0.12, 0] });
  b.add(box(0.62, 0.42, 0.46, 0.02), P.wood, { p: [1.42, 0.21, 0.8], fade: 0.3 });
  for (const y of [0.1, 0.21, 0.32])
    b.add(box(0.64, 0.012, 0.48, 0.004), P.woodDark, { p: [1.42, y, 0.8] });
  b.add(box(0.27, 0.5, 0.03, 0.03), P.plum, { p: [0, 0.25, 0] }, phoneAt);
  b.add(box(0.235, 0.44, 0.012, 0.02), '#fff6e2', { p: [0, 0.25, 0.013], emit: 0.7 }, phoneAt);
  // Simple Mode: a few big readings and one big switch.
  for (let i = 0; i < 3; i++)
    b.add(
      box(0.19, 0.07, 0.008, 0.012),
      [P.teal, P.sun, P.coral][i],
      { p: [0, 0.4 - i * 0.09, 0.02], emit: 0.6 },
      phoneAt,
    );
  b.add(
    cyl(0.05, 0.05, 0.01, 18),
    P.indigo,
    { p: [0, 0.1, 0.021], r: [Math.PI / 2, 0, 0], emit: 0.4 },
    phoneAt,
  );

  group.add(b.mesh(mat));

  // ---- The tower: spins under your hand ----
  const tower = new Group();
  tower.position.set(0.25, 0, 0.35);
  group.add(tower);
  const t = new Bench();
  t.add(
    lathe(
      [
        [0.001, 0],
        [0.5, 0],
        [0.56, 0.06],
        [0.58, 0.44],
        [0.55, 0.52],
        [0.5, 0.54],
        [0.22, 0.6],
        [0.2, 0.66],
      ],
      36,
    ),
    P.white,
    { fade: 0.12 },
  );
  t.add(
    lathe(
      [
        [0.585, 0.12],
        [0.592, 0.14],
        [0.592, 0.2],
        [0.585, 0.22],
      ],
      36,
    ),
    P.teal,
  );
  t.add(cyl(0.075, 0.075, 0.04, 14), P.indigo, { p: [0, 0.35, 0.575], r: [Math.PI / 2, 0, 0] });
  const LEVELS = 6;
  const spots: Matrix4[] = [];
  for (let l = 0; l < LEVELS; l++) {
    const y = 0.66 + l * 0.34;
    t.add(
      lathe(
        [
          [0.001, y],
          [0.185, y],
          [0.205, y + 0.03],
          [0.205, y + 0.28],
          [0.19, y + 0.31],
          [0.19, y + 0.34],
          [0.001, y + 0.34],
        ],
        28,
      ),
      l % 2 ? '#fdf0e2' : P.white,
    );
    t.add(
      lathe(
        [
          [0.206, y + 0.015],
          [0.211, y + 0.02],
          [0.211, y + 0.035],
          [0.206, y + 0.04],
        ],
        28,
      ),
      '#d9c3bd',
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + l * (Math.PI / 4);
      const by = new Matrix4()
        .makeRotationY(a)
        .multiply(matrix({ p: [0, y + 0.13, 0.17], r: [0.78, 0, 0] }));
      // An angled cup with a lip and a dark throat.
      t.add(
        lathe(
          [
            [0.05, 0],
            [0.088, 0.14],
            [0.1, 0.15],
            [0.1, 0.17],
            [0.083, 0.17],
            [0.07, 0.1],
          ],
          16,
        ),
        P.white,
        {},
        by,
      );
      t.add(cyl(0.08, 0.08, 0.01, 14), '#5a3a4a', { p: [0, 0.145, 0] }, by);
      spots.push(
        by.clone().multiply(matrix({ p: [0, 0.15, 0], r: [-0.42, r() * 6, 0], s: 1 + r() * 0.25 })),
      );
    }
  }
  const topY = 0.66 + LEVELS * 0.34;
  t.add(
    lathe(
      [
        [0.001, topY + 0.2],
        [0.09, topY + 0.18],
        [0.2, topY + 0.09],
        [0.235, topY + 0.02],
        [0.235, topY - 0.01],
        [0.19, topY - 0.01],
      ],
      28,
    ),
    P.teal,
  );
  // Sensor pod and its probe leads.
  t.add(box(0.2, 0.28, 0.1, 0.025), P.indigo, { p: [0, 0.86, -0.25] });
  t.add(
    tube(
      [
        [0.05, 0.75, -0.26],
        [0.12, 0.62, -0.42],
        [0.1, 0.55, -0.44],
      ],
      0.01,
      12,
      5,
    ),
    P.coral,
  );
  t.add(
    tube(
      [
        [-0.05, 0.75, -0.26],
        [-0.12, 0.6, -0.4],
        [-0.1, 0.55, -0.42],
      ],
      0.01,
      12,
      5,
    ),
    P.sun,
  );
  tower.add(t.mesh(mat));

  const droop = { value: 1 };
  const flow = { value: 0 };
  const leafMat = ink({
    side: DoubleSide,
    uniforms: { uDroop: droop },
    vertPars: 'attribute float bend;uniform float uDroop;',
    vert: `float bb=bend*bend; float rr=length(transformed.xz);
      transformed.y-=bb*uDroop*(.1+rr*.55); transformed.xz*=1.+bb*uDroop*.12;
      transformed.y+=bb*.006*sin(uTime*2.+position.x*40.);`,
    fragPars: 'uniform float uDroop;',
    base: 'base=mix(base,base*vec3(1.15,.86,.55),clamp(uDroop,0.,1.)*.55);',
    rim: 0.9,
  });
  const leaves = new InstancedMesh(lettuce(), leafMat, spots.length);
  spots.forEach((m, i) => leaves.setMatrixAt(i, m));
  leaves.castShadow = true;
  tower.add(leaves);

  // Water sheeting down the column and dripping between cups.
  const waterMat = new ShaderMaterial({
    uniforms: { ...U, uFlow: flow },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `varying vec2 vQ;void main(){vQ=vec2(atan(position.x,position.z),position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${NOISE}${LIGHT}uniform float uFlow;varying vec2 vQ;void main(){
      float lane=vn(vec2(vQ.x*5.,1.)); float y=vQ.y+uTime*(1.5+lane);
      float n=vn(vec2(vQ.x*9.,y*2.4))*.6+vn(vec2(vQ.x*21.,y*6.))*.4;
      float head=smoothstep(0.,.25,uFlow*3.-(${(topY + 0.1).toFixed(2)}-vQ.y));
      float a=smoothstep(.52,.6,n)*head*min(1.,uFlow*3.);
      if(a<.03)discard; vec3 c=mix(vec3(.28,.72,.86),vec3(1.),smoothstep(.62,.7,n));
      gl_FragColor=vec4(c,a*.9);
      #include <colorspace_fragment>
    }`,
  });
  const film = new Mesh(new CylinderGeometry(0.218, 0.224, topY - 0.62, 40, 1, true), waterMat);
  film.position.y = 0;
  film.geometry.translate(0, 0.62 + (topY - 0.62) / 2, 0);
  tower.add(film);
  // Splash rings in the reservoir tray.
  const splash = new Mesh(new TorusGeometry(0.34, 0.03, 6, 40).rotateX(Math.PI / 2), waterMat);
  splash.position.y = 0.6;
  tower.add(splash);

  // ---- Moving parts ----
  const wheel = new Group();
  wheel.position.set(1.75, H + 0.12, -1.98);
  const w = new Bench();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const by = new Matrix4().makeRotationZ(a);
    w.add(
      box(0.2, 0.56, 0.012, 0.004),
      i % 6 === 0 ? P.coral : P.cream,
      { p: [0, 0.62, 0], r: [0, 0.55, 0] },
      by,
    );
  }
  w.add(new TorusGeometry(0.4, 0.013, 5, 36), P.steel).add(
    new TorusGeometry(0.82, 0.013, 5, 44),
    P.steel,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    w.add(bar([0, 0, 0], [Math.sin(a) * 0.84, Math.cos(a) * 0.84, 0], 0.013, 4), P.steel);
  }
  w.add(cyl(0.09, 0.09, 0.16, 12), P.coral, { r: [Math.PI / 2, 0, 0] });
  wheel.add(w.mesh(mat));
  const vane = new Bench()
    .add(bar([0, 0, -0.1], [0, 0, -1.25], 0.02, 5), P.steel)
    .add(box(0.015, 0.5, 0.62, 0.005), P.coral, { p: [0, 0.04, -1.35] })
    .add(box(0.2, 0.18, 0.4, 0.04), P.steel, { p: [0, 0, -0.32] })
    .mesh(mat);
  vane.position.copy(wheel.position);
  const headGroup = new Group();
  group.add(wheel, vane, headGroup);

  const live = { value: 1 };
  const bulbMat = ink({
    uniforms: { uLive: live },
    fragPars: 'uniform float uLive;',
    base: 'base=mix(vec3(.12,.06,.16),base,uLive); glow=uLive;',
  });
  const bulb = new Bench()
    .add(ball(0.09, 14), '#ff4a3d', { p: [2.75, 3.48, 0.2] })
    .mesh(bulbMat, false);
  group.add(bulb);
  const masts = [1, -1].map((s) => {
    const p = pulse('#ff5a48', 4, 0.42);
    p.mesh.position.set(2.75, 3.3, 0.22);
    p.mesh.rotation.z = -s * Math.PI * 0.5;
    group.add(p.mesh);
    return p;
  });
  // Bluetooth: tower to phone and back.
  const from = new Vector3(0.62, 1.05, 0.75);
  const to = new Vector3(1.4, 0.95, 0.9);
  const bt = pulse('#2f6fe0', 5, 0.62);
  bt.mesh.position.copy(from);
  bt.mesh.lookAt(from.clone().add(new Vector3(0.25, 0.1, 1)));
  bt.mesh.rotateZ(-Math.PI / 2 - 0.12);
  const bt2 = pulse('#2f6fe0', 3, 0.3);
  bt2.mesh.position.copy(to);
  bt2.mesh.rotation.z = Math.PI / 2;
  group.add(bt.mesh, bt2.mesh);

  let running = 0;
  let droopV = 0;
  let spin = 0.6;
  let wheelV = 0.4;
  let signal = true;

  return {
    group,
    frame: { w: 7, h: 5.4, centre: [0.35, 2.35, -0.6] },
    look: -1.1,
    rise: 0.1,
    hint: 'Give it some water',
    update(f: Tick) {
      running = Math.max(0, running - f.dt);
      const on = running > 0;
      flow.value = damp(flow.value, on ? 1 : 0, on ? 1.6 : 1.1, f.dt);
      // A soft spring: leaves overshoot as they fill, then settle.
      const target = on ? -0.12 : flow.value > 0.3 ? 0.1 : 0.85;
      const k = on ? 26 : 3;
      droopV += ((target - droop.value) * k - droopV * (on ? 3.4 : 3.2)) * f.dt;
      droop.value += droopV * f.dt;
      wheelV = damp(wheelV, on ? 6 : 0.7, 1.2, f.dt);
      if (!f.reduced || on) wheel.rotation.z -= wheelV * f.dt;
      spin *= Math.exp(-1.8 * f.dt);
      tower.rotation.y += spin * f.dt;
      live.value = damp(
        live.value,
        signal ? (f.reduced ? 1 : 0.75 + 0.25 * Math.sin(f.time * 3)) : 0,
        9,
        f.dt,
      );
      for (const p of masts) p.on.value = damp(p.on.value, signal ? 0.85 : 0, 6, f.dt);
      bt.on.value = bt2.on.value = damp(bt.on.value, signal ? 0 : 1, 4, f.dt);
    },
    drag(dx) {
      spin = Math.max(-9, Math.min(9, spin + dx * 0.05));
      tower.rotation.y += dx * 0.008;
    },
    controls: (ctx) => [
      {
        kind: 'button',
        id: 'pump',
        label: 'Run the pump',
        onPress: () => {
          running = 7;
          ctx.announce('Pump running. The leaves perk up.');
        },
      },
      {
        kind: 'toggle',
        id: 'signal',
        label: 'Cut the signal',
        value: false,
        onChange: (cut) => {
          signal = !cut;
          ctx.announce(
            cut
              ? 'The mast is down. The tower carries on, talking to the phone over Bluetooth.'
              : 'Signal back.',
          );
        },
      },
    ],
  };
}
