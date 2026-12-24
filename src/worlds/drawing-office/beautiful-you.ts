// A small clinic as a floor plan whose walls grow up out of the paper. A cutting line runs through
// it: tired on one side, calm on the other. A general illustration, not the real building.
import { Matrix4, Shape, Vector3, type BufferGeometry } from 'three';
import { rng } from '../kit';
import { percent, TINT, type Callout, type Exhibit, type Studio } from './exhibit';
import {
  ball,
  box,
  circlePts,
  cyl,
  extrude,
  hole,
  leaf,
  revolve,
  ring,
  roundedRect,
  Spring,
  T,
  tube,
  V,
} from './geo';
import { COBALT, GREEN, INK, InkBuilder, SOFT, type Part, type SurfaceOpts } from './ink';

/** Models are built y-up; this lays the plan on the page with walls growing towards you. */
const PLAN = new Matrix4().makeRotationX(Math.PI / 2);
const X = 3.1;
const Z = 2.05;
const TH = 0.15;
const H = 1.12;
const PART = 0.35; // partition between reception and treatment room

const OLD = {
  wall: '#ddd6c8',
  trim: '#a98f74',
  floor: '#d6cfbd',
  seat: '#93a396',
  wood: '#ab8a68',
};
const NEW = {
  wall: '#fbf6ef',
  trim: '#e6cdb8',
  floor: '#ecd9c0',
  seat: '#e3b49c',
  wood: '#dcb88f',
};

