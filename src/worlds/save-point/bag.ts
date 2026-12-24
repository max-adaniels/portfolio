// The loadout: a pack with far too much in it. Things leave until three are left.
import { Group, Mesh, Vector3 } from 'three';
import { clamp } from '../kit';
import { ball, Build, cbox, cyl, lathe, PAT, ring, sheet, tube, type Look } from './build';
import { groups, spring, type Bench } from './toy';

export interface Bag {
  root: Group;
  hand: Vector3;
  size: number;
  /** How far apart the three keepers stand, to match the three cards on the page. */
  spread: number;
  /** Stuff everything back in, or let it go. */
  overpack: (on: boolean) => void;
  update: (time: number, dt: number, near: number) => void;
}

const steel: Look = { c: '#aeb5b4', r: 0.25, m: 0.9 };

/** Things nobody needed. Each is built around its own middle. */
const CLUTTER: ((b: Build) => void)[] = [
  // A manual, naturally.
  (b) => {
    b.add(cbox(0.15, 0.2, 0.05, 0.004, 2), { c: '#b8452a', r: 0.6, p: PAT.cloth });
    b.add(cbox(0.146, 0.19, 0.042, 0.002, 1), { c: '#efe6d2', r: 0.9 }, 0.005, 0, 0);
    b.text('MANUAL', 0.0052, 0.003, { c: '#f3e3c0', r: 0.6 }, 0, 0.03, 0.0255);
    b.text('VOL 9', 0.0036, 0.003, { c: '#e8a13c', r: 0.6 }, 0, 0.0, 0.0255);
  },
  // Umbrella.
  (b) => {
    b.add(
      lathe(
        [
          [0, -0.13],
          [0.012, -0.11],
          [0.022, 0.0],
          [0.018, 0.1],
          [0.004, 0.13],
          [0, 0.13],
        ],
        16,
      ),
      { c: '#28504a', r: 0.8, p: PAT.cloth },
    );
    b.add(
      tube(
        [
          [0, 0.12, 0],
          [0, 0.2, 0],
          [0.012, 0.225, 0],
          [0.03, 0.215, 0],
          [0.032, 0.2, 0],
        ],
        0.0055,
        20,
        8,
      ),
      { c: '#7c4e2c', r: 0.4 },
    );
    b.add(cyl(0.002, 0.003, 0.03, 0.0005, 8), steel, 0, -0.155, 0);
  },
  // Remote with far too many buttons.
  (b) => {
    b.add(cbox(0.05, 0.17, 0.018, 0.007, 3), { c: '#232b2b', r: 0.45 });
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 12; j++)
        b.add(
          cbox(0.0075, 0.006, 0.004, 0.0015, 1),
          { c: ['#d9cdb4', '#c9682f', '#5f8a72', '#d9a14a'][(i * 3 + j * 5) % 4], r: 0.5 },
          -0.0155 + i * 0.0103,
          0.07 - j * 0.0122,
          0.0095,
        );
  },
  // Rolled map.
  (b) => {
    b.add(cyl(0.022, 0.022, 0.24, 0.002, 24), { c: '#e6d7b5', r: 0.9 }, 0, -0.12, 0);
    b.add(ring(0.0225, 0.003, 24, 6), { c: '#b8452a', r: 0.6 }, 0, 0.02, 0, Math.PI / 2);
    b.add(cyl(0.012, 0.012, 0.242, 0.001, 18), { c: '#5b4a34', r: 1 }, 0, -0.121, 0);
  },
  // Kettle.
  (b) => {
    b.add(
      lathe(
        [
          [0, -0.06],
          [0.055, -0.06],
          [0.066, -0.05],
          [0.064, 0.0],
          [0.045, 0.045],
          [0.03, 0.052],
          [0.028, 0.056],
          [0, 0.062],
        ],
        32,
      ),
      { c: '#c9682f', r: 0.25 },
    );
    b.add(ball(0.009, 14, 10), { c: '#2a2220', r: 0.4 }, 0, 0.069, 0);
    b.add(
      tube(
        [
          [0.055, -0.02, 0],
          [0.085, 0.01, 0],
          [0.096, 0.04, 0],
        ],
        0.0095,
        14,
        10,
      ),
      { c: '#c9682f', r: 0.25 },
    );
    b.add(
      tube(
        [
          [-0.045, 0.035, 0],
          [-0.05, 0.1, 0],
          [0, 0.125, 0],
          [0.05, 0.1, 0],
          [0.04, 0.04, 0],
        ],
        0.005,
        28,
        8,
      ),
      steel,
    );
  },
  // Folding fan... of settings.
  (b) => {
    b.add(cbox(0.13, 0.09, 0.04, 0.008, 3), { c: '#d9cdb4', r: 0.45 });
    for (let i = 0; i < 6; i++) {
      b.add(
        cbox(0.004, 0.05, 0.003, 0.001, 1),
        { c: '#232b2b', r: 0.7 },
        -0.045 + i * 0.018,
        0.004,
        0.02,
      );
      b.add(
        cbox(0.012, 0.008, 0.01, 0.002, 2),
        { c: '#c9682f', r: 0.4 },
        -0.045 + i * 0.018,
        Math.sin(i * 2.2) * 0.018,
        0.024,
      );
    }
  },
  // Coil of cable.
  (b) => {
    for (let i = 0; i < 6; i++)
      b.add(
        ring(0.052 + (i % 3) * 0.004, 0.0042, 40, 7),
        { c: '#1b2223', r: 0.6 },
        (i % 2) * 0.004,
        0,
        -0.012 + i * 0.005,
        0,
        (i % 3) * 0.06 - 0.06,
        0,
      );
    b.add(cbox(0.016, 0.03, 0.034, 0.004, 2), { c: '#e8743b', r: 0.6 }, 0.056, 0, 0);
  },
  // Trophy for something or other.
  (b) => {
    b.add(cyl(0.03, 0.036, 0.03, 0.003, 24), { c: '#3a2416', r: 0.35, p: PAT.woodX }, 0, -0.09, 0);
    b.add(
      lathe(
        [
          [0, -0.06],
          [0.02, -0.06],
          [0.007, -0.045],
          [0.007, -0.02],
          [0.03, 0.0],
          [0.043, 0.05],
          [0.045, 0.062],
          [0.041, 0.06],
          [0.028, 0.006],
          [0, -0.005],
        ],
        32,
      ),
      { c: '#d9a14a', r: 0.2, m: 0.95 },
    );
    for (const s of [-1, 1])
      b.add(
        ring(0.02, 0.0035, 18, 7, Math.PI),
        { c: '#d9a14a', r: 0.2, m: 0.95 },
        s * 0.043,
        0.032,
        0,
        0,
        0,
        s > 0 ? -Math.PI / 2 : Math.PI / 2,
      );
  },
  // Clipboard with a very long list.
  (b) => {
    b.add(cbox(0.12, 0.17, 0.006, 0.003, 2), { c: '#8a5a33', r: 0.5, p: PAT.woodY });
    b.add(cbox(0.104, 0.19, 0.002, 0.0005, 1), { c: '#f3ead6', r: 0.9 }, 0, -0.02, 0.0045);
    b.add(cbox(0.05, 0.016, 0.012, 0.003, 2), steel, 0, 0.078, 0.005);
    for (let i = 0; i < 13; i++)
      b.add(
        cbox(0.05 + ((i * 7) % 5) * 0.007, 0.003, 0.001, 0.0003, 1),
        { c: '#6d6552', r: 1 },
        -0.01,
        0.055 - i * 0.0125,
        0.006,
      );
  },
  // Spare boot.
  (b) => {
    b.add(
      cbox(0.13, 0.04, 0.055, 0.016, 4),
      { c: '#6b4128', r: 0.6, p: PAT.leather },
      0.015,
      -0.05,
      0,
    );
    b.add(
      cbox(0.062, 0.1, 0.052, 0.018, 4),
      { c: '#6b4128', r: 0.6, p: PAT.leather },
      -0.02,
      -0.004,
      0,
    );
    b.add(cbox(0.142, 0.014, 0.062, 0.005, 2), { c: '#2a2220', r: 0.8 }, 0.015, -0.073, 0);
  },
];

