// The room itself: a cutaway box with two walls, everything that never moves, and the plinth.
// Metres. x runs left to right, z back to front; the back wall is z = -2, the left wall x = -2.4.
import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShaderMaterial,
  Path,
  Vector3,
  type Material,
} from 'three';
import { canvasTexture, rng, uNoise } from '../kit';
import {
  ball,
  box,
  Build,
  cbox,
  cyl,
  extrude,
  lathe,
  leaf,
  NOISE,
  PAT,
  ring,
  roundRect,
  sheet,
  tube,
  type Look,
  type Shared,
} from './build';

const OAK = ['#a8713f', '#9c6636', '#b57c47', '#93602f', '#ab7440'];
const WALNUT = '#5a3823';
const STEEL: Look = { c: '#23282a', r: 0.42, m: 0.7 };
const BRASS: Look = { c: '#c08a3e', r: 0.3, m: 0.95 };
const GREEN_WALL = '#6b8779';
const PANEL = '#315c52';

/** Where the lamp hangs. The room's only shadow-casting light sits inside it. */
export const LAMP = new Vector3(0.66, 2.2, 0.3);
export const MONITOR = new Vector3(-1.3, 1.12, -1.62);

function shell(b: Build): void {
  const rand = rng(7);
  // Floorboards, staggered, each with its own tone.
  for (let i = 0; i < 20; i++) {
    let x = -2.4;
    const z = -1.9 + i * 0.2;
    while (x < 2.4) {
      const len = Math.min(2.4 - x, 0.9 + rand() * 1.5);
      b.add(
        cbox(len - 0.006, 0.04, 0.194, 0.005, 1),
        { c: OAK[Math.floor(rand() * 5)], r: 0.42, p: PAT.woodX },
        x + len / 2,
        -0.02 - rand() * 0.002,
        z,
      );
      x += len;
    }
  }
  // The cut edge shows how the floor is made.
  b.add(cbox(4.8, 0.05, 4, 0.004, 1), { c: '#7d5a3a', r: 0.8, p: PAT.woodX }, 0, -0.066, 0);
  for (let i = 0; i < 12; i++)
    b.add(
      cbox(0.09, 0.16, 3.98, 0.006, 1),
      { c: '#8d6844', r: 0.85, p: PAT.woodZ },
      -2.33 + i * 0.424,
      -0.17,
      0,
    );
  b.add(cbox(4.78, 0.13, 3.9, 0.004, 1), { c: '#171c1b', r: 0.95 }, 0, -0.18, 0);
  // Plinth: dark walnut with a brass line and a name plate.
  b.add(cbox(5.3, 0.1, 4.5, 0.03, 3), { c: '#5b3822', r: 0.32, p: PAT.woodX }, 0, -0.3, 0);
  b.add(cbox(5.22, 0.018, 4.42, 0.006, 1), BRASS, 0, -0.358, 0);
  b.add(cbox(5.44, 0.2, 4.64, 0.05, 4), { c: '#523220', r: 0.3, p: PAT.woodX }, 0, -0.468, 0);
  b.add(
    cbox(1.24, 0.13, 0.016, 0.006, 1),
    { c: '#dba650', r: 0.42, m: 0.35, e: 0.1 },
    1.55,
    -0.468,
    2.325,
  );
  b.text('SAVE POINT', 0.0125, 0.012, { c: '#1b120b', r: 0.6 }, 1.55, -0.5, 2.332);
  for (const x of [-0.57, 0.57]) b.add(ball(0.009, 10, 8), BRASS, 1.55 + x, -0.468, 2.333);

  // Walls. The back one is built around the window.
  const wall = (w: number, h: number, x: number, y: number) =>
    b.add(
      cbox(w, h, 0.12, 0.003, 1),
      { c: GREEN_WALL, r: 0.92, p: PAT.plaster },
      x,
      y + h / 2,
      -2.06,
    );
  const [wx, ww, wy, wh] = [1.05, 1.36, 1.02, 1.12];
  wall(wx - ww / 2 + 2.52, 2.5, (wx - ww / 2 - 2.52) / 2, 0);
  wall(2.4 - wx - ww / 2, 2.5, (2.4 + wx + ww / 2) / 2, 0);
  wall(ww, wy, wx, 0);
  wall(ww, 2.5 - wy - wh, wx, wy + wh);
  b.add(cbox(0.12, 2.5, 4, 0.003, 1), { c: GREEN_WALL, r: 0.92, p: PAT.plaster }, -2.46, 1.25, 0);
  const cap: Look = { c: '#9b6a3c', r: 0.5, p: PAT.woodX };
  b.add(cbox(4.96, 0.035, 0.15, 0.008, 2), cap, -0.04, 2.517, -2.06);
  b.add(cbox(0.15, 0.035, 3.94, 0.008, 2), { ...cap, p: PAT.woodZ }, -2.46, 2.517, 0.03);
  // The open ends of the walls, trimmed like a cut model.
  b.add(cbox(0.02, 2.5, 0.13, 0.004, 1), { ...cap, p: PAT.woodY }, 2.406, 1.25, -2.06);
  b.add(cbox(0.13, 2.5, 0.02, 0.004, 1), { ...cap, p: PAT.woodY }, -2.46, 1.25, 2.006);

  // Tongue and groove below, rail and skirting.
  const board: Look = { c: PANEL, r: 0.55, p: PAT.woodY };
  for (let i = 0; i < 40; i++)
    b.add(cbox(0.116, 0.86, 0.022, 0.006, 1), board, -2.34 + i * 0.12, 0.47, -1.99);
  for (let i = 0; i < 26; i++)
    b.add(cbox(0.022, 0.86, 0.116, 0.006, 1), board, -2.39, 0.47, -1.94 + i * 0.12);
  const rail: Look = { c: '#1c3833', r: 0.45 };
  b.add(cbox(4.8, 0.035, 0.05, 0.01, 2), rail, 0, 0.915, -1.98);
  b.add(cbox(0.05, 0.035, 3.06, 0.01, 2), rail, -2.38, 0.915, -0.45);
  b.add(cbox(4.8, 0.09, 0.03, 0.008, 2), rail, 0, 0.045, -1.972);
  b.add(cbox(0.03, 0.09, 3.06, 0.008, 2), rail, -2.372, 0.045, -0.45);

  // Window: deep oak sill, frame and glazing bars.
  const frame: Look = { c: '#d9cdb4', r: 0.5, p: PAT.woodX };
  const frameY: Look = { ...frame, p: PAT.woodY };
  b.add(cbox(ww + 0.12, 0.07, 0.09, 0.01, 2), frame, wx, wy + wh + 0.02, -1.98);
  for (const s of [-1, 1])
    b.add(cbox(0.07, wh, 0.09, 0.01, 2), frameY, wx + s * (ww / 2 + 0.02), wy + wh / 2, -1.98);
  b.add(cbox(0.032, wh, 0.05, 0.008, 2), frameY, wx, wy + wh / 2, -2.03);
  b.add(cbox(ww, 0.032, 0.05, 0.008, 2), frame, wx, wy + wh * 0.62, -2.03);
  b.add(
    cbox(ww + 0.22, 0.045, 0.3, 0.012, 2),
    { c: '#a87443', r: 0.4, p: PAT.woodX },
    wx,
    wy - 0.012,
    -1.93,
  );
  b.add(ball(0.014, 12, 8), BRASS, wx + 0.05, wy + 0.42, -1.995);
  // Curtains on a brass rod.
  b.add(
    cyl(0.011, 0.011, 2.0, 0.002, 12),
    BRASS,
    wx + 1.0,
    wy + wh + 0.13,
    -1.9,
    0,
    0,
    Math.PI / 2,
  );
  for (const s of [-1, 1]) {
    b.add(ball(0.024, 14, 10), BRASS, wx + s * 1.0, wy + wh + 0.13, -1.9);
    b.add(
      sheet(64, 14, (u, v, o) => {
        const tie = 1 - 0.42 * Math.exp(-Math.pow((v - 0.36) * 4.2, 2));
        const pleat = Math.sin(u * Math.PI * 15) * 0.026 * (0.6 + 0.4 * tie);
        o.set(s * (0.98 - (u * 0.42 * tie + (1 - tie) * 0.03)), v * 1.42, pleat);
      }),
      { c: '#b8572f', r: 0.95, p: PAT.cloth, shade: (_x, y) => 0.8 + y * 0.16 },
      wx,
      wy + wh + 0.115 - 1.42,
      -1.9,
    );
    b.add(
      ring(0.105, 0.008, 24, 8),
      BRASS,
      wx + s * 0.86,
      1.35,
      -1.9,
      Math.PI / 2.1,
      0,
      0,
      [1, 0.42, 1],
    );
  }

  // Door, with a mat that has seen some weather.
  b.at(
    -2.4,
    0,
    1.52,
    (d) => {
      const paint: Look = { c: '#8f4a2a', r: 0.5, p: PAT.woodY };
      d.add(box(0.82, 2.02, 0.05, 0.008), paint, 0, 0, 0.012);
      for (const [y, h] of [
        [0.16, 0.62],
        [0.92, 0.96],
      ])
        for (const x of [-0.19, 0.19]) {
          d.add(box(0.3, h, 0.02, 0.008), { ...paint, c: '#7b3d21' }, x, y, 0.034);
          d.add(box(0.23, h - 0.07, 0.018, 0.008), { ...paint, c: '#96502e' }, x, y + 0.035, 0.044);
        }
      const trim: Look = { c: '#1c3833', r: 0.45, p: PAT.woodY };
      for (const x of [-0.445, 0.445]) d.add(box(0.07, 2.1, 0.08, 0.01), trim, x, 0, 0.012);
      d.add(box(0.96, 0.08, 0.09, 0.01), trim, 0, 2.05, 0.012);
      d.add(cyl(0.026, 0.026, 0.014, 0.003, 20), BRASS, 0.33, 0.98, 0.04, Math.PI / 2);
      d.add(cyl(0.01, 0.01, 0.05, 0.002, 12), BRASS, 0.33, 0.98, 0.045, Math.PI / 2);
      d.add(ball(0.027, 18, 12), BRASS, 0.33, 0.98, 0.1);
      // Light switch and its plate.
      d.add(cbox(0.075, 0.115, 0.012, 0.006, 2), { c: '#e2d8c2', r: 0.4 }, 0.6, 1.2, 0.012);
      d.add(cbox(0.022, 0.04, 0.02, 0.005, 2), { c: '#f1e9d6', r: 0.35 }, 0.6, 1.205, 0.02, -0.25);
    },
    Math.PI / 2,
  );
  b.add(
    box(0.5, 0.018, 0.78, 0.006),
    {
      c: '#8b6b42',
      r: 1,
      p: PAT.knit,
      paint: (_x, _y, z) => (Math.abs(z) > 0.34 ? '#3a2a1c' : null),
    },
    -2.05,
    0,
    1.5,
  );

  // Fairy lights along the back wall.
  const bulbs = 22;
  const wire: [number, number, number][] = [];
  for (let i = 0; i <= bulbs; i++) {
    const t = i / bulbs;
    const sag = Math.abs(Math.sin(t * Math.PI * 4)) * 0.1;
    wire.push([-2.34 + t * 4.7, 2.42 - sag, -1.975]);
  }
  b.add(tube(wire, 0.0035, 140, 5), { c: '#1a1f1c', r: 0.7 });
  wire.forEach(([x, y, z]) => {
    b.add(cyl(0.006, 0.007, 0.016, 0.001, 8), { c: '#1a1f1c', r: 0.6 }, x, y - 0.018, z);
    b.add(ball(0.011, 10, 8), { c: '#ffc779', e: 3.4 }, x, y - 0.026, z, 0, 0, 0, [1, 1.35, 1]);
  });
}