export function beautifulYou(st: Studio): Exhibit {
  const b = new InkBuilder();
  const rand = rng(21);
  const put = (p: Part, g: BufferGeometry, c: string, m = T(), o: SurfaceOpts = {}) =>
    b.add(p, g, c, PLAN.clone().multiply(m), { rough: 0.8, ...o });
  const stroke = (p: Part, pts: Vector3[], w = 0.5, c = SOFT) =>
    b.line(
      p,
      pts.map((v) => v.applyMatrix4(PLAN)),
      w,
      c,
    );

  /** The building itself, once in each state so each has solid walls to cut. */
  const shell = (p: Part, c: typeof OLD, fresh: boolean) => {
    const wall = (x0: number, z0: number, x1: number, z1: number, h = H) => {
      const w = Math.abs(x1 - x0) + TH;
      const d = Math.abs(z1 - z0) + TH;
      const at: [number, number] = [(x0 + x1) / 2, (z0 + z1) / 2];
      put(p, box(w, h, d, 0.008), c.wall, T(at[0], h / 2, at[1]));
      if (h === H) {
        // Walls are cut at waist height, as every plan is, so their tops are hatched.
        put(p, box(w - 0.02, 0.012, d - 0.02, 0.002), '#ffffff', T(at[0], h + 0.004, at[1]), { section: true, line: 0 }); // prettier-ignore
        const len = Math.max(w, d) - 0.02;
        const flat = w > d;
        put(p, box(flat ? len : TH + 0.03, 0.1, flat ? TH + 0.03 : len, 0.01), c.trim, T(at[0], 0.05, at[1]), { line: 0.6 }); // prettier-ignore
      }
    };
    const glazed = (x0: number, z0: number, x1: number, z1: number) => {
      wall(x0, z0, x1, z1, 0.42);
      const flat = z0 === z1;
      const len = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) - TH;
      const mid = T((x0 + x1) / 2, 0.76, (z0 + z1) / 2, 0, flat ? 0 : Math.PI / 2);
      put(p, box(len, 0.68, 0.03, 0.004), TINT.sky, mid, { glass: 0.28, rough: 0.05 });
      const bars = fresh ? 2 : 5;
      for (let i = 0; i <= bars; i++)
        put(p, box(0.035, 0.68, 0.06, 0.004), fresh ? c.wood : '#ffffff', mid.clone().multiply(T(-len / 2 + (len * i) / bars, 0, 0)), { line: 0.7 }); // prettier-ignore
    };
    put(p, box(X * 2 + 0.5, 0.12, Z * 2 + 0.5, 0.02), '#e8ecf2', T(0, -0.07, 0));
    put(p, box(X * 2, 0.02, Z * 2, 0), c.floor, T(0, 0, 0), { line: 0 });
    // Floor: square tiles before, long boards after
    if (fresh)
      for (let i = 1; i < 14; i++) {
        const z = -Z + (i * Z * 2) / 14;
        stroke(p, [V(-X, 0.012, z), V(X, 0.012, z)], 0.35);
        const s = i % 2 ? 0.8 : -0.5;
        for (const x of [-1.9 + s, 0.6 + s, 2.2 + s * 0.5])
          stroke(p, [V(x, 0.012, z), V(x, 0.012, z - (Z * 2) / 14)], 0.35);
      }
    else {
      for (let x = -X + 0.31; x < X; x += 0.31) stroke(p, [V(x, 0.012, -Z), V(x, 0.012, Z)], 0.35);
      for (let z = -Z + 0.31; z < Z; z += 0.31) stroke(p, [V(-X, 0.012, z), V(X, 0.012, z)], 0.35);
    }
    wall(-X, -Z, -2.1, -Z);
    glazed(-2.1 + TH, -Z, -0.5, -Z);
    wall(-0.5 + TH, -Z, 1.0, -Z);
    glazed(1.0 + TH, -Z, 2.4, -Z);
    wall(2.4 + TH, -Z, X, -Z);
    wall(-X, -Z + TH, -X, Z);
    wall(X, -Z + TH, X, Z);
    wall(-X + TH, Z, -2.55, Z);
    glazed(-1.45, Z, -0.2, Z);
    wall(-0.2 + TH, Z, X - TH, Z);
    wall(PART, -Z + TH, PART, 0.35);
    wall(PART, 1.35, PART, Z - TH);
    // Doors, with their swings
    for (const [x, z, a] of [[-2.47, Z, -1.15], [PART, 0.43, 2.45]] as const) // prettier-ignore
      put(p, box(0.86, H * 0.96, 0.06, 0.008), fresh ? c.wood : c.trim, T(x, (H * 0.96) / 2, z, 0, a).multiply(T(0.43, 0, 0))); // prettier-ignore
  };

  // ---------------- Before ----------------
  const old = b.part('old');
  old.era = 1;
  shell(old, OLD, false);
  const chairOld = (x: number, z: number, a: number) => {
    const m = T(x, 0, z, 0, a);
    put(old, box(0.42, 0.09, 0.42, 0.02), OLD.seat, m.clone().multiply(T(0, 0.36, 0)));
    put(old, box(0.42, 0.42, 0.06, 0.02), OLD.seat, m.clone().multiply(T(0, 0.62, -0.2, -0.08)));
    for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) // prettier-ignore
      put(old, box(0.035, 0.34, 0.035, 0.006), TINT.slate, m.clone().multiply(T(i * 0.18, 0.17, k * 0.18)), { line: 0.6 }); // prettier-ignore
  };
  for (let i = 0; i < 4; i++) chairOld(-2.72, -1.35 + i * 0.52, Math.PI / 2);
  put(old, box(1.35, 0.72, 0.5, 0.03), OLD.wood, T(-0.85, 0.36, -0.95));
  put(old, box(1.5, 0.05, 0.62, 0.015), OLD.trim, T(-0.85, 0.74, -0.95));
  put(old, box(0.4, 0.34, 0.36, 0.04), '#cfc8b8', T(-1.05, 0.96, -1.0, 0, 0.3));
  put(old, box(0.3, 0.24, 0.02, 0.01), TINT.navy, T(-1.0, 0.97, -0.82, 0, 0.3));
  put(old, box(0.42, 0.03, 0.16, 0.008), '#cfc8b8', T(-0.95, 0.78, -0.72, 0, 0.3));
  for (let i = 0; i < 3; i++)
    put(old, box(0.24, 0.02 + rand() * 0.03, 0.32, 0.004), '#ffffff', T(-0.45, 0.79 + i * 0.04, -0.95, 0, rand() * 0.6), { line: 0.6 }); // prettier-ignore
  for (const x of [-0.05, 0.1])
    put(old, box(0.14, 0.95, 0.42, 0.012), '#a9aba4', T(x, 0.475, -1.72), { metal: 0.2 });
  put(old, box(0.62, 0.3, 0.42, 0.02), OLD.trim, T(-1.7, 0.15, 0.55));
  for (let i = 0; i < 4; i++)
    put(old, box(0.2, 0.012, 0.27, 0.002), i % 2 ? OLD.seat : '#ffffff', T(-1.82 + i * 0.09, 0.31 + i * 0.012, 0.55, 0, i * 0.4), { line: 0.6 }); // prettier-ignore
  // Treatment room, before
  const bedOld = T(1.95, 0, -0.35);
  put(old, box(0.78, 0.14, 1.9, 0.03), OLD.seat, bedOld.clone().multiply(T(0, 0.62, 0)));
  put(old, box(0.62, 0.1, 0.36, 0.03), '#ffffff', bedOld.clone().multiply(T(0, 0.73, -0.72)));
  for (const s of [-1, 1])
    put(old, box(0.06, 0.55, 1.7, 0.01), TINT.steel, bedOld.clone().multiply(T(s * 0.3, 0.28, 0)), { metal: 0.4 }); // prettier-ignore
  put(old, box(0.5, 0.95, 0.42, 0.03), '#cfc8b8', T(0.82, 0.475, -1.6));
  for (let i = 0; i < 6; i++)
    put(old, cyl(0.028, 0.03, 10, 0.006), i % 3 ? TINT.slate : TINT.red, T(0.68 + (i % 3) * 0.14, 0.955, -1.66 + Math.floor(i / 3) * 0.13), { line: 0.6 }); // prettier-ignore
  put(old, box(0.5, 0.84, 1.3, 0.02), OLD.wood, T(2.78, 0.42, 1.1));
  put(old, box(0.4, 0.05, 0.4, 0.01), TINT.steel, T(1.15, 0.45, 0.95));
  put(old, cyl(0.03, 0.45, 10), TINT.slate, T(1.15, 0, 0.95));
  put(old, box(0.05, 1.05, 1.3, 0.01), '#b7bfae', T(0.95, 0.53, -0.4, 0, 0.18));
  for (let i = -3; i <= 3; i++)
    stroke(old, [V(0.985 - i * 0.035, 0.05, -0.4 + i * 0.18), V(0.985 - i * 0.035, 1.02, -0.4 + i * 0.18)], 0.4); // prettier-ignore

  // ---------------- After ----------------
  const fresh = b.part('fresh');
  fresh.era = -1;
  shell(fresh, NEW, true);
  const plant = (x: number, z: number, h: number, n: number, len: number) => {
    put(
      fresh,
      revolve(
        [
          [0, 0],
          [0.12, 0],
          [0.17, 0.26],
          [0.185, 0.28],
          [0.15, 0.28],
          [0, 0.24],
        ],
        18,
      ),
      '#ffffff',
      T(x, 0, z),
    );
    const g = leaf(len, len * 0.24, 1.0);
    const g2 = leaf(len * 0.75, len * 0.2, 1.5);
    for (let i = 0; i < n; i++)
      put(
        fresh,
        i % 3 ? g : g2,
        i % 2 ? TINT.leaf : TINT.leafDark,
        T(x, 0.24 + h * (0.3 + rand() * 0.7), z, -0.35 - rand() * 0.5, i * 2.4, 0),
        { line: 0.6, lineColor: GREEN },
      );
    put(fresh, cyl(0.014, h, 6, 0), TINT.leafDark, T(x, 0.24, z), { line: 0.6 });
  };
  plant(-2.7, -1.62, 0.5, 13, 0.5);
  plant(-0.12, 1.62, 0.35, 11, 0.42);
  plant(2.68, -1.62, 0.45, 12, 0.46);

  // Curved desk
  const desk = new Shape();
  desk.absarc(0, 0, 0.95, Math.PI * 0.08, Math.PI * 0.92, false);
  desk.absarc(0, 0, 0.6, Math.PI * 0.92, Math.PI * 0.08, true);
  put(fresh, extrude(desk, 0.68, 0.02, 24), '#ffffff', T(-0.85, 0.34, -1.55, Math.PI / 2));
  const top = new Shape();
  top.absarc(0, 0, 1.0, Math.PI * 0.07, Math.PI * 0.93, false);
  top.absarc(0, 0, 0.55, Math.PI * 0.93, Math.PI * 0.07, true);
  put(fresh, extrude(top, 0.05, 0.012, 24), NEW.wood, T(-0.85, 0.71, -1.55, Math.PI / 2));
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI * (0.1 + (0.8 * i) / 18);
    stroke(fresh, [V(-0.85 + Math.cos(a) * 0.953, 0.03, -1.55 + Math.sin(a) * 0.953), V(-0.85 + Math.cos(a) * 0.953, 0.66, -1.55 + Math.sin(a) * 0.953)], 0.45); // prettier-ignore
  }
  put(fresh, box(0.34, 0.015, 0.24, 0.004), TINT.steel, T(-0.95, 0.745, -0.8, 0, 0.1), {
    metal: 0.5,
  });
  put(fresh, box(0.34, 0.22, 0.012, 0.004), TINT.steel, T(-0.94, 0.85, -0.69, 0.25, 0.1), { metal: 0.5 }); // prettier-ignore
  put(fresh, revolve([[0, 0], [0.05, 0], [0.075, 0.08], [0.04, 0.17], [0.05, 0.2], [0, 0.2]], 16), NEW.seat, T(-0.35, 0.735, -0.95)); // prettier-ignore
  // Rug, two armchairs, low table
  put(fresh, cyl(0.85, 0.02, 48, 0.006), '#f4e3d4', T(-1.85, 0.01, 0.55));
  stroke(fresh, circlePts(0.76, 48).map((v) => V(v.x - 1.85, 0.034, v.y + 0.55)), 0.5); // prettier-ignore
  for (const [x, z, a] of [
    [-2.45, 0.35, 1.15],
    [-1.75, 1.25, 2.9],
  ] as const) {
    // prettier-ignore
    const m = T(x, 0, z, 0, a);
    const back = new Shape();
    back.absarc(0, 0, 0.36, Math.PI, Math.PI * 2, false);
    back.absarc(0, 0, 0.24, Math.PI * 2, Math.PI, true);
    put(
      fresh,
      extrude(back, 0.46, 0.03, 16),
      NEW.seat,
      m.clone().multiply(T(0, 0.4, 0, Math.PI / 2)),
    );
    put(fresh, cyl(0.29, 0.2, 28, 0.05), '#f0cdb9', m.clone().multiply(T(0, 0.17, 0.03)));
    put(fresh, cyl(0.2, 0.17, 20, 0.02), NEW.wood, m);
  }
  put(fresh, cyl(0.25, 0.03, 32, 0.008), NEW.wood, T(-1.72, 0.32, 0.45));
  put(fresh, cyl(0.03, 0.33, 10, 0), NEW.wood, T(-1.72, 0, 0.45));
  put(fresh, cyl(0.16, 0.03, 24, 0.008), NEW.wood, T(-1.72, 0, 0.45));
  put(fresh, cyl(0.04, 0.07, 14, 0.008), '#ffffff', T(-1.66, 0.35, 0.42));
  // Treatment bed: soft top, blanket, rolled towel
  const bed = T(1.85, 0, -0.3);
  put(fresh, extrude(roundedRect(0.86, 2.0, 0.14), 0.16, 0.035), '#ffffff', bed.clone().multiply(T(0, 0.58, 0, Math.PI / 2))); // prettier-ignore
  put(fresh, extrude(roundedRect(0.9, 1.0, 0.06), 0.05, 0.02), NEW.seat, bed.clone().multiply(T(0, 0.675, 0.46, Math.PI / 2))); // prettier-ignore
  put(fresh, extrude(roundedRect(0.6, 0.34, 0.12), 0.12, 0.05), '#fdf3ea', bed.clone().multiply(T(0, 0.71, -0.74, Math.PI / 2))); // prettier-ignore
  put(fresh, box(0.6, 0.48, 1.5, 0.04), NEW.wood, bed.clone().multiply(T(0, 0.25, 0)));
  put(fresh, cyl(0.075, 0.42, 18, 0.02), '#ffffff', bed.clone().multiply(T(-0.21, 0.77, 0.75, 0, 0, -Math.PI / 2))); // prettier-ignore
  // Stool, trolley, round mirror, lamp
  put(fresh, cyl(0.2, 0.1, 28, 0.03), '#f0cdb9', T(1.12, 0.4, 0.3));
  put(fresh, cyl(0.025, 0.4, 10, 0), TINT.steel, T(1.12, 0, 0.3), { metal: 0.6 });
  put(fresh, cyl(0.16, 0.03, 20), TINT.steel, T(1.12, 0, 0.3), { metal: 0.6 });
  for (const y of [0.16, 0.42, 0.68])
    put(fresh, extrude(roundedRect(0.5, 0.36, 0.06), 0.03, 0.006), y > 0.6 ? NEW.wood : '#ffffff', T(2.72, y, 0.35, Math.PI / 2, 0, Math.PI / 2)); // prettier-ignore
  for (const [x, z] of [
    [2.57, 0.14],
    [2.87, 0.14],
    [2.57, 0.56],
    [2.87, 0.56],
  ])
    // prettier-ignore
    put(fresh, cyl(0.014, 0.7, 8, 0), TINT.steel, T(x, 0, z), { metal: 0.6, line: 0.6 });
  for (const [x, z, h] of [[2.65, 0.2, 0.14], [2.76, 0.28, 0.1], [2.68, 0.42, 0.18], [2.8, 0.5, 0.08]]) // prettier-ignore
    put(fresh, cyl(0.04, h, 12, 0.012), h > 0.12 ? NEW.seat : '#ffffff', T(x, 0.695, z), { line: 0.7 }); // prettier-ignore
  put(fresh, ring(0.3, 0.34, 0.05, 40), NEW.wood, T(PART + 0.09, 0.72, -1.1, 0, 0, -Math.PI / 2));
  put(fresh, cyl(0.3, 0.02, 40, 0), TINT.sky, T(PART + 0.09, 0.72, -1.1, 0, 0, -Math.PI / 2), { metal: 0.9, rough: 0.06 }); // prettier-ignore
  put(fresh, box(1.2, 0.55, 0.42, 0.03), '#ffffff', T(2.2, 0.28, 1.72));
  const basin = new Shape();
  basin.absellipse(0, 0, 0.28, 0.16, 0, Math.PI * 2);
  basin.holes.push(hole(0.11));
  put(fresh, extrude(basin, 0.1, 0.02, 24), TINT.white, T(2.2, 0.6, 1.72, Math.PI / 2));
  put(fresh, tube([V(1.0, 0, 1.55), V(1.0, 0.95, 1.55), V(1.1, 1.18, 1.45), V(1.3, 1.12, 1.2)], 0.014, 24, 6), TINT.slate, undefined, { line: 0.7 }); // prettier-ignore
  put(fresh, cyl(0.16, 0.03, 20), TINT.slate, T(1.0, 0, 1.55));
  put(fresh, ball(0.12, 20), '#fff4dc', T(1.32, 1.06, 1.17), { rough: 0.4 });

  // The cutting line, as a sheet of glass with arrows
  const plane = b.part('plane');
  put(plane, box(0.012, H + 0.75, Z * 2 + 1.0, 0), TINT.cobalt, T(0, (H + 0.75) / 2 - 0.1, 0), {
    glass: 0.13,
    lineColor: COBALT,
    line: 1.1,
  });
  for (const s of [-1, 1]) {
    const z = s * (Z + 0.5);
    stroke(plane, [V(0, H + 0.65, z), V(-0.42, H + 0.65, z)], 1.8, COBALT);
    stroke(plane, [V(-0.24, H + 0.65, z - 0.08), V(-0.42, H + 0.65, z), V(-0.24, H + 0.65, z + 0.08)], 1.8, COBALT); // prettier-ignore
  }

  const model = b.build(st.shared);
  const cut = new Spring(0.1, 0.1, 70, 12);
  const gap = new Spring(0, 0, 60, 11);
  const uCut = model.u.uCut.value as Vector3;
  let value = 0.52;
  const at = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(PLAN);
  const left = (x: number) => () => (cut.x > x + 0.1 ? 1 : 0);
  const right = (x: number) => () => (cut.x < x - 0.1 ? 1 : 0);

  const callouts: Callout[] = [
    { text: 'After', side: 'left', part: fresh, at: at(-X, H, 0.2), phone: true, show: left(-X + 0.4) }, // prettier-ignore
    { text: 'Soft chairs', side: 'left', part: fresh, at: at(-2.45, 0.6, 0.35), show: left(-2) }, // prettier-ignore
    { text: 'Before', side: 'right', part: old, at: at(X, H, 0.2), phone: true, show: right(X - 0.4) }, // prettier-ignore
    { text: 'Why the drawers?', side: 'right', part: old, at: at(2.78, 0.84, 1.3), show: () => (st.ctx.width < 1200 ? 0 : right(2.4)()) }, // prettier-ignore
    { text: 'Cutting line A–A', side: 'right', part: plane, at: at(0, H + 0.65, -Z - 0.5) },
  ];

  return {
    model,
    fit: { w: 7.1, h: 5.6 },
    clear: 8.2,
    up: 'z',
    yaw: 0.2,
    lean: 0,
    tilt: 0.86,
    float: 0.12,
    hint: 'Slide the cutting line',
    callouts,
    annotate(pen) {
      pen.dim([-X - 0.08, -Z - 0.25], [X + 0.08, -Z - 0.25], -0.5, 'A');
      pen.dim([X + 0.25, -Z], [X + 0.25, Z], -0.42, 'B');
      for (const [x, y, r, a0, a1] of [
        [-2.47, -Z, 0.86, 0, 1.15],
        [PART, -0.43, 0.86, -Math.PI / 2, -2.45],
      ] as const)
        // prettier-ignore
        pen.arc(x, y, r, a0, a1, { w: 0.6, c: SOFT, dash: 1 });
      pen.text('Same walls. Fewer things in them.', -2.6, -3.35, 0.32, {
        face: 'hand',
        c: 3,
        rot: 0.02,
      });
      pen.text('An illustration, not the real floor plan. NOT TO SCALE', 0, -3.85, 0.18, { align: 'centre', c: SOFT }); // prettier-ignore
      pen.text('Reception', -1.1, 0.0, 0.16, { align: 'centre', c: INK });
      pen.text('Treatment', 1.25, -1.35, 0.16, { align: 'centre', c: INK });
    },
    controls: [
      {
        kind: 'range',
        id: 'cut',
        label: 'Move the cutting line',
        value,
        min: 0,
        max: 1,
        step: 0.01,
        format: (v) => `${percent(v)} new`,
        onChange: (v) => (value = v),
      },
    ],
    update(dt, _t, lift) {
      cut.target = (value * 2 - 1) * (X + 0.32);
      gap.target = lift > 0.5 && Math.abs(cut.target) < X + 0.2 ? 0.26 : 0;
      for (const s of [cut, gap]) if (st.ctx.reduced) s.snap(s.target); else s.step(dt); // prettier-ignore
      uCut.set(cut.x, Math.max(0, gap.x), 1);
      plane.position.x = cut.x;
      plane.alpha = lift;
    },
  };
}