/** The three that stay: one button, one question, one pair of scissors. */
const KEEP: ((b: Build) => void)[] = [
  (b) => {
    b.add(cbox(0.072, 0.125, 0.026, 0.012, 4), { c: '#ece2cb', r: 0.35 });
    b.add(ring(0.0225, 0.0028, 36, 8), { c: '#c08a3e', r: 0.28, m: 0.95 }, 0, 0.018, 0.0132);
    b.add(
      lathe(
        [
          [0, 0.011],
          [0.012, 0.0105],
          [0.018, 0.007],
          [0.0205, 0.002],
          [0.0205, 0],
        ],
        36,
      ),
      { c: '#d2492f', r: 0.25, e: 0.12 },
      0,
      0.018,
      0.013,
      Math.PI / 2,
    );
  },
  (b) => {
    b.add(ring(0.042, 0.0055, 48, 12), { c: '#c08a3e', r: 0.25, m: 0.95 }, 0, 0.03, 0);
    b.add(
      cyl(0.039, 0.039, 0.003, 0.001, 40),
      { c: '#a9d3c8', r: 0.05, e: 0.14 },
      0,
      0.03,
      -0.0015,
      Math.PI / 2,
    );
    b.text('?', 0.009, 0.003, { c: '#20463f', r: 0.5 }, 0, 0.008, 0.002);
    b.add(
      lathe(
        [
          [0, -0.095],
          [0.008, -0.094],
          [0.0105, -0.08],
          [0.0075, -0.05],
          [0.009, -0.026],
          [0.006, -0.014],
          [0, -0.012],
        ],
        20,
      ),
      { c: '#5a3823', r: 0.35, p: PAT.woodY },
    );
  },
  (b) => {
    for (const s of [-1, 1])
      b.at(
        0,
        0,
        s * 0.0013,
        (d) => {
          d.add(
            sheet(1, 10, (u, v, o) =>
              o.set((0.001 + (u - 0.2) * 0.013 * (1 - v * 0.92)) * s, v * 0.082, 0),
            ),
            { ...steel, r: 0.18 },
          );
          d.add(
            tube(
              [
                [0, 0.002, 0],
                [-s * 0.004, -0.016, 0],
                [-s * 0.011, -0.028, 0],
              ],
              0.0042,
              10,
              9,
            ),
            { c: '#c9682f', r: 0.35 },
          );
          d.add(
            ring(0.0165, 0.0042, 30, 10),
            { c: '#c9682f', r: 0.35 },
            -s * 0.02,
            -0.046,
            0,
            0,
            0,
            0,
            [1, 1.28, 1],
          );
        },
        0,
        0,
        -s * 0.2,
      );
    b.add(
      cyl(0.0042, 0.0042, 0.007, 0.001, 16),
      { c: '#c08a3e', r: 0.3, m: 0.95 },
      0,
      0,
      -0.0035,
      Math.PI / 2,
    );
  },
];