function rug(b: Build): void {
  // One small block per tuft row, so the pattern is woven pixel by pixel.
  const [W, H, s] = [58, 40, 0.044];
  const cols = { o: '#a83f27', c: '#d9b06a', d: '#2c4a45', k: '#3b1d18', l: '#e4d3ae' };
  const at = (i: number, j: number): string => {
    const x = Math.min(i, W - 1 - i);
    const y = Math.min(j, H - 1 - j);
    const e = Math.min(x, y);
    if (e === 0) return cols.k;
    if (e === 1 || e === 6) return cols.c;
    if (e < 6) return Math.floor((i + j) / 2) % 3 === 0 && e > 2 && e < 5 ? cols.l : cols.d;
    const u = Math.abs(((i - 1) % 14) - 6.5);
    const v = Math.abs(((j + 1) % 14) - 6.5);
    const d = u + v;
    if (d < 2) return cols.l;
    if (d < 4) return cols.d;
    if (d < 5) return cols.c;
    if (d > 11) return cols.k;
    return d > 9 && d < 10 ? cols.c : cols.o;
  };
  b.at(
    0.2,
    0,
    0.42,
    (r) => {
      r.add(box(W * s, 0.012, H * s, 0.004, 1), { c: '#3b1d18', r: 1 });
      const g = new PlaneGeometry(W * s, H * s, W, H).rotateX(-Math.PI / 2);
      r.add(
        g,
        {
          c: '#ffffff',
          r: 1,
          p: PAT.knit,
          paint: (x, _y, z) => at(Math.floor(x / s + W / 2), Math.floor(z / s + H / 2)),
        },
        0,
        0.0135,
        0,
      );
      const rand = rng(3);
      for (const side of [-1, 1])
        for (let i = 0; i < 80; i++) {
          const z = (i / 79 - 0.5) * (H * s - 0.03);
          const l = 0.05 + rand() * 0.02;
          r.add(
            cbox(l, 0.006, 0.008, 0.002, 1),
            { c: '#d8c49a', r: 1 },
            side * ((W * s) / 2 + l / 2),
            0.004,
            z,
            0,
            (rand() - 0.5) * 0.5,
          );
        }
    },
    0.06,
  );
}

