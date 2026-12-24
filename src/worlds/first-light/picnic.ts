// Wishwreath: a beach picnic with a secret. From the family's side the big gift's tag says
// "Bought". Walk round to the recipient's side and the same tag is blank.
import {
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { clamp, damp, rng } from '../kit';
import {
  Bench,
  P,
  ball,
  bar,
  box,
  cyl,
  halos,
  label,
  lathe,
  loft,
  matrix,
  plane,
  tube,
  type,
  type V3,
} from './build';
import { ink } from './ink';
import type { Landmark, Tick } from './landmark';

/** Two loops and two tails. */
function bow(b: Bench, at: V3, size: number, colour: string, turn = 0): void {
  const by = matrix({ p: at, r: [0, turn, 0], s: size });
  for (const s of [-1, 1]) {
    b.add(
      tube(
        [
          [0, 0, 0],
          [s * 0.45, 0.42, 0.1],
          [s * 0.95, 0.4, 0],
          [s * 0.85, 0.08, -0.1],
          [0, 0, 0],
        ],
        0.1,
        22,
        6,
      ),
      colour,
      { s: [1, 1, 1.7] },
      by,
    );
    b.add(
      tube(
        [
          [0, 0, 0],
          [s * 0.4, 0.02, 0.35],
          [s * 0.7, -0.06, 0.8],
        ],
        0.075,
        10,
        5,
      ),
      colour,
      { s: [1, 0.7, 1] },
      by,
    );
  }
  b.add(ball(0.17, 10), colour, { s: [1, 0.8, 1] }, by);
}

function gift(
  b: Bench,
  p: V3,
  size: V3,
  paper: string,
  ribbon: string,
  turn: number,
  stripes?: string,
): void {
  const by = matrix({ p, r: [0, turn, 0] });
  const [w, h, d] = size;
  b.add(box(w, h, d, 0.025), paper, { p: [0, h / 2, 0], fade: 0.12 }, by);
  b.add(box(w + 0.03, h * 0.16, d + 0.03, 0.02), paper, { p: [0, h * 0.93, 0], fade: -0.1 }, by);
  if (stripes)
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1])
        b.add(
          box(0.035, h * 0.82, 0.006, 0.002),
          stripes,
          { p: [-w / 2 + ((i + 0.5) * w) / 5 + 0.03, h * 0.42, (s * d) / 2] },
          by,
        );
  b.add(box(w * 0.13, h + 0.012, d + 0.045, 0.01), ribbon, { p: [0, h / 2 + 0.006, 0] }, by);
  b.add(box(w + 0.045, h + 0.012, d * 0.13, 0.01), ribbon, { p: [0, h / 2 + 0.006, 0] }, by);
  const top = matrix({ p, r: [0, turn, 0] });
  const e = top.elements;
  bow(b, [e[12], p[1] + h + 0.04, e[14]], Math.min(w, d) * 0.42, ribbon, turn + 0.5);
}