export function bag({ mat, ctx }: Bench): Bag {
  const home = new Vector3(-0.72, 0.014, 1.02);
  const { root, body } = groups(home);
  root.rotation.y = 0.22;

  // Body: waxed canvas, leather base, two pockets, straps and a flap that no longer closes.
  const b = new Build();
  const canvas: Look = { c: '#35594f', r: 0.85, p: PAT.cloth };
  const hide: Look = { c: '#7c4826', r: 0.55, p: PAT.leather };
  const sag = (g: ReturnType<typeof cbox>) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const k = 1 + 0.09 * Math.cos((y / 0.4) * Math.PI) + 0.012 * Math.sin(y * 60 + x * 20);
      p.setXYZ(i, x * k, y, z * k + 0.012 * Math.sin(x * 14) * Math.cos(y * 9));
    }
    return g;
  };
  b.add(sag(cbox(0.3, 0.4, 0.19, 0.07, 10)), canvas, 0, 0.21, 0);
  b.add(cbox(0.302, 0.085, 0.196, 0.036, 6), hide, 0, 0.045, 0);
  b.add(sag(cbox(0.2, 0.17, 0.07, 0.03, 7)), { ...canvas, c: '#3f695d' }, 0, 0.145, 0.115);
  b.add(cbox(0.208, 0.07, 0.076, 0.028, 5), hide, 0, 0.215, 0.115);
  for (const s of [-1, 1])
    b.add(sag(cbox(0.05, 0.15, 0.12, 0.022, 5)), { ...canvas, c: '#2d4d44' }, s * 0.168, 0.13, 0.0);
  // Buckled straps down the front.
  for (const s of [-1, 1]) {
    b.add(
      tube(
        [
          [s * 0.062, 0.4, 0.075],
          [s * 0.062, 0.36, 0.112],
          [s * 0.062, 0.28, 0.128],
          [s * 0.062, 0.21, 0.158],
          [s * 0.062, 0.14, 0.157],
        ],
        0.0095,
        30,
        6,
      ),
      { ...hide, c: '#8f5530' },
      0,
      0,
      0,
      0,
      0,
      0,
      1,
    );
    const f = extrudeRing();
    b.add(f, { c: '#c08a3e', r: 0.28, m: 0.95 }, s * 0.062, 0.18, 0.166);
  }
  // Shoulder straps and grab loop.
  for (const s of [-1, 1])
    b.add(
      tube(
        [
          [s * 0.075, 0.385, -0.085],
          [s * 0.095, 0.36, -0.145],
          [s * 0.115, 0.22, -0.165],
          [s * 0.12, 0.09, -0.13],
          [s * 0.12, 0.05, -0.085],
        ],
        0.013,
        34,
        8,
      ),
      hide,
    );
  b.add(
    tube(
      [
        [-0.035, 0.4, -0.08],
        [-0.03, 0.445, -0.09],
        [0.03, 0.445, -0.09],
        [0.035, 0.4, -0.08],
      ],
      0.008,
      20,
      8,
    ),
    hide,
  );
  // Rolled bedding strapped under the lid line.
  b.add(
    cyl(0.045, 0.045, 0.3, 0.018, 28),
    { c: '#c98a34', r: 1, p: PAT.knit },
    0.15,
    0.03,
    0.135,
    0,
    0,
    Math.PI / 2,
  );
  for (const s of [-1, 1])
    b.add(ring(0.047, 0.005, 28, 8), hide, s * 0.08, 0.03, 0.135, 0, Math.PI / 2, 0);
  // The dark inside of the mouth.
  b.add(
    cyl(0.1, 0.1, 0.004, 0.001, 28),
    { c: '#0c1412', r: 1 },
    0,
    0.402,
    0,
    0,
    0,
    0,
    [1.12, 1, 0.68],
  );
  b.add(ring(0.104, 0.009, 44, 8), hide, 0, 0.402, 0, Math.PI / 2, 0, 0, [1.12, 0.7, 1]);
  const sack = b.mesh(mat);
  body.add(sack);

  // Flap on a hinge at the back.
  const flap = new Group();
  flap.position.set(0, 0.405, -0.075);
  flap.add(
    new Build()
      .add(
        sheet(14, 18, (u, v, o) => {
          const x = (u - 0.5) * (0.27 - v * v * 0.05);
          o.set(
            x,
            0.03 * Math.sin(v * Math.PI * 0.55) - Math.max(0, v - 0.62) * 0.2 - x * x * 0.7,
            v * 0.2,
          );
        }),
        canvas,
      )
      .add(
        sheet(14, 3, (u, v, o) => {
          const x = (u - 0.5) * 0.225;
          o.set(x, -0.046 - x * x * 0.7 - v * 0.012, 0.2 + v * 0.004);
        }),
        hide,
      )
      .mesh(mat),
  );
  body.add(flap);

  interface Bit {
    m: Mesh;
    inside: Vector3;
    out: Vector3;
    spin: Vector3;
    tilt: number;
    t: number;
    v: number;
    at: number;
    keep: boolean;
  }
  const bits: Bit[] = [];
  const add = (f: (b: Build) => void, i: number, keep: boolean) => {
    const bb = new Build();
    f(bb);
    const m = bb.mesh(mat);
    body.add(m);
    const a = i * 2.4 + 0.4;
    const n = CLUTTER.length;
    bits.push({
      m,
      keep,
      inside: keep
        ? new Vector3((i - 1) * 0.05, 0.3, 0)
        : new Vector3(Math.cos(a) * 0.068, 0.42 + ((i * 5) % 4) * 0.026, Math.sin(a) * 0.036),
      out: keep
        ? new Vector3(i - 1, i === 1 ? 0.7 : 0.46, 0.2)
        : new Vector3(
            Math.cos(a) * (0.75 + (i % 3) * 0.16),
            0.7 + ((i * 3) % 4) * 0.12,
            Math.sin(a) * 0.55 + 0.1,
          ),
      spin: new Vector3(Math.sin(i * 3.1) * 5, Math.cos(i * 1.7) * 6, Math.sin(i * 5.3) * 4),
      tilt: Math.sin(i * 4.1) * 0.55,
      t: 0,
      v: 0,
      at: keep ? 0.86 + i * 0.05 : (i / n) * 0.8,
    });
  };
  CLUTTER.forEach((f, i) => add(f, i, false));
  KEEP.forEach((f, i) => add(f, i, true));

  const puff = spring(1, 130, 8);
  const lid = spring(1, 60, 7);
  let packed = false;
  let shown = 0;

  return {
    root,
    hand: new Vector3(-0.72, 0.44, 1.06),
    size: 0.5,
    spread: 0.9,
    overpack: (on) => {
      packed = on;
      ctx.announce(
        on ? 'Everything back in. It does not close.' : 'Three things left. That is plenty.',
      );
    },
    update(time, dt, near) {
      // `near` runs 0→1 as the station arrives; the unpacking follows it, so scrolling plays it.
      const goal = packed ? 0 : near;
      shown += clamp(goal - shown, -dt * 1.5, dt * 0.95);
      let inside = 0;
      for (const p of bits) {
        const on = shown > p.at;
        const before = p.t;
        // Out in an arc; clutter shrinks away at the end of it, keepers settle in the air.
        p.v += ((on ? 1 : 0) - p.t) * (p.keep ? 60 : 26) * dt;
        p.v *= Math.exp(-(p.keep ? 8 : 9) * dt);
        p.t += p.v * dt;
        if ((before < 0.05 && p.t >= 0.05) || (before > 0.05 && p.t <= 0.05))
          puff.kick(p.t > before ? -1.6 : 2.4);
        const t = Math.max(0, p.t);
        const k = Math.min(1.05, t);
        inside += 1 - Math.min(1, t);
        const arc = Math.sin(Math.min(1, k) * Math.PI) * (p.keep ? 0.1 : 0.32);
        p.m.position
          .lerpVectors(p.inside, tmp.copy(p.out).setX(p.keep ? p.out.x * this.spread : p.out.x), k)
          .setY(p.inside.y + (p.out.y - p.inside.y) * k + arc);
        const fade = p.keep ? 0.62 + 1.05 * clamp(t * 1.4) : 1 - clamp((t - 0.62) / 0.36);
        p.m.visible = p.keep ? t > 0.02 : fade > 0.01;
        p.m.scale.setScalar(Math.max(0.001, fade));
        if (p.keep) {
          p.m.position.y += Math.sin(time * 1.3 + p.out.x * 9) * 0.008 * k;
          p.m.rotation.set(-0.12, Math.sin(time * 0.7 + p.out.x * 7) * 0.32 + (1 - k) * 5, 0);
        } else p.m.rotation.set(p.spin.x * t, p.spin.y * t, p.tilt + p.spin.z * t);
      }
      const load = inside / bits.length;
      puff.to = 1 + load * 0.09;
      const q = puff.step(dt);
      const quake = packed && load > 0.8 ? Math.sin(time * 34) * 0.006 : 0;
      sack.scale.set(q, 1 + (1 - q) * 0.35, q);
      body.rotation.z = quake;
      lid.to = 0.15 + load * 1.35;
      flap.rotation.x = -lid.step(dt);
    },
  };
}

const tmp = new Vector3();

function extrudeRing() {
  const s = new Build().add(cbox(0.03, 0.005, 0.005, 0.002, 1), steel, 0, 0.011, 0);
  s.add(cbox(0.03, 0.005, 0.005, 0.002, 1), steel, 0, -0.011, 0);
  for (const x of [-0.0125, 0.0125]) s.add(cbox(0.005, 0.025, 0.005, 0.002, 1), steel, x, 0, 0);
  s.add(cbox(0.003, 0.022, 0.003, 0.001, 1), steel, 0, 0, 0.002);
  return s.geometry();
}