function desk(b: Build): void {
  const top: Look = { c: WALNUT, r: 0.36, p: PAT.woodX };
  b.add(box(2.2, 0.04, 0.68, 0.012, 3), top, -1.28, 0.72, -1.63);
  b.add(box(0.64, 0.04, 1.12, 0.012, 3), { ...top, p: PAT.woodZ }, -2.06, 0.72, -0.75);
  for (const [x, z] of [
    [-0.24, -1.35],
    [-0.24, -1.92],
    [-1.8, -0.25],
    [-2.32, -0.25],
  ])
    b.add(cyl(0.02, 0.014, 0.72, 0.003, 14), STEEL, x, 0, z);
  // Drawer unit.
  b.at(-2.06, 0, -0.62, (d) => {
    d.add(box(0.5, 0.66, 0.44, 0.012), { c: '#274641', r: 0.5 }, 0, 0.04, 0);
    for (let i = 0; i < 3; i++) {
      d.add(box(0.02, 0.19, 0.4, 0.008), { c: '#305650', r: 0.45 }, 0.252, 0.06 + i * 0.21, 0);
      d.add(cyl(0.007, 0.007, 0.12, 0.002, 10), BRASS, 0.277, 0.2 + i * 0.21, -0.06, Math.PI / 2);
    }
  });
  // Tower PC, quietly on.
  b.at(-0.5, 0, -1.66, (d) => {
    d.add(box(0.2, 0.44, 0.44, 0.014, 3), { c: '#1b2223', r: 0.35, m: 0.4 }, 0, 0.02, 0);
    for (let i = 0; i < 9; i++)
      d.add(
        cbox(0.15, 0.006, 0.006, 0.002, 1),
        { c: '#0c1011', r: 0.6 },
        0,
        0.1 + i * 0.022,
        0.221,
      );
    d.add(cbox(0.15, 0.004, 0.004, 0.001, 1), { c: '#ffb765', e: 2.2 }, 0, 0.36, 0.221);
    d.add(cyl(0.011, 0.011, 0.006, 0.002, 16), BRASS, 0.05, 0.4, 0.219, Math.PI / 2);
  });

  // Monitor: a thin bezel, a chunky honest stand.
  b.at(MONITOR.x, 0.76, MONITOR.z, (d) => {
    d.add(cyl(0.12, 0.125, 0.014, 0.004, 40), STEEL, 0, 0, -0.03, 0, 0, 0, [1.25, 1, 0.85]);
    d.add(box(0.05, 0.26, 0.022, 0.006), STEEL, 0, 0.01, -0.055, -0.06);
    d.add(cbox(0.7, 0.44, 0.03, 0.012, 3), { c: '#171c1d', r: 0.4 }, 0, 0.36, -0.012);
    d.add(cbox(0.34, 0.22, 0.05, 0.02, 3), { c: '#1c2324', r: 0.5 }, 0, 0.33, -0.04);
    d.add(cbox(0.06, 0.003, 0.004, 0.001, 1), { c: '#ffb765', e: 1.6 }, 0, 0.147, 0.004);
  });
  // Mouse on its mat.
  b.add(
    box(0.62, 0.005, 0.3, 0.002, 1),
    { c: '#1f3a36', r: 0.95, p: PAT.cloth },
    -1.2,
    0.76,
    -1.45,
  );
  b.add(
    ball(0.03, 20, 14),
    { c: '#e6dcc6', r: 0.35 },
    -0.98,
    0.765,
    -1.44,
    0,
    0.1,
    0,
    [1, 0.75, 1.75],
  );
  b.add(cbox(0.005, 0.01, 0.014, 0.002, 1), { c: '#2a2f2e', r: 0.7 }, -0.98, 0.787, -1.462);

  // Mug, coaster, tea gone the right colour.
  b.at(
    -1.72,
    0.76,
    -1.45,
    (d) => {
      d.add(cyl(0.062, 0.062, 0.008, 0.002, 28), { c: '#b98952', r: 0.9, p: PAT.woodX });
      d.add(
        lathe(
          [
            [0, 0.009],
            [0.03, 0.009],
            [0.037, 0.014],
            [0.041, 0.03],
            [0.041, 0.09],
            [0.0425, 0.096],
            [0.04, 0.099],
            [0.037, 0.096],
            [0.036, 0.03],
            [0, 0.02],
          ],
          36,
        ),
        {
          c: '#e7dcc4',
          r: 0.3,
          paint: (_x, y) => (y > 0.03 && y < 0.046 ? '#b8452a' : null),
        },
      );
      d.add(cyl(0.0365, 0.0365, 0.002, 0.0002, 28), { c: '#6d3413', r: 0.12 }, 0, 0.084, 0);
      d.add(
        ring(0.024, 0.0055, 20, 8, Math.PI),
        { c: '#e7dcc4', r: 0.3 },
        0.04,
        0.055,
        0,
        0,
        0,
        -Math.PI / 2,
      );
    },
    -0.7,
  );
  // Notebook, pen, sticky notes.
  b.at(
    -1.98,
    0.76,
    -1.55,
    (d) => {
      d.add(box(0.16, 0.014, 0.22, 0.004), { c: '#b8452a', r: 0.7, p: PAT.leather });
      d.add(box(0.152, 0.01, 0.212, 0.002, 1), { c: '#eee5d0', r: 0.9 }, 0.003, 0.002, 0);
      d.add(cbox(0.006, 0.016, 0.222, 0.002, 1), { c: '#1f2d2b', r: 0.8 }, 0.06, 0.008, 0);
      d.add(
        cyl(0.005, 0.005, 0.14, 0.002, 10),
        { c: '#1c2425', r: 0.3 },
        -0.02,
        0.02,
        0.06,
        Math.PI / 2,
        0.5,
        0,
      );
    },
    0.35,
  );
  // Headphones on a stand.
  b.at(
    -0.62,
    0.76,
    -1.78,
    (d) => {
      d.add(cyl(0.05, 0.055, 0.012, 0.003, 28), { c: WALNUT, r: 0.4, p: PAT.woodX });
      d.add(cyl(0.008, 0.008, 0.24, 0.002, 12), BRASS, 0, 0.01, 0);
      d.add(
        ring(0.078, 0.009, 32, 10, Math.PI),
        { c: '#2a2220', r: 0.7, p: PAT.leather },
        0,
        0.19,
        0,
      );
      for (const s of [-1, 1]) {
        d.add(
          cyl(0.036, 0.036, 0.03, 0.01, 24),
          { c: '#e0d5bd', r: 0.4 },
          s * 0.095,
          0.17,
          0,
          0,
          0,
          (s * Math.PI) / 2,
        );
        d.add(
          ring(0.027, 0.012, 24, 10),
          { c: '#2a2220', r: 0.8, p: PAT.leather },
          s * 0.068,
          0.17,
          0,
          0,
          Math.PI / 2,
          0,
        );
      }
    },
    0.5,
  );
  // Cables: monitor to PC, PC to the wall, the lot to a power strip.
  const cable: Look = { c: '#14181a', r: 0.6 };
  b.add(
    tube(
      [
        [-1.3, 1.0, -1.7],
        [-1.24, 0.86, -1.84],
        [-1.02, 0.74, -1.95],
        [-0.78, 0.42, -1.92],
        [-0.55, 0.3, -1.88],
      ],
      0.006,
      40,
    ),
    cable,
  );
  b.add(
    tube(
      [
        [-1.33, 1.0, -1.7],
        [-1.42, 0.8, -1.88],
        [-1.4, 0.4, -1.94],
        [-1.2, 0.05, -1.86],
        [-1.05, 0.03, -1.78],
      ],
      0.005,
      40,
    ),
    cable,
  );
  b.add(
    tube(
      [
        [-0.5, 0.12, -1.88],
        [-0.62, 0.03, -1.93],
        [-0.8, 0.02, -1.8],
        [-0.98, 0.04, -1.8],
      ],
      0.006,
      30,
    ),
    cable,
  );
  b.add(box(0.36, 0.035, 0.06, 0.008), { c: '#dcd3bf', r: 0.4 }, -1.12, 0, -1.8);
  for (let i = 0; i < 4; i++)
    b.add(
      cyl(0.017, 0.017, 0.004, 0.001, 16),
      { c: '#2a2f2e', r: 0.7 },
      -1.24 + i * 0.08,
      0.034,
      -1.8,
    );

  // Wall shelf with books over the monitor.
  b.add(box(1.75, 0.03, 0.2, 0.006), { c: '#9b6a3c', r: 0.45, p: PAT.woodX }, -1.32, 1.68, -1.89);
  for (const x of [-1.95, -0.7]) {
    b.add(cbox(0.018, 0.12, 0.018, 0.004, 1), BRASS, x, 1.62, -1.98);
    b.add(cbox(0.018, 0.018, 0.16, 0.004, 1), BRASS, x, 1.672, -1.9);
  }
  const rand = rng(21);
  const spine = [
    '#b8452a',
    '#d8a24a',
    '#28504a',
    '#e3d7bd',
    '#3a2a22',
    '#7a8f6a',
    '#c9743c',
    '#1d3336',
  ];
  let x = -2.12;
  for (let i = 0; i < 17; i++) {
    const w = 0.022 + rand() * 0.028;
    const h = 0.17 + rand() * 0.085;
    const lean = i === 9 ? -0.22 : 0;
    if (i === 10) x += 0.3;
    b.at(
      x + w / 2,
      1.71,
      -1.885,
      (d) => {
        const c = spine[Math.floor(rand() * spine.length)];
        d.add(box(w, h, 0.14, 0.004), { c, r: 0.7, p: PAT.cloth });
        d.add(
          box(w - 0.008, h - 0.012, 0.004, 0.001, 1),
          { c: '#efe6d2', r: 0.9 },
          0,
          h + 0.0001 - (h - 0.006),
          -0.07,
        );
        for (const y of [0.22, 0.78])
          d.add(
            cbox(w + 0.0015, 0.004, 0.003, 0.0008, 1),
            { ...BRASS, c: '#d9b06a' },
            0,
            h * y,
            0.07,
          );
      },
      0,
      0,
      lean,
    );
    x += w + 0.003 + (lean ? 0.05 : 0);
  }
  // Stack lying flat, and a small wooden figure with one good idea.
  for (let i = 0; i < 3; i++)
    b.add(
      box(0.2 - i * 0.012, 0.026, 0.14, 0.004),
      { c: spine[(i * 3 + 1) % 8], r: 0.7, p: PAT.cloth },
      -0.7,
      1.71 + i * 0.027,
      -1.885,
      0,
      i * 0.12,
      0,
    );
}

