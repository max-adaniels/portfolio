// Beautiful You: a seaside house with a lace verandah. The sea air has had one half; the slider
// sweeps a fresh coat of paint across, and the shutters, sign and garden follow it.
import { DoubleSide, Group, Mesh, TorusGeometry, type Material } from 'three';
import { clamp, damp, lerp, rng, smoothstep } from '../kit';
import {
  Bench,
  P,
  ball,
  bar,
  box,
  cyl,
  label,
  lathe,
  loft,
  plane,
  tube,
  type,
  type V3,
} from './build';
import { ink } from './ink';
import type { Landmark, Tick } from './landmark';

const WALL = '#f59a86';
const TRIM = '#fff4e4';
const DOOR = '#1f8f92';
const OLD_WALL = '#c3ada3';
const OLD_TRIM = '#a89791';
const OLD_DARK = '#7f6a70';
const HALF = 4.1;

interface Follower {
  x: number;
  mesh: Mesh | Group;
  /** 0 neglected .. 1 cared for, on a spring. */
  t: number;
  v: number;
  pose: (t: number) => void;
}

export function buildHouse(mat: Material): Landmark {
  const group = new Group();
  const edge = { value: 0 };
  const paint = ink({
    uniforms: { uEdge: edge },
    vertPars: 'attribute vec3 color2;varying vec3 vOld;varying vec3 vH;',
    vert: 'vOld=color2;vH=position;',
    fragPars: 'varying vec3 vOld;varying vec3 vH;uniform float uEdge;',
    base: /* glsl */ `
      vec3 fresh=base;
      // What years of salt do: stains running down, paint coming off in plates.
      vec2 wp=vec2(vH.x+vH.z*.6,vH.y);
      float plate=fbm(wp*1.7+3.)+.35*fbm(wp*6.);
      vec3 old=vOld*(.86+.2*fbm(vec2(wp.x*7.,wp.y*.7)));
      old=mix(old,vec3(.56,.42,.40)*(.7+.5*fbm(wp*9.)),smoothstep(.76,.79,plate));
      old=mix(old,old*vec3(.72,.70,.66),smoothstep(.72,.76,plate)*step(plate,.785));
      old=mix(old,vec3(.42,.47,.38),smoothstep(.75,.0,vH.y)*smoothstep(.45,.6,fbm(wp*3.)));
      // Brushed edge: bristles run along the sweep.
      float br=(fbm(vec2(vH.x*.9,vH.y*13.))-.5)*.75+(vn(vec2(vH.y*2.3,1.))-.5)*.5;
      float e=uEdge-vH.x+br;
      float mask=smoothstep(-.03,.03,e);
      float dry=smoothstep(.55,.0,e)*step(.0,e)*step(.56,vn(vec2(vH.x*3.,vH.y*34.)));
      base=mix(old,fresh,mask*(1.-dry));
      base=mix(base,fresh*1.12+.03,mask*smoothstep(.16,.0,e)*.7);`,
  });

  const b = new Bench(true);
  const W = HALF * 2;
  const D = 4.2;
  const H = 3.0;
  const F = D / 2; // front wall face
  // Plinth, walls, corner stones, cornice.
  b.add(box(W + 0.3, 0.55, D + 0.3, 0.04), '#d8b8ae', { p: [0, 0.27, 0], old: '#998a8b' });
  b.add(box(W, H, D, 0.03), WALL, { p: [0, 0.55 + H / 2, 0], old: OLD_WALL });
  for (const x of [-HALF, HALF])
    for (let i = 0; i < 8; i++)
      b.add(box(i % 2 ? 0.34 : 0.5, 0.33, 0.12, 0.02), TRIM, {
        p: [x - Math.sign(x) * (i % 2 ? 0.13 : 0.21), 0.76 + i * 0.365, F + 0.03],
        old: OLD_TRIM,
      });
  for (let i = 0; i < 26; i++)
    b.add(box(0.12, 0.14, 0.18, 0.02), TRIM, {
      p: [-HALF + 0.16 + i * 0.31, 3.42, F + 0.1],
      old: OLD_TRIM,
    });
  for (let i = 0; i < 14; i++)
    b.add(box(W / 14 + 0.01, 0.12, 0.42, 0.02), TRIM, {
      p: [-HALF + (i + 0.5) * (W / 14), 3.56, F + 0.12],
      old: OLD_TRIM,
    });
  // Roof in corrugated sheets, plus the gable in the middle.
  for (let i = 0; i < 34; i++) {
    const x = -HALF - 0.2 + ((i + 0.5) * (W + 0.4)) / 34;
    b.add(cyl(0.135, 0.135, 2.95, 8), i % 2 ? '#b8434f' : '#c74f57', {
      p: [x, 4.32, F - 1.2],
      r: [-0.98, 0, 0],
      s: [1, 1, 0.45],
      old: i % 3 ? '#8d6a66' : '#9b7a6c',
    });
  }
  b.add(box(W + 0.5, 0.14, 0.2, 0.05), TRIM, { p: [0, 5.13, F - 2.42], old: OLD_TRIM });
  b.add(box(2.6, 1.0, 0.36, 0.02), WALL, { p: [0, 4.05, F - 0.05], old: OLD_WALL });
  const gable: V3[] = [
    [-1.5, 4.55, 0],
    [-1.25, 4.72, 0],
    [-1.0, 5.1, 0],
    [-0.55, 5.3, 0],
    [-0.35, 5.68, 0],
    [0, 5.8, 0],
    [0.35, 5.68, 0],
    [0.55, 5.3, 0],
    [1.0, 5.1, 0],
    [1.25, 4.72, 0],
    [1.5, 4.55, 0],
  ];
  for (let i = 0; i < 22; i++) {
    const x = -1.26 + i * 0.12;
    const k = Math.abs(x) / 1.4;
    const top = 5.72 - 1.1 * k ** 1.15;
    b.add(box(0.13, top - 4.5, 0.32, 0.005), WALL, {
      p: [x, (top + 4.5) / 2, F - 0.05],
      old: OLD_WALL,
    });
  }
  b.add(tube(gable, 0.085, 50, 8), TRIM, { p: [0, 0, F - 0.02], old: OLD_TRIM });
  b.add(new TorusGeometry(0.3, 0.05, 8, 26), TRIM, { p: [0, 4.88, F + 0.13], old: OLD_TRIM });
  b.add(cyl(0.28, 0.28, 0.04, 22), DOOR, {
    p: [0, 4.88, F + 0.12],
    r: [Math.PI / 2, 0, 0],
    old: OLD_DARK,
  });
  for (let i = 0; i < 6; i++)
    b.add(
      loft(
        [
          { y: 0.05, rx: 0.02, rz: 0.012 },
          { y: 0.14, rx: 0.055, rz: 0.018 },
          { y: 0.25, rx: 0.008, rz: 0.008 },
        ],
        8,
      ),
      P.sun,
      { p: [0, 4.88, F + 0.15], r: [0, 0, (i / 6) * 6.283], old: '#b59c7c' },
    );
  // Chimneys.
  for (const x of [-3.2, 3.2]) {
    b.add(box(0.6, 1.5, 0.6, 0.03), WALL, { p: [x, 5.0, F - 2.1], old: OLD_WALL });
    b.add(box(0.76, 0.16, 0.76, 0.03), TRIM, { p: [x, 5.78, F - 2.1], old: OLD_TRIM });
    for (const s of [-0.14, 0.14])
      b.add(cyl(0.085, 0.11, 0.34, 10), '#e08a5e', { p: [x + s, 6.0, F - 2.1], old: '#8f6f66' });
  }

  // Verandah: boards, posts, cast-iron lace and a striped bullnose roof.
  const VZ = F + 1.5;
  for (let i = 0; i < 30; i++)
    b.add(box(W / 30 - 0.012, 0.08, 1.75, 0.01), i % 2 ? '#d9a27c' : '#cf946e', {
      p: [-HALF + ((i + 0.5) * W) / 30, 0.56, F + 0.87],
      old: i % 3 ? '#8d7a78' : '#7b6a6c',
    });
  b.add(box(W, 0.5, 0.1, 0.02), TRIM, { p: [0, 0.28, VZ + 0.18], old: OLD_TRIM });
  for (let i = 0; i < 27; i++) {
    const x = -HALF - 0.05 + (i * (W + 0.1)) / 26;
    const c = i % 2 ? TRIM : DOOR;
    b.add(
      tube(
        [
          [x, 3.34, F + 0.05],
          [x, 3.18, F + 0.75],
          [x, 2.98, F + 1.4],
          [x, 2.72, F + 1.75],
        ],
        0.165,
        8,
        5,
      ),
      c,
      { old: i % 2 ? '#a99d98' : '#7c8583' },
    );
  }
  const posts = [-4, -2.35, -0.95, 0.95, 2.35, 4];
  for (const x of posts) {
    b.add(
      lathe(
        [
          [0.1, 0.6],
          [0.1, 0.72],
          [0.055, 0.8],
          [0.045, 1.7],
          [0.065, 1.75],
          [0.045, 1.8],
          [0.04, 2.5],
          [0.09, 2.62],
          [0.09, 2.72],
        ],
        12,
      ),
      TRIM,
      { p: [x, 0, VZ], old: OLD_TRIM },
    );
  }
  for (let i = 0; i < posts.length - 1; i++) {
    const x0 = posts[i];
    const x1 = posts[i + 1];
    const n = Math.round((x1 - x0) / 0.24);
    b.add(bar([x0, 2.66, VZ], [x1, 2.66, VZ], 0.03, 6), TRIM, { old: OLD_TRIM });
    b.add(bar([x0, 2.36, VZ], [x1, 2.36, VZ], 0.014, 5), TRIM, { old: OLD_TRIM });
    for (let k = 0; k < n; k++) {
      const x = x0 + ((k + 0.5) * (x1 - x0)) / n;
      b.add(new TorusGeometry(0.095, 0.014, 5, 14), TRIM, { p: [x, 2.51, VZ], old: OLD_TRIM });
      b.add(new TorusGeometry(0.04, 0.012, 5, 10), TRIM, { p: [x, 2.51, VZ], old: OLD_TRIM });
    }
    // Curled brackets either side of each post.
    for (const [x, s] of [
      [x0, 1],
      [x1, -1],
    ] as const) {
      b.add(
        tube(
          [
            [x, 1.95, VZ],
            [x + s * 0.06, 2.18, VZ],
            [x + s * 0.22, 2.33, VZ],
            [x + s * 0.42, 2.36, VZ],
          ],
          0.016,
          12,
          5,
        ),
        TRIM,
        { old: OLD_TRIM },
      );
      b.add(new TorusGeometry(0.065, 0.013, 5, 12), TRIM, {
        p: [x + s * 0.12, 2.27, VZ],
        old: OLD_TRIM,
      });
    }
    if (i !== 2) {
      b.add(bar([x0, 1.35, VZ], [x1, 1.35, VZ], 0.03, 6), TRIM, { old: OLD_TRIM });
      b.add(bar([x0, 0.74, VZ], [x1, 0.74, VZ], 0.018, 5), TRIM, { old: OLD_TRIM });
      for (let k = 1; k < n; k++) {
        const x = x0 + (k * (x1 - x0)) / n;
        b.add(bar([x, 0.74, VZ], [x, 1.35, VZ], 0.011, 4), TRIM, { old: OLD_TRIM });
        if (k % 2)
          b.add(new TorusGeometry(0.06, 0.01, 4, 10), TRIM, { p: [x, 1.06, VZ], old: OLD_TRIM });
      }
    }
  }
  for (let i = 0; i < 3; i++)
    b.add(box(1.8, 0.18, 0.4, 0.03), '#e6cbbb', {
      p: [0, 0.09 + i * 0.17, VZ + 0.95 - i * 0.28],
      old: '#9c8d8d',
    });

  // Door, fanlight, sash windows.
  b.add(box(1.3, 2.35, 0.1, 0.02), TRIM, { p: [0, 1.75, F + 0.03], old: OLD_TRIM });
  b.add(box(0.98, 1.95, 0.1, 0.02), DOOR, { p: [0, 1.58, F + 0.08], old: OLD_DARK });
  for (const [x, y, h] of [
    [-0.23, 2.05, 0.62],
    [0.23, 2.05, 0.62],
    [-0.23, 1.16, 0.7],
    [0.23, 1.16, 0.7],
  ])
    b.add(box(0.33, h, 0.05, 0.02), '#2aa6a6', { p: [x, y, F + 0.13], old: '#8d777b' });
  b.add(ball(0.045, 10), P.sun, { p: [0.4, 1.55, F + 0.2], old: '#8c7a66' });
  b.add(box(0.98, 0.24, 0.04, 0.01), '#ffd884', { p: [0, 2.74, F + 0.1], old: '#6d6673' });
  const windows = [-3.1, -1.75, 1.75, 3.1];
  for (const x of windows) {
    b.add(box(0.88, 1.62, 0.1, 0.02), TRIM, { p: [x, 1.98, F + 0.02], old: OLD_TRIM });
    b.add(box(1.02, 0.1, 0.24, 0.02), TRIM, { p: [x, 1.14, F + 0.1], old: OLD_TRIM });
    for (const y of [1.6, 2.36]) {
      b.add(box(0.7, 0.68, 0.04, 0.01), '#ffd58a', { p: [x, y, F + 0.065], old: '#5d5668' });
      b.add(box(0.7, 0.2, 0.045, 0.01), '#ffe9b9', { p: [x, y + 0.18, F + 0.067], old: '#6d6474' });
      b.add(box(0.035, 0.7, 0.05, 0.005), TRIM, { p: [x, y, F + 0.09], old: OLD_TRIM });
    }
    b.add(box(0.76, 0.07, 0.07, 0.01), TRIM, { p: [x, 1.98, F + 0.09], old: OLD_TRIM });
  }
  // Path, kerb and low garden wall.
  for (let i = 0; i < 4; i++)
    b.add(box(1.5, 0.07, 0.62, 0.03), '#f0d2bd', {
      p: [0, 0.03, VZ + 1.5 + i * 0.68],
      old: '#b3a09c',
      r: [0, 0.02 * i, 0],
    });
  group.add(b.mesh(paint));

  // ---- Things that follow the paint ----
  const followers: Follower[] = [];
  const follow = (x: number, mesh: Mesh | Group, pose: (t: number) => void) => {
    group.add(mesh);
    const start = 0;
    pose(start);
    followers.push({ x, mesh, t: start, v: 0, pose });
  };
  const r = rng(77);
  windows.forEach((wx, i) => {
    for (const s of [-1, 1]) {
      const g = new Bench(true);
      g.add(box(0.36, 1.6, 0.05, 0.015), DOOR, { p: [s * 0.18, 0, 0], old: '#77807f' });
      for (let k = 0; k < 9; k++)
        g.add(box(0.27, 0.035, 0.05, 0.01), '#35abab', {
          p: [s * 0.18, -0.62 + k * 0.155, 0.02],
          r: [0.5, 0, 0],
          old: '#8e9593',
        });
      const m = g.mesh(paintLocal(wx + s * 0.62, edge));
      m.position.set(wx + s * 0.45, 1.98, F + 0.1);
      const sag = [0.17, -0.1, 0.23, -0.15, 0.12, -0.2, 0.08, -0.26][i * 2 + (s > 0 ? 1 : 0)];
      const drop = i === 1 && s < 0 ? 0.2 : 0;
      follow(wx + s * 0.62, m, (t) => {
        m.rotation.set(0, s * -0.15 * (1 - t), sag * (1 - t));
        m.position.y = 1.98 - drop * (1 - t);
      });
    }
    // Window boxes: bare earth to flowers.
    const flowers = new Bench();
    for (let k = 0; k < 15; k++) {
      const x = -0.4 + (k / 14) * 0.8;
      const y = 0.14 + r() * 0.13;
      flowers.add(bar([x, 0, 0], [x + (r() - 0.5) * 0.07, y, 0.03 + r() * 0.05], 0.008, 4), P.leaf);
      flowers.add(ball(0.045 + r() * 0.022, 7), [P.sun, P.white, '#ff5d73', P.coral][k % 4], {
        p: [x + (r() - 0.5) * 0.07, y, 0.04 + r() * 0.05],
      });
      flowers.add(ball(0.05, 6), k % 2 ? '#5da05b' : P.leaf, {
        p: [x, 0.03, 0.03 + r() * 0.05],
        s: [1, 0.7, 1],
      });
    }
    const fm = flowers.mesh(mat);
    fm.position.set(wx, 1.26, F + 0.2);
    follow(wx, fm, (t) => fm.scale.set(1, Math.max(0.02, t), Math.max(0.02, t)));
  });
  // Garden: dry weeds shrink back and the beds fill.
  for (const x of [-3.5, -2.6, -1.7, 1.7, 2.6, 3.5]) {
    const weeds = new Bench();
    for (let k = 0; k < 16; k++) {
      const a = r() * 6.28;
      const h = 0.35 + r() * 0.6;
      weeds.add(
        tube(
          [
            [0, 0, 0],
            [Math.cos(a) * 0.12, h * 0.6, Math.sin(a) * 0.12],
            [Math.cos(a) * 0.34, h, Math.sin(a) * 0.3],
          ],
          0.012,
          5,
          3,
        ),
        k % 3 ? '#b79a63' : '#8f8354',
      );
    }
    const wm = weeds.mesh(mat);
    wm.position.set(x, 0, VZ + 0.6);
    follow(x, wm, (t) => wm.scale.setScalar(Math.max(0.02, 1 - t)));
    const bed = new Bench();
    for (let k = 0; k < 11; k++) {
      const a = r() * 6.28;
      const o = r() * 0.36;
      bed.add(ball(0.16 + r() * 0.09, 8), ['#5f9e5b', '#79b06a', '#478556'][k % 3], {
        p: [Math.cos(a) * o, 0.12 + r() * 0.12, Math.sin(a) * o * 0.7],
        fade: 0.4,
      });
      for (let j = 0; j < 3; j++)
        bed.add(ball(0.05, 6), [P.pink, P.white, P.sun, '#ff5d73'][(k + j) % 4], {
          p: [
            Math.cos(a) * o + (r() - 0.5) * 0.3,
            0.3 + r() * 0.13,
            Math.sin(a) * o * 0.7 + r() * 0.16,
          ],
        });
    }
    const bm = bed.mesh(mat);
    bm.position.set(x, 0, VZ + 0.62);
    follow(x + 0.12, bm, (t) => bm.scale.setScalar(Math.max(0.02, t)));
  }
  // The board over the steps hangs by one hook until its side is done.
  const signTex = label(1024, 256, (g, w, h) => {
    g.fillStyle = '#fff4e4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1b7577';
    g.lineWidth = 12;
    g.strokeRect(18, 18, w - 36, h - 36);
    type(g, 'BEAUTIFUL YOU', w / 2, h * 0.44, w * 0.86, 108, '#33123f');
    type(g, 'SINCE 1989', w / 2, h * 0.76, w * 0.4, 44, '#b8345a');
  });
  const sign = new Group();
  sign.add(new Bench().add(box(1.7, 0.44, 0.05, 0.02), P.white).mesh(mat));
  const face = new Mesh(plane(1.66, 0.41), ink({ map: signTex, rim: 0, side: DoubleSide }));
  face.position.z = 0.028;
  sign.add(face);
  const signPivot = new Group();
  signPivot.position.set(-0.75, 2.42, VZ + 0.12);
  sign.position.set(0.75, -0.26, 0);
  signPivot.add(sign);
  follow(0.35, signPivot, (t) => (signPivot.rotation.z = -0.42 * (1 - t)));

  // The roller doing the work.
  const roller = new Group();
  roller.add(
    new Bench()
      .add(cyl(0.1, 0.1, 0.62, 18), P.sun, { p: [0, 0, 0] })
      .add(cyl(0.035, 0.035, 0.72, 10), P.plum, {})
      .add(
        tube(
          [
            [0, 0.38, 0],
            [0.16, 0.4, 0.04],
            [0.18, 0.02, 0.1],
            [0.18, -0.3, 0.14],
          ],
          0.018,
          18,
          6,
        ),
        P.steel,
      )
      .add(bar([0.18, -0.28, 0.14], [0.52, -2.3, 0.75], 0.028, 8), P.wood)
      .add(cyl(0.04, 0.04, 0.3, 10), P.coral, { p: [0.21, -0.45, 0.19], r: [0.28, 0, 0.16] })
      .mesh(mat),
  );
  // Paint tin and dust sheet at the foot of the wall.
  roller.add(
    new Bench()
      .add(
        lathe(
          [
            [0.001, 0],
            [0.17, 0],
            [0.18, 0.02],
            [0.18, 0.32],
            [0.16, 0.33],
            [0.16, 0.27],
            [0.001, 0.27],
          ],
          20,
        ),
        P.white,
        { p: [0.95, -2.62, 0.7] },
      )
      .add(cyl(0.155, 0.155, 0.01, 20), WALL, { p: [0.95, -2.34, 0.7] })
      .add(box(0.3, 0.12, 0.004, 0.001), P.coral, { p: [0.95, -2.46, 0.885] })
      .mesh(mat),
  );
  group.add(roller);

  let value = 46;
  let shown = 46;
  let roll = 0;
  let sync: (n: number) => void = () => {};
  const xOf = (n: number) => lerp(-HALF - 0.9, HALF + 0.9, n / 100);

  return {
    group,
    frame: { w: 9.4, h: 7.0, centre: [0, 2.85, 1.5] },
    look: -1.25,
    rise: 0.05,
    hint: 'Drag the paint across',
    drag(dx) {
      value = clamp(value + dx * 0.16, 0, 100);
      sync(value);
    },
    update(f: Tick) {
      const before = shown;
      shown = damp(shown, value, 7, f.dt);
      edge.value = xOf(shown);
      const moved = Math.abs(shown - before) / Math.max(f.dt, 1e-3);
      roll += (shown - before) * 0.35;
      // The roller works up and down as it is pushed along.
      roller.position.set(
        edge.value + 0.12,
        2.68 + Math.sin(roll * 1.3) * 0.42 * smoothstep(0, 14, moved),
        F + 1.05,
      );
      roller.visible = shown > 1 && shown < 99.4;
      for (const w of followers) {
        const target = edge.value > w.x ? 1 : 0;
        w.v += ((target - w.t) * 130 - w.v * 13) * f.dt;
        w.t += w.v * f.dt;
        w.pose(w.t);
      }
    },
    controls: (ctx) => {
      sync = (n) => ctx.syncControl('beautiful-you', 'paint', n);
      return [
        {
          kind: 'range',
          id: 'paint',
          label: 'Fresh coat of paint',
          value,
          min: 0,
          max: 100,
          step: 1,
          format: (n) => `${Math.round(n)}% painted`,
          onChange: (n) => (value = n),
        },
      ];
    },
  };
}

/** Shutters swing in their own space, so each compares the paint edge with where it hangs. */
function paintLocal(x: number, edge: { value: number }): Material {
  const local = { x, edge };
  const m = ink({
    side: DoubleSide,
    uniforms: {
      uEdge: {
        get value() {
          return local.edge.value - local.x;
        },
      } as { value: number },
    },
    vertPars: 'attribute vec3 color2;varying vec3 vOld;',
    vert: 'vOld=color2;',
    fragPars: 'varying vec3 vOld;uniform float uEdge;',
    base: `float e=uEdge+(fbm(vec2(vL.x,vL.y*13.))-.5)*.5; base=mix(vOld*(.8+.3*fbm(vL.xy*vec2(9.,2.))),base,smoothstep(-.03,.03,e));`,
  });
  return m;
}