export function buildPicnic(mat: Material): Landmark {
  const group = new Group();
  const b = new Bench();
  const r = rng(31);

  // ---- Gingham blanket, rucked by the sand under it ----
  const N = 15;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const x = (i - (N - 1) / 2) * 0.235;
      const z = (j - (N - 1) / 2) * 0.235;
      const a = i % 2;
      const c = j % 2;
      const colour = a && c ? '#c42f4c' : a || c ? '#ee8f93' : '#fff4e6';
      const y = 0.035 + 0.02 * Math.sin(x * 2.3 + 1) * Math.cos(z * 1.9);
      b.add(box(0.237, 0.022, 0.237, 0.004), colour, {
        p: [x, y, z],
        r: [0.04 * Math.cos(x * 2.3), 0, 0.04 * Math.sin(z * 2)],
      });
    }
  for (let i = 0; i < 30; i++)
    for (const s of [-1, 1])
      b.add(
        bar(
          [-1.72 + i * 0.119, 0.03, s * 1.76],
          [-1.72 + i * 0.119 + (r() - 0.5) * 0.04, 0.02, s * 1.87],
          0.008,
          3,
        ),
        P.cream,
      );

  // ---- Gifts ----
  gift(b, [0, 0.05, 0], [0.95, 0.72, 0.8], '#34307a', P.sun, 0, '#4a46a0');
  gift(b, [-0.95, 0.05, 0.42], [0.52, 0.34, 0.52], P.coral, P.white, 0.4);
  gift(b, [-0.86, 0.05, -0.5], [0.46, 0.58, 0.4], P.mint, P.red, -0.25, '#7fc3a5');
  gift(b, [0.9, 0.05, -0.52], [0.62, 0.26, 0.5], P.pink, P.plum, 0.22);
  // A flat round tin.
  b.add(
    lathe(
      [
        [0.001, 0],
        [0.27, 0],
        [0.28, 0.02],
        [0.28, 0.14],
        [0.3, 0.15],
        [0.3, 0.22],
        [0.27, 0.24],
        [0.001, 0.24],
      ],
      30,
    ),
    P.teal,
    { p: [0.98, 0.05, 0.5] },
  );
  bow(b, [0.98, 0.3, 0.5], 0.19, P.sun, 0.9);

  // ---- Lunch ----
  const basket = matrix({ p: [1.02, 0.05, -1.22], r: [0, 0.5, 0] });
  b.add(
    loft(
      [
        { y: 0, rx: 0.33, rz: 0.22, sq: 0.6 },
        { y: 0.3, rx: 0.38, rz: 0.27, sq: 0.6 },
      ],
      22,
    ),
    '#c98a50',
    { fade: 0.25 },
    basket,
  );
  for (let i = 0; i < 5; i++)
    b.add(
      loft(
        [
          { y: 0.03 + i * 0.058, rx: 0.338 + i * 0.011, rz: 0.228 + i * 0.011, sq: 0.6 },
          { y: 0.05 + i * 0.058, rx: 0.345 + i * 0.011, rz: 0.235 + i * 0.011, sq: 0.6 },
        ],
        22,
      ),
      i % 2 ? '#dda566' : '#b77a45',
      {},
      basket,
    );
  b.add(
    tube(
      [
        [-0.34, 0.28, 0],
        [-0.24, 0.58, 0],
        [0, 0.68, 0],
        [0.24, 0.58, 0],
        [0.34, 0.28, 0],
      ],
      0.022,
      20,
      7,
    ),
    '#b77a45',
    {},
    basket,
  );
  b.add(cyl(0.05, 0.05, 0.4, 12), '#e9b873', { p: [0.06, 0.4, 0.02], r: [0.5, 0, -0.5] }, basket);
  b.add(
    box(0.44, 0.03, 0.3, 0.01),
    P.white,
    { p: [-0.1, 0.32, 0.04], r: [0.1, 0.2, 0.12] },
    basket,
  );
  // Flask, mugs, watermelon.
  b.add(
    lathe(
      [
        [0.001, 0],
        [0.085, 0],
        [0.085, 0.32],
        [0.06, 0.36],
        [0.06, 0.38],
        [0.07, 0.38],
        [0.07, 0.47],
        [0.001, 0.48],
      ],
      20,
    ),
    P.red,
    { p: [-0.35, 0.05, 1.2] },
  );
  b.add(cyl(0.088, 0.088, 0.045, 20), P.white, { p: [-0.35, 0.2, 1.2] });
  const mug = (x: number, z: number, c: string) => {
    b.add(
      lathe(
        [
          [0.001, 0],
          [0.058, 0],
          [0.064, 0.02],
          [0.066, 0.13],
          [0.06, 0.13],
          [0.056, 0.03],
          [0.001, 0.03],
        ],
        18,
      ),
      c,
      { p: [x, 0.05, z] },
    );
    b.add(new TorusGeometry(0.036, 0.01, 6, 14), c, { p: [x + 0.075, 0.12, z] });
    b.add(cyl(0.057, 0.057, 0.004, 16), '#6b3a34', { p: [x, 0.15, z] });
  };
  // The family has three mugs out. Across the blanket there is one, and one cushion.
  mug(-0.08, 1.28, P.white);
  mug(0.14, 1.12, P.sun);
  mug(0.33, 1.32, P.mint);
  mug(-0.32, -1.3, P.coral);
  for (let i = 0; i < 3; i++) {
    const by = matrix({ p: [-1.15 + i * 0.16, 0.06, 1.2 + i * 0.05], r: [0, 0.3 + i * 0.4, 0.1] });
    b.add(
      new CylinderGeometry(0.19, 0.19, 0.045, 14, 1, false, 0, Math.PI),
      '#4f8f52',
      { r: [Math.PI / 2, 0, 0], p: [0, 0, 0] },
      by,
    );
    b.add(
      new CylinderGeometry(0.165, 0.165, 0.05, 14, 1, false, 0, Math.PI),
      '#ff6070',
      { r: [Math.PI / 2, 0, 0], p: [0, 0.004, 0] },
      by,
    );
  }
  // Cushions: three on the family's side, one opposite.
  const cushion = (x: number, z: number, c: string, turn: number) =>
    b.add(
      loft(
        [
          { y: 0, rx: 0.2, sq: 0.55 },
          { y: 0.05, rx: 0.32, sq: 0.45 },
          { y: 0.11, rx: 0.33, sq: 0.45 },
          { y: 0.17, rx: 0.2, sq: 0.55 },
          { y: 0.185, rx: 0.02 },
        ],
        24,
      ),
      c,
      { p: [x, 0.04, z], r: [0.05, turn, 0.05] },
    );
  cushion(-1.35, 2.35, P.sun, 0.3);
  cushion(0.1, 2.55, P.teal, -0.2);
  cushion(1.4, 2.3, P.coral, 0.5);
  cushion(0.1, -2.35, P.white, 0.15);

  // ---- Driftwood posts, with the lights strung corner to corner ----
  const tops: V3[] = [
    [-2.35, 2.75, -2.0],
    [2.35, 2.95, -2.0],
    [2.35, 2.7, 2.0],
    [-2.35, 2.9, 2.0],
  ];
  tops.forEach(([x, y, z], i) => {
    const kink = (r() - 0.5) * 0.2;
    b.add(
      tube(
        [
          [x, -0.3, z],
          [x + kink, y * 0.45, z - kink],
          [x, y + 0.12, z],
        ],
        0.055,
        14,
        8,
      ),
      i % 2 ? '#c39a8a' : '#b48b80',
      { fade: 0.25 },
    );
    b.add(
      tube(
        [
          [x + kink * 0.7, y * 0.7, z],
          [x + 0.2, y * 0.82, z + 0.12],
          [x + 0.26, y * 0.95, z + 0.16],
        ],
        0.022,
        8,
        5,
      ),
      '#b48b80',
    );
    for (let k = 0; k < 4; k++)
      b.add(
        loft(
          [
            { y: -0.1, rx: 0.14 },
            { y: 0.04, rx: 0.12 },
            { y: 0.09, rx: 0.02 },
          ],
          7,
        ),
        '#c9b1b3',
        {
          p: [x + Math.cos(k * 1.6 + i) * 0.17, 0.03, z + Math.sin(k * 1.6 + i) * 0.17],
          r: [0, k, 0],
        },
      );
  });
  const spots: { p: V3; size: number; colour: string }[] = [];
  const string = (a: V3, c: V3, sag: number, phase: number) => {
    const mid: V3 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - sag, (a[2] + c[2]) / 2];
    b.add(tube([a, mid, c], 0.011, 26, 4), P.plum);
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      const k = 4 * t * (1 - t);
      const p: V3 = [
        a[0] + (c[0] - a[0]) * t,
        a[1] + (c[1] - a[1]) * t - sag * k - 0.09,
        a[2] + (c[2] - a[2]) * t,
      ];
      const colour = ['#ffd987', '#ff9c7d', '#fff0c2', '#ffbd73'][(i + phase) % 4];
      b.add(cyl(0.018, 0.022, 0.05, 7), P.plum, { p: [p[0], p[1] + 0.07, p[2]] });
      b.add(
        loft(
          [
            { y: -0.055, rx: 0.012 },
            { y: -0.02, rx: 0.046 },
            { y: 0.02, rx: 0.044 },
            { y: 0.055, rx: 0.018 },
          ],
          10,
        ),
        colour,
        { p, emit: 1 },
      );
      spots.push({ p, size: 0.34, colour: '#a8642c' });
    }
  };
  string(tops[0], tops[1], 0.45, 0);
  string(tops[1], tops[2], 0.4, 1);
  string(tops[2], tops[3], 0.5, 2);
  string(tops[3], tops[0], 0.4, 3);
  string(tops[0], tops[2], 0.55, 1);

  // A wreath of fynbos on the near post: the one nod to the name.
  const wreath = matrix({ p: [-2.35, 1.75, 2.12] });
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 6.283;
    b.add(
      loft(
        [
          { y: 0, rx: 0.012 },
          { y: 0.09, rx: 0.035, rz: 0.014 },
          { y: 0.19, rx: 0.003 },
        ],
        5,
      ),
      ['#4f8f52', '#76a867', '#3a7560'][i % 3],
      {
        p: [Math.cos(a) * 0.29, Math.sin(a) * 0.29, r() * 0.06],
        r: [r() * 0.7 - 0.35, r(), a + (i % 2 ? 0.5 : -1.1)],
      },
      wreath,
    );
    if (i % 4 === 0)
      b.add(
        ball(0.032, 7),
        i % 8 ? P.red : P.pink,
        { p: [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.08] },
        wreath,
      );
  }
  b.add(new TorusGeometry(0.29, 0.035, 6, 30), '#6d4b45', {}, wreath);
  bow(b, [-2.35, 1.43, 2.22], 0.13, P.red);

  group.add(b.mesh(mat));
  const glow = { value: 0.9 };
  group.add(halos(spots, glow));

  // ---- The tag: one side for them, one side for you ----
  const tag = new Group();
  tag.position.set(0.16, 1.24, 0);
  const W = 1.02;
  const H = 0.6;
  const card = (written: boolean) =>
    label(768, 452, (g, w, h) => {
      g.fillStyle = '#fff6e6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#e9cfb8';
      for (let i = 0; i < 260; i++) g.fillRect(r() * w, r() * h, 3, 2);
      g.strokeStyle = '#d93a45';
      g.lineWidth = 9;
      g.strokeRect(26, 26, w - 52, h - 52);
      if (written) {
        type(g, 'BOUGHT', w * 0.5, h * 0.44, w * 0.76, 150, '#d93a45');
        g.font = '700 46px "Atkinson Hyperlegible Next", sans-serif';
        g.fillStyle = '#33123f';
        g.fillText("Don't tell Mum", w * 0.5, h * 0.74);
      }
    });
  tag.add(
    new Bench()
      .add(box(W, H, 0.022, 0.01), P.white)
      .add(new TorusGeometry(0.035, 0.012, 6, 16), P.brass, { p: [-W / 2 + 0.09, 0, 0] })
      .add(
        tube(
          [
            [-W / 2 + 0.09, 0, 0.01],
            [-W / 2 - 0.08, -0.12, 0.05],
            [-0.42, -0.36, 0.04],
            [-0.16, -0.43, 0],
          ],
          0.009,
          18,
          4,
        ),
        P.red,
      )
      .mesh(mat),
  );
  const faceGeo: BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const g = plane(W * 0.985, H * 0.975);
    faceGeo.push(g);
    const m = new Mesh(g, ink({ map: card(s > 0), rim: 0, side: DoubleSide, glow: 0.62 }));
    m.position.z = s * 0.0125;
    if (s < 0) m.rotation.y = Math.PI;
    tag.add(m);
  }
  group.add(tag);

  let side = 0; // whole half-turns
  let turn = 0;
  let v = 0;
  let drag = 0;
  let sway = 0;
  let last = 0;

  return {
    group,
    frame: { w: 5.7, h: 3.9, centre: [0, 1.3, 0] },
    look: -0.45,
    rise: 0.15,
    hint: 'Read the tag, then switch',
    orbit: () => turn,
    drag(dx) {
      drag -= dx * 0.007;
      v -= dx * 0.02;
    },
    update(f: Tick) {
      const target = side * Math.PI + drag;
      v += ((target - turn) * 26 - v * 8.4) * f.dt;
      turn += v * f.dt;
      // The tag swings behind the movement, then hangs still facing whoever is reading it.
      sway += ((last - turn) * 40 - sway * 5 - tag.rotation.y * 60) * f.dt;
      last = turn;
      tag.rotation.y = clamp(tag.rotation.y + sway * f.dt, -0.5, 0.5);
      tag.rotation.z = (f.reduced ? 0 : Math.sin(f.time * 1.4) * 0.025) + sway * 0.02 - 0.06;
      glow.value = damp(glow.value, 0.4 + 0.15 * f.focus, 3, f.dt);
    },
    controls: (ctx) => [
      {
        kind: 'button',
        id: 'side',
        label: 'Switch sides',
        onPress: () => {
          side = Math.round((side * Math.PI + drag) / Math.PI) + 1;
          drag = 0;
          ctx.announce(
            side % 2
              ? "The recipient's side: the tag is blank."
              : 'The family\'s side: the tag says "Bought".',
          );
        },
      },
    ],
  };
}