function plants(b: Build): void {
  const rand = rng(11);
  const pot = (d: Build, r: number, h: number, c: string) => {
    d.add(
      lathe(
        [
          [0, 0],
          [r * 0.7, 0],
          [r * 0.74, h * 0.03],
          [r * 0.95, h * 0.8],
          [r * 1.06, h * 0.82],
          [r * 1.06, h * 0.98],
          [r * 1.0, h],
          [r * 0.92, h * 0.98],
          [r * 0.9, h * 0.86],
          [0, h * 0.86],
        ],
        32,
      ),
      { c, r: 0.85, p: PAT.plaster },
    );
    d.add(cyl(r * 0.9, r * 0.9, 0.01, 0.002, 24), { c: '#2b1c12', r: 1 }, 0, h * 0.85, 0);
  };
  const greens = ['#3f7146', '#2f5d3b', '#548150', '#6a9354'];
  const lf = (c: string): Look => ({
    c,
    r: 0.5,
    shade: (x, _y, z) => (Math.abs(x) < 0.004 ? 1.35 : 0.86) * (0.75 + z * 0.9),
  });
  // Tall floor plant between desk and bed.
  b.at(-0.02, 0, -1.72, (d) => {
    pot(d, 0.13, 0.24, '#b0603a');
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const tall = 0.42 + rand() * 0.5;
      const out = 0.1 + rand() * 0.13;
      d.add(
        tube(
          [
            [0, 0.2, 0],
            [Math.cos(a) * out * 0.4, 0.2 + tall * 0.6, Math.sin(a) * out * 0.4],
            [Math.cos(a) * out, 0.2 + tall, Math.sin(a) * out],
          ],
          0.005,
          10,
          6,
        ),
        { c: '#4d6f3e', r: 0.6 },
      );
      d.at(
        Math.cos(a) * out,
        0.2 + tall,
        Math.sin(a) * out,
        (l) => {
          l.add(leaf(0.24 + rand() * 0.09, 0.15 + rand() * 0.05, 1.5, 0.3, 8), lf(greens[i % 4]));
        },
        Math.PI / 2 - a,
        0.15,
      );
    }
  });
  // Trailing plant on the wall shelf.
  b.at(-1.42, 1.71, -1.87, (d) => {
    pot(d, 0.058, 0.09, '#dccfb4');
    for (let i = 0; i < 9; i++) {
      const a = -0.5 + (i / 8) * (Math.PI + 1);
      const drop = 0.12 + rand() * 0.38;
      const o = 0.07 + rand() * 0.04;
      const [cx, sz] = [Math.cos(a), Math.abs(Math.sin(a)) * 0.9 + 0.2];
      d.add(
        tube(
          [
            [0, 0.08, 0],
            [cx * o * 0.7, 0.12, sz * o * 0.7],
            [cx * o * 1.2, 0.02, sz * o * 1.25],
            [cx * o * 1.3, -drop, sz * o * 1.2],
          ],
          0.0025,
          16,
          5,
        ),
        { c: '#5d7d46', r: 0.7 },
      );
      for (let k = 0; k < 8; k++) {
        const t = k / 7;
        d.at(
          cx * o * (0.9 + t * 0.4),
          0.06 - (0.06 + drop) * t,
          sz * o * 1.22,
          (l) => {
            l.add(leaf(0.048, 0.036, 1.1, 0.3, 3), lf(greens[(i + k) % 4]));
          },
          a * -1 + (k % 2 ? 1.3 : -0.2) + 1.2,
          0.5,
        );
      }
    }
  });
  // Upright one on the drawers' end of the desk.
  b.at(-2.2, 0.76, -0.3, (d) => {
    pot(d, 0.055, 0.085, '#28504a');
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4;
      const h = 0.16 + rand() * 0.14;
      d.add(
        sheet(2, 8, (u, v, o) => {
          const w = 0.017 * Math.pow(1 - v, 0.45) * (0.75 + v * 0.5);
          const tw = a + v * 0.9;
          const s = (u - 0.5) * 2;
          const r = 0.015 + v * v * 0.045;
          o.set(
            Math.cos(a) * r + Math.cos(tw) * s * w,
            0.07 + v * h,
            Math.sin(a) * r + Math.sin(tw) * s * w,
          );
        }),
        {
          c: '#5f8a52',
          r: 0.45,
          paint: (_x, y) => (Math.floor(y * 120) % 3 === 0 ? '#36593a' : null),
        },
      );
    }
  });
}

/** Plump in the middle, pinched at the corners, lying along z. */
function pillowShape() {
  const g = cbox(0.13, 0.3, 0.46, 0.06, 7);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [y, z] = [p.getY(i) / 0.15, p.getZ(i) / 0.23];
    const edge = Math.max(Math.abs(y), Math.abs(z));
    p.setX(i, p.getX(i) * (1.1 - 0.85 * Math.pow(edge, 5)) + 0.006 * Math.sin(z * 6 + y * 4));
    p.setY(i, p.getY(i) * (1 - 0.1 * (1 - z * z)));
    p.setZ(i, p.getZ(i) * (1 - 0.08 * (1 - y * y)));
  }
  return g;
}

function bed(b: Build): void {
  const wood: Look = { c: '#8a5a33', r: 0.5, p: PAT.woodX };
  b.at(1.24, 0, -1.55, (d) => {
    d.add(box(1.96, 0.12, 0.84, 0.02), wood, 0, 0.13, 0);
    for (const x of [-0.93, 0.93])
      for (const z of [-0.37, 0.37]) d.add(cyl(0.024, 0.018, 0.15, 0.004, 14), wood, x, 0, z);
    d.add(box(0.05, 0.42, 0.84, 0.018), { ...wood, p: PAT.woodZ }, 0.98, 0.13, 0);
    d.add(box(1.9, 0.17, 0.8, 0.06, 5), { c: '#e6dcc8', r: 0.95, p: PAT.cloth }, 0, 0.24, 0);
    // Duvet, thrown back over itself, with soft folds.
    d.add(
      sheet(44, 34, (u, v, o) => {
        const x = -0.93 + u * 1.28;
        const z = (v - 0.5) * 1.14;
        const over = Math.max(0, Math.abs(z) - 0.4);
        const wr =
          Math.sin(x * 9 + z * 5) * 0.011 +
          Math.sin(x * 4 - z * 11) * 0.012 +
          Math.sin(x * 21 + z * 3) * 0.004;
        o.set(
          x + Math.sin(z * 7) * 0.012,
          0.455 + wr + 0.018 * Math.cos(u * 6) - Math.pow(over, 1.15) * 1.5,
          z > 0 ? Math.min(z, 0.425 + over * 0.25) + wr : Math.max(z, -0.42),
        );
      }),
      { c: '#d9c9a8', r: 0.95, p: PAT.cloth },
    );
    d.add(
      cbox(0.11, 0.09, 0.8, 0.04, 4),
      { c: '#efe5d0', r: 0.95, p: PAT.cloth },
      0.36,
      0.455,
      0.01,
      0,
      0,
      0.1,
    );
    // Knitted throw across the foot, blocks of colour.
    d.add(
      sheet(16, 46, (u, v, o) => {
        const x = -0.86 + u * 0.44;
        const z = (v - 0.5) * 1.3;
        const over = Math.max(0, z - 0.4);
        o.set(
          x + Math.sin(v * 9) * 0.01,
          0.482 + Math.sin(x * 9 + z * 5) * 0.011 - Math.pow(over, 1.12) * 1.62,
          Math.max(-0.42, Math.min(z, 0.445 + over * 0.22)),
        );
      }),
      {
        c: '#c98a34',
        r: 1,
        p: PAT.knit,
        paint: (x) => (Math.floor((x + 0.86) * 16) % 2 ? '#28504a' : null),
      },
    );
    const pillow = (
      c: string,
      x: number,
      y: number,
      z: number,
      rz: number,
      ry: number,
      s: number,
    ) => d.add(pillowShape(), { c, r: 0.95, p: PAT.cloth }, x, y, z, 0, ry, rz, [s, s, s]);
    pillow('#efe5d0', 0.8, 0.56, 0.05, -0.35, 0, 1);
    pillow('#b8572f', 0.68, 0.53, 0.2, -0.6, -0.35, 0.72);
  });
}

function lampAndTable(b: Build): void {
  // Arc lamp: a weight in the corner, a long brass arm, a dome over the middle of the room.
  b.add(cyl(0.15, 0.155, 0.05, 0.012, 40), { c: '#2a2f2e', r: 0.35, m: 0.3 }, 2.22, 0, -0.92);
  const arm: [number, number, number][] = [
    [2.22, 0.04, -0.92],
    [2.24, 0.8, -0.93],
    [2.12, 1.6, -0.86],
    [1.86, 2.2, -0.62],
    [1.42, 2.5, -0.24],
    [0.92, 2.5, 0.12],
    [LAMP.x, LAMP.y + 0.18, LAMP.z],
  ];
  b.add(tube(arm, 0.011, 90, 10), BRASS);
  const y = LAMP.y;
  b.add(
    lathe(
      [
        [0, 0.17],
        [0.03, 0.17],
        [0.034, 0.15],
        [0.075, 0.135],
        [0.13, 0.095],
        [0.165, 0.035],
        [0.172, -0.02],
        [0.174, -0.024],
        [0.171, -0.026],
      ],
      48,
    ),
    { c: '#c9682f', r: 0.32, m: 0.05 },
    LAMP.x,
    y,
    LAMP.z,
  );
  b.add(
    lathe(
      [
        [0.17, -0.025],
        [0.162, 0.03],
        [0.127, 0.09],
        [0.07, 0.13],
        [0, 0.14],
      ],
      48,
    ),
    { c: '#ffe3b8', r: 0.8, e: -1.5 },
    LAMP.x,
    y,
    LAMP.z,
  );
  b.add(ball(0.04, 20, 14), { c: '#fff0cf', e: -9 }, LAMP.x, y + 0.035, LAMP.z);

  // Low table on the rug, home of the globe.
  b.at(0.45, 0, 0.35, (d) => {
    d.add(cyl(0.34, 0.34, 0.032, 0.012, 56), { c: '#8c5b35', r: 0.34, p: PAT.woodX }, 0, 0.31, 0);
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + (i * Math.PI * 2) / 3;
      d.at(
        Math.cos(a) * 0.23,
        0,
        Math.sin(a) * 0.23,
        (l) => {
          l.add(cyl(0.02, 0.012, 0.325, 0.004, 14), { c: '#74492a', r: 0.45, p: PAT.woodY });
        },
        -a,
        0,
        -0.14,
      );
    }
    // Two game cartridges of no known make, and an empty bowl.
    d.add(box(0.075, 0.014, 0.09, 0.004), { c: '#28504a', r: 0.5 }, -0.2, 0.342, 0.12, 0, 0.5, 0);
    d.add(box(0.05, 0.004, 0.05, 0.001, 1), { c: '#d9b06a', r: 0.6 }, -0.2, 0.355, 0.12, 0, 0.5, 0);
    d.add(box(0.075, 0.014, 0.09, 0.004), { c: '#b8452a', r: 0.5 }, -0.16, 0.342, 0.2, 0, -0.3, 0);
    d.add(
      box(0.05, 0.004, 0.05, 0.001, 1),
      { c: '#e3d7bd', r: 0.6 },
      -0.16,
      0.355,
      0.2,
      0,
      -0.3,
      0,
    );
  });
  // Stool pulled back from the desk.
  b.at(-1.32, 0, -0.78, (d) => {
    d.add(cyl(0.18, 0.175, 0.07, 0.03, 40), { c: '#a5502f', r: 0.75, p: PAT.leather }, 0, 0.44, 0);
    d.add(ring(0.176, 0.006, 48, 8), { c: '#7c3a20', r: 0.8 }, 0, 0.475, 0, Math.PI / 2);
    d.add(cyl(0.02, 0.02, 0.42, 0.003, 16), STEEL, 0, 0.04, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      d.add(
        tube(
          [
            [0, 0.07, 0],
            [Math.cos(a) * 0.12, 0.055, Math.sin(a) * 0.12],
            [Math.cos(a) * 0.2, 0.035, Math.sin(a) * 0.2],
          ],
          0.011,
          8,
          8,
        ),
        STEEL,
      );
      d.add(
        ball(0.02, 12, 10),
        { c: '#14181a', r: 0.5 },
        Math.cos(a) * 0.2,
        0.02,
        Math.sin(a) * 0.2,
      );
    }
  });
}

/** Soft dark patches where things meet the floor and tabletops. */
function contacts(): Mesh {
  const spots: [number, number, number, number, number, number][] = [
    // x, y, z, width, depth, strength
    [-1.28, 0.003, -1.63, 2.6, 1.0, 0.55],
    [-2.06, 0.003, -0.7, 0.9, 1.4, 0.6],
    [1.24, 0.003, -1.5, 2.3, 1.2, 0.75],
    [-2.2, 0.003, 0.55, 0.75, 1.2, 0.7],
    [-0.02, 0.003, -1.72, 0.5, 0.5, 0.8],
    [2.22, 0.003, -0.92, 0.5, 0.5, 0.8],
    [0.45, 0.017, 0.35, 0.95, 0.95, 0.5],
    [-1.32, 0.003, -0.78, 0.6, 0.6, 0.6],
    [1.86, 0.004, 1.42, 0.62, 0.62, 0.7],
    [-1.3, 0.763, -1.66, 0.42, 0.3, 0.7],
    [-1.72, 0.763, -1.45, 0.18, 0.18, 0.7],
    [-0.62, 0.763, -1.78, 0.2, 0.2, 0.6],
    [-2.2, 0.763, -0.3, 0.2, 0.2, 0.7],
    [0, -0.572, 0, 7.4, 6.6, 0.95],
  ];
  const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: `varying vec2 vUv; varying float vK; void main(){ vUv = uv; vK = instanceMatrix[1][1];
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vK; void main(){ vec2 p = abs(vUv - .5) * 2.;
      float d = (1. - smoothstep(.45, 1., p.x)) * (1. - smoothstep(.45, 1., p.y));
      gl_FragColor = vec4(0.004, 0.006, 0.006, d * vK * .8); }`,
  });
  const m = new InstancedMesh(g, mat, spots.length);
  const t = new Matrix4();
  spots.forEach(([x, y, z, w, d, k], i) =>
    m.setMatrixAt(i, t.makeScale(w, k, d).setPosition(x, y, z)),
  );
  m.frustumCulled = false;
  m.renderOrder = 1;
  return m;
}

/** Three posters, all drawn here. */
function posters(): Mesh {
  const tex = canvasTexture(1024, 512, (g, w, h) => {
    const grain = () => {
      const r = rng(5);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '20,12,6'},${r() * 0.07})`;
        g.fillRect(r() * w, r() * h, 2, 2);
      }
    };
    // 1: a rider on the rim of a canyon, printed in five inks.
    g.fillStyle = '#ecdcb8';
    g.fillRect(0, 0, 340, h);
    g.save();
    g.beginPath();
    g.rect(18, 18, 304, h - 36);
    g.clip();
    g.fillStyle = '#e39a4d';
    g.fillRect(0, 0, 340, h);
    g.fillStyle = '#f7d48a';
    g.beginPath();
    g.arc(200, 190, 92, 0, 7);
    g.fill();
    const mesa = (c: string, y: number, tops: [number, number, number][]) => {
      g.fillStyle = c;
      g.fillRect(0, y, 340, h);
      for (const [x, w0, up] of tops) {
        g.beginPath();
        g.moveTo(x - 34, y + 2);
        g.lineTo(x - 6, y - up * 0.45);
        g.lineTo(x, y - up);
        g.lineTo(x + w0, y - up);
        g.lineTo(x + w0 + 5, y - up * 0.5);
        g.lineTo(x + w0 + 38, y + 2);
        g.fill();
      }
    };
    mesa('#cf6a3a', 268, [
      [52, 74, 96],
      [252, 60, 62],
    ]);
    mesa('#9c3f2b', 318, [
      [-10, 50, 74],
      [168, 26, 104],
    ]);
    mesa('#5f2530', 372, [[270, 80, 58]]);
    g.fillStyle = '#26151b';
    g.beginPath();
    g.moveTo(0, 400);
    g.lineTo(150, 392);
    g.lineTo(196, 408);
    g.lineTo(214, 470);
    g.lineTo(250, h);
    g.lineTo(0, h);
    g.fill();
    // Horse and rider, standing, in one flat shape.
    const blob = (x: number, y: number, rx: number, ry: number, a = 0) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, a, 0, 7);
      g.fill();
    };
    blob(104, 352, 27, 11);
    blob(131, 335, 8, 18, 0.55);
    blob(146, 322, 12, 5, 0.55);
    blob(74, 362, 4, 17, 0.2);
    for (const x of [82, 90, 120, 127]) g.fillRect(x, 352, 5, 45);
    blob(105, 327, 8, 16, 0.08);
    blob(107, 307, 6, 7);
    blob(107, 302, 15, 3, -0.06);
    g.fillRect(100, 292, 14, 9);
    g.fillRect(104, 336, 7, 28);
    g.restore();
    // 2: laps of a track, one lane finished.
    g.fillStyle = '#1f3d38';
    g.fillRect(342, 0, 340, h);
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = i === 3 ? '#f0b558' : '#d8c9a4';
      g.lineWidth = i === 3 ? 15 : 5;
      g.beginPath();
      const r = 42 + i * 17;
      g.arc(512, 180, r, Math.PI, 0);
      g.lineTo(512 + r, 320);
      g.arc(512, 320, r, 0, i === 3 ? Math.PI * 0.72 : Math.PI);
      if (i !== 3) g.closePath();
      g.stroke();
    }
    // 3: a wanted bill for the usual suspect.
    g.fillStyle = '#d9bd86';
    g.fillRect(684, 0, 340, h);
    g.strokeStyle = g.fillStyle = '#3a2117';
    g.lineWidth = 5;
    g.strokeRect(702, 18, 304, h - 36);
    g.textBaseline = 'top';
    const line = (text: string, y: number, size: number, wide: number) => {
      g.save();
      g.font = `900 ${size}px Rockwell, "Roboto Slab", Georgia, serif`;
      g.translate(854 - wide / 2, y);
      g.scale(wide / g.measureText(text).width, 1);
      g.fillText(text, 0, 0);
      g.restore();
    };
    line('WANTED', 34, 84, 268);
    g.fillRect(722, 122, 264, 4);
    line('FOR MAKING THINGS COMPLICATED', 134, 20, 256);
    g.fillStyle = '#c6a469';
    g.fillRect(742, 166, 224, 182);
    // The suspect: a tumbleweed of sticky notes, with a shifty look.
    const weed = rng(23);
    g.lineCap = 'round';
    g.lineWidth = 3;
    g.strokeStyle = '#5a3a22';
    for (let i = 0; i < 46; i++) {
      const a = weed() * 7;
      g.beginPath();
      g.arc(854 + Math.cos(a) * 26, 256 + Math.sin(a) * 26, 26 + weed() * 34, a, a + 1.4 + weed());
      g.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.2;
      g.save();
      g.translate(854 + Math.cos(a) * 58, 256 + Math.sin(a) * 56);
      g.rotate(a * 2.3);
      g.fillStyle = ['#f0cf6a', '#efe2c0', '#cf6a3a'][i % 3];
      g.fillRect(-15, -15, 30, 30);
      g.restore();
    }
    for (const x of [832, 876]) {
      g.fillStyle = '#f5ead0';
      g.beginPath();
      g.arc(x, 250, 15, 0, 7);
      g.fill();
      g.fillStyle = '#26151b';
      g.beginPath();
      g.arc(x + 6, 253, 6, 0, 7);
      g.fill();
      g.fillRect(x - 17, 230, 34, 8);
    }
    g.fillStyle = '#3a2117';
    line('SCOPE CREEP', 362, 56, 268);
    g.fillRect(722, 420, 264, 4);
    line('REWARD: A QUIET FRIDAY', 434, 34, 256);
    grain();
  });
  tex.anisotropy = 4;
  const mat = new MeshStandardMaterial({ map: tex, roughness: 0.75 });
  const make = (i: number, w: number, h: number) => {
    const g = new PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) * 340 + i * 342) / 1024);
    return g;
  };
  // One mesh for all three: the first two hang on the left wall, the third on the back wall.
  const parts = [
    make(0, 0.44, 0.66)
      .rotateY(Math.PI / 2)
      .translate(-2.384, 1.62, -1.12),
    make(1, 0.4, 0.6)
      .rotateY(Math.PI / 2)
      .translate(-2.384, 1.66, -0.52),
    make(2, 0.36, 0.54).translate(-0.07, 1.5, -1.984),
  ];
  const first = parts[0].toNonIndexed();
  const rest = parts.slice(1).map((p) => p.toNonIndexed());
  for (const name of ['position', 'normal', 'uv']) {
    const a = first.attributes[name];
    const all = [a, ...rest.map((r) => r.attributes[name])];
    const out = new Float32Array(all.reduce((n, x) => n + x.array.length, 0));
    let o = 0;
    for (const x of all) {
      out.set(x.array as Float32Array, o);
      o += x.array.length;
    }
    first.setAttribute(name, new BufferAttribute(out, a.itemSize));
  }
  [...parts, ...rest].forEach((p) => p.dispose());
  const m = new Mesh(first, mat);
  m.receiveShadow = true;
  return m;
}

function posterFrames(b: Build): void {
  const f = (w: number, h: number, c: string) => {
    const s = roundRect(w + 0.035, h + 0.035, 0.004);
    s.holes.push(roundRect(w - 0.004, h - 0.004, 0.002, new Path() as Shape));
    return [extrude(s, 0.022, 0.003, 2), { c, r: 0.45, p: PAT.woodY } as Look] as const;
  };
  const [g1, l1] = f(0.44, 0.66, '#8a5a33');
  b.add(g1, l1, -2.398, 1.62, -1.12, 0, Math.PI / 2, 0);
  const [g2, l2] = f(0.4, 0.6, '#d9cdb4');
  b.add(g2, l2, -2.398, 1.66, -0.52, 0, Math.PI / 2, 0);
  const [g3, l3] = f(0.36, 0.54, '#1b2223');
  b.add(g3, l3, -0.07, 1.5, -1.998);
}

/** A hat left on the bed, a coil of rope on the wall and a horseshoe over the door. */
function tack(b: Build): void {
  const felt: Look = { c: '#6b4630', r: 0.95 };
  b.at(
    1.2,
    0.478,
    -1.42,
    (d) => {
      // The brim curls up at the sides; the crown is pinched along the top.
      d.add(
        sheet(48, 6, (u, v, o) => {
          const a = u * Math.PI * 2;
          const r = 0.07 + v * 0.075;
          const side = Math.pow(Math.abs(Math.sin(a)), 2.4);
          o.set(Math.cos(a) * r * 1.16, 0.012 + v * v * side * 0.055, Math.sin(a) * r);
        }),
        felt,
      );
      d.add(
        sheet(48, 16, (u, v, o) => {
          const a = u * Math.PI * 2;
          const r =
            v < 0.7 ? 0.074 - v * 0.018 : 0.0614 * Math.sqrt(Math.max(0, 1 - (v - 0.7) / 0.3));
          const top = v < 0.7 ? v / 0.7 : 1 + (v - 0.7) * 0.5;
          const z = Math.sin(a) * r;
          const pinch = Math.max(0, top - 0.8) * 0.13 * Math.exp(-Math.pow(z / 0.018, 2));
          o.set(Math.cos(a) * r * 1.16, 0.01 + top * 0.092 - pinch, z);
        }),
        felt,
      );
      d.add(
        cyl(0.0755, 0.0765, 0.018, 0.002, 40),
        { c: '#c98a34', r: 0.6 },
        0,
        0.014,
        0,
        0,
        0,
        0,
        [1.16, 1, 1],
      );
    },
    0.5,
  );
  const rope: [number, number, number][] = [];
  for (let i = 0; i <= 150; i++) {
    const a = (i / 150) * Math.PI * 2 * 6;
    const r = 0.112 + Math.sin(i * 0.21) * 0.007;
    rope.push([
      2.13 + Math.sin(a) * r,
      1.5 - 0.02 + Math.cos(a) * r * 1.18,
      -1.965 + (i / 150) * 0.034,
    ]);
  }
  b.add(tube(rope, 0.0075, 420, 6), { c: '#c9a468', r: 0.95 });
  b.add(cyl(0.01, 0.01, 0.075, 0.002, 12), BRASS, 2.13, 1.6, -1.99, Math.PI / 2);
  b.at(
    -2.37,
    2.21,
    1.52,
    (d) => {
      d.add(
        ring(0.062, 0.0095, 40, 8, Math.PI * 1.5),
        STEEL,
        0,
        0,
        0,
        0,
        0,
        Math.PI * 0.75,
        [0.88, 1.12, 0.6],
      );
    },
    Math.PI / 2,
  );
}

/** Open country at night: a moon, mesas, and somebody's campfire. */
function frontierWindow(shared: Shared): Mesh<PlaneGeometry, ShaderMaterial> {
  const rand = rng(99);
  const sky = canvasTexture(1024, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#081420');
    s.addColorStop(0.4, '#17344a');
    s.addColorStop(0.62, '#456a72');
    s.addColorStop(0.74, '#a9845f');
    s.addColorStop(1, '#a9845f');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = Math.pow(rand(), 1.5) * 300;
      const size = rand() > 0.93 ? 3 : 1.6;
      g.fillStyle = `rgba(255,246,222,${(0.25 + rand() * 0.75) * (1 - y / 330)})`;
      g.fillRect(rand() * w, y, size, size);
    }
    const moon = g.createRadialGradient(330, 130, 4, 330, 130, 200);
    moon.addColorStop(0, 'rgba(250,244,220,1)');
    moon.addColorStop(0.15, 'rgba(244,236,206,1)');
    moon.addColorStop(0.17, 'rgba(190,210,200,.26)');
    moon.addColorStop(1, 'rgba(150,190,190,0)');
    g.fillStyle = moon;
    g.fillRect(0, 0, w, h);
  });
  const land = canvasTexture(1024, 512, (g, w, h) => {
    const mesas = (c: string, lit: string, y: number, tops: [number, number, number][]) => {
      g.fillStyle = c;
      g.fillRect(0, y, w, h);
      for (const [x, wide, up] of tops) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x - up * 0.9, y + 1);
        g.lineTo(x - up * 0.14, y - up * 0.44);
        g.lineTo(x, y - up);
        g.lineTo(x + wide, y - up);
        g.lineTo(x + wide + up * 0.12, y - up * 0.5);
        g.lineTo(x + wide + up * 0.95, y + 1);
        g.fill();
        // Moonlight along the top, and the fluting of the cliff.
        g.fillStyle = lit;
        g.fillRect(x, y - up, wide, 3);
        for (let k = 0; k < wide / 13; k++)
          g.fillRect(x + 4 + k * 13 + rand() * 6, y - up + 3, 2 + rand() * 3, up * rand() * 0.5);
      }
    };
    mesas('#2b4a56', '#31525e', 368, [
      [70, 120, 92],
      [470, 56, 120],
      [610, 210, 70],
    ]);
    mesas('#17303a', '#1c3943', 404, [
      [270, 66, 116],
      [820, 130, 128],
    ]);
    // Near ground, with cacti and scrub.
    g.fillStyle = '#0b191d';
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8)
      g.lineTo(x, 436 + 12 * Math.sin(x * 0.009) + 4 * Math.sin(x * 0.05));
    g.lineTo(w, h);
    g.fill();
    for (let i = 0; i < 70; i++) {
      const x = rand() * w;
      g.beginPath();
      g.arc(x, 446 + 12 * Math.sin(x * 0.009), 4 + rand() * 9, Math.PI, 0);
      g.fill();
    }
    g.strokeStyle = '#0b191d';
    g.lineCap = 'round';
    for (const [x, s] of [
      [170, 1.25],
      [590, 0.8],
      [905, 1],
    ]) {
      g.lineWidth = 15 * s;
      g.beginPath();
      g.moveTo(x, 450);
      g.lineTo(x, 450 - 130 * s);
      g.stroke();
      g.lineWidth = 10 * s;
      for (const [side, up] of [
        [-1, 62],
        [1, 82],
      ]) {
        g.beginPath();
        g.moveTo(x, 450 - (up - 16) * s);
        g.lineTo(x + side * 24 * s, 450 - (up - 14) * s);
        g.lineTo(x + side * 24 * s, 450 - (up + 24) * s);
        g.stroke();
      }
    }
    // The fire, and one small tent.
    g.fillStyle = '#6b4a2f';
    g.beginPath();
    g.moveTo(716, 452);
    g.lineTo(744, 412);
    g.lineTo(772, 452);
    g.fill();
    g.fillStyle = '#ffd88a';
    g.shadowColor = '#ff9a45';
    g.shadowBlur = 40;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(692, 446, 5, 11, 0, 0, 7);
      g.fill();
    }
    g.shadowBlur = 0;
  });
  const mat = new ShaderMaterial({
    uniforms: {
      uSky: { value: sky },
      uLand: { value: land },
      uTime: shared.time,
      uLamp: shared.lamp,
    },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vE;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vE = w.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSky, uLand; uniform float uTime, uLamp; varying vec2 vUv; varying vec3 vE;
      void main(){
        vec2 uv = vUv, look = vE.xy / max(-vE.z, .2);
        vec2 s = clamp(vec2(.5, .54) + (uv - .5) * vec2(.72, .8) + look * vec2(.07, .06), .002, .998);
        vec2 t = clamp(vec2(.5, .47) + (uv - .5) * vec2(.86, .86) + look * vec2(.03, .025), .002, .998);
        vec3 c = texture2D(uSky, s).rgb;
        vec4 h = texture2D(uLand, t);
        c = mix(c, h.rgb / max(h.a, .001), h.a);
        float fire = .75 + .16 * sin(uTime * 11.) + .12 * sin(uTime * 17.3 + 1.) + .08 * sin(uTime * 5.1);
        c += vec3(1., .5, .18) * fire * .75 * exp(-length((t - vec2(.676, .13)) * vec2(22., 13.)));
        // The lamp, faint in the glass.
        c += vec3(1., .6, .25) * uLamp * .16 * exp(-pow(length((uv - vec2(.2 - look.x * .3, .78)) * vec2(3.6, 6.)), 2.));
        gl_FragColor = vec4(c * 1.35, 1.);
      }`,
  });
  const m = new Mesh(new PlaneGeometry(1.36, 1.12), mat);
  m.position.set(1.05, 1.58, -2.045);
  return m;
}

/** Steam off the mug and a soft cone under the lamp. */
function air(shared: Shared): Group {
  const g = new Group();
  const steam = new Mesh(
    new PlaneGeometry(0.09, 0.2, 1, 1).translate(0, 0.1, 0),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { uTime: shared.time, uNoise },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0., position.y, 0., 1.);
        c.x += position.x; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE}
        void main(){ vec2 p = vUv; p.x += (vn(vec2(p.y * 3. - uTime * .5, 1.)) - .5) * .7 * p.y;
          float a = smoothstep(.5, .1, abs(p.x - .5)) * smoothstep(0., .15, p.y) * (1. - smoothstep(.3, 1., p.y));
          a *= smoothstep(.35, .75, fbm(vec2(p.x * 5., p.y * 3.5 - uTime * .7)));
          gl_FragColor = vec4(vec3(1., .9, .76), a * .42); }`,
    }),
  );
  steam.position.set(-1.72, 0.85, -1.45);
  steam.renderOrder = 3;
  const cone = new Mesh(
    new CylinderGeometry(0.165, 1.35, 2.1, 48, 1, true).translate(0, -1.05, 0),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { uLamp: shared.lamp },
      vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = -position.y / 2.1;
        vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying float vY; varying vec3 vN; varying vec3 vV; uniform float uLamp;
        void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
          gl_FragColor = vec4(vec3(1., .66, .32) * uLamp * f * pow(max(0., 1. - vY), 2.2) * .085 * smoothstep(.6, 1.6, length(vV)), 1.); }`,
    }),
  );
  cone.position.copy(LAMP).setY(LAMP.y - 0.02);
  cone.renderOrder = 4;
  g.add(steam, cone);
  return g;
}

/** Keyboard caps, pressed in waves by `update`. */
export function keyboard(material: Material): {
  mesh: InstancedMesh;
  update: (t: number, busy: number) => void;
} {
  const b = new Build().add(box(0.0165, 0.009, 0.0165, 0.003, 2), { c: '#ffffff', r: 0.55 });
  const spots: { x: number; z: number; w: number; c: number }[] = [];
  const rows = [15, 14, 13, 12];
  rows.forEach((n, r) => {
    const unit = 0.287 / 15;
    const edge = (0.287 - (n - 2) * unit) / 2;
    let x = -0.1435;
    for (let i = 0; i < n; i++) {
      const w = i === 0 || i === n - 1 ? edge : unit;
      spots.push({
        x: x + w / 2,
        z: -0.032 + r * unit,
        w: w / unit,
        c: i === 0 || i === n - 1 ? 1 : 0,
      });
      x += w;
    }
  });
  const z = -0.032 + (4 * 0.287) / 15;
  [
    [-0.115, 1.4, 1],
    [-0.085, 1.4, 1],
    [0, 6.4, 2],
    [0.085, 1.4, 1],
    [0.115, 1.4, 1],
  ].forEach(([x, w, c]) => spots.push({ x, z, w, c }));
  const mesh = new InstancedMesh(b.geometry(), material, spots.length);
  const tint = ['#e8ddc6', '#28504a', '#c9682f'];
  // Instance colour multiplies the white cap.
  const col = new Color();
  spots.forEach((s, i) => mesh.setColorAt(i, col.set(tint[s.c])));
  const m = new Matrix4();
  const update = (t: number, busy: number) => {
    spots.forEach((s, i) => {
      const wave =
        Math.pow(Math.max(0, Math.sin(t * 2.6 - s.x * 26 + s.z * 30)), 14) * (0.35 + busy);
      m.makeScale(s.w - 0.09, 1, 1).setPosition(s.x, 0.014 - Math.min(1, wave) * 0.0045, s.z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.position.set(-1.3, 0.768, -1.44);
  mesh.rotation.x = 0.05;
  mesh.receiveShadow = true;
  update(0, 0);
  return { mesh, update };
}

export async function buildRoom(
  material: Material,
  shared: Shared,
  breathe: () => Promise<void>,
): Promise<{ group: Group; keys: (t: number, busy: number) => void }> {
  const group = new Group();
  const parts: ((b: Build) => void)[] = [
    shell,
    rug,
    desk,
    plants,
    bed,
    lampAndTable,
    posterFrames,
    tack,
  ];
  const b = new Build();
  for (const p of parts) {
    p(b);
    await breathe();
  }
  // Keyboard case sits under the moving caps.
  b.add(
    box(0.305, 0.017, 0.115, 0.006, 3),
    { c: '#1d2526', r: 0.4, m: 0.3 },
    -1.3,
    0.764,
    -1.434,
    0.05,
  );
  const solid = b.mesh(material);
  await breathe();
  const keys = keyboard(material);
  // The shelf the diorama stands on.
  const ground = new Build()
    .add(cyl(15, 15, 0.02, 0.001, 64), { c: '#141d1f', r: 0.42, p: PAT.woodX }, 0, -0.592, 0)
    .mesh(material, false);
  group.add(solid, keys.mesh, ground, contacts(), posters(), frontierWindow(shared), air(shared));
  return { group, keys: keys.update };
}
