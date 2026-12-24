// A running watch, no brand on it, that comes apart layer by layer. A sample run rises out of its
// face as a contour model, with a small wooden runner to follow.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Matrix4,
  CircleGeometry,
  Shape,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { clamp, damp, smoothstep } from '../kit';
import { percent, stagger, TINT, type Callout, type Exhibit, type Studio } from './exhibit';
import { buildFigure, runPose } from './figure';
import { ball, box, circlePts, cyl, disc, extrude, hole, revolve, ring, roundedRect, Spring, T, V } from './geo'; // prettier-ignore
import { COBALT, InkBuilder, RED, SOFT, type Part, type SurfaceOpts } from './ink';

/** Built y-up; laid on the page so the layers lift towards you. */
const PLAN = new Matrix4().makeRotationX(Math.PI / 2);
const R = 1.28;
const LAND = 1.0;

/** The sample route: a loop, as angle to radius. Made up. */
const routeAt = (s: number): [number, number] => {
  const a = s * Math.PI * 2 + 0.6;
  const r = 0.62 + 0.13 * Math.sin(a * 2 + 0.7) + 0.07 * Math.sin(a * 3 + 2.1);
  return [Math.cos(a) * r, Math.sin(a) * r];
};
const climb = (s: number) => {
  const a = s * Math.PI * 2;
  return 0.26 + 0.2 * Math.sin(a - 1.3) + 0.085 * Math.sin(a * 3 + 0.4) + 0.035 * Math.sin(a * 5);
};
const ROUTE = Array.from({ length: 160 }, (_, i) => {
  const [x, z] = routeAt(i / 160);
  return { x, z, h: climb(i / 160) };
});
function land(x: number, z: number): number {
  let sum = 0;
  let w = 0;
  let near = 9;
  for (const p of ROUTE) {
    const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
    near = Math.min(near, d2);
    const k = 1 / (d2 * d2 + 0.0002);
    sum += p.h * k;
    w += k;
  }
  const d = Math.sqrt(near);
  const ridge = (sum / w) * (0.42 + 0.58 * Math.exp(-((d / 0.17) ** 2)));
  const edge = smoothstep(LAND, LAND - 0.22, Math.hypot(x, z));
  return 0.03 + ridge * (0.25 + 0.75 * edge) + 0.02 * Math.sin(x * 9) * Math.cos(z * 8) * edge;
}

export function stride(st: Studio): Exhibit {
  const b = new InkBuilder();
  const seg = st.low ? 40 : 72;
  const put = (p: Part, g: BufferGeometry, c: string, m = T(), o: SurfaceOpts = {}) =>
    b.add(p, g, c, PLAN.clone().multiply(m), o);
  const stroke = (p: Part, pts: Vector3[], w = 0.6, c = SOFT) =>
    b.line(p, pts.map((v) => v.clone().applyMatrix4(PLAN)), w, c); // prettier-ignore

  // Strap: two tapering lengths, one with the buckle
  const strap = b.part('strap');
  const band = (dir: number, len: number) => {
    const n = 18;
    const row = (i: number) => {
      const t = i / n;
      const w = 0.56 - 0.13 * smoothstep(0, 0.5, t) - (dir > 0 ? 0.12 * smoothstep(0.93, 1, t) : 0);
      return { z: dir * (R - 0.02 + len * t), y: 0.02 - 0.5 * t * t, w, th: 0.1 - 0.03 * t };
    };
    const pos: number[] = [];
    const quad = (a: Vector3, c: Vector3, d: Vector3, e: Vector3) => {
      const q = dir > 0 ? [a, c, d, a, d, e] : [a, d, c, a, e, d];
      q.forEach((v) => pos.push(v.x, v.y, v.z));
    };
    for (let i = 0; i < n; i++) {
      const p = row(i);
      const q = row(i + 1);
      const c = (r: typeof p, sx: number, up: number) => V(sx * r.w, r.y + up * r.th, r.z);
      quad(c(p, -1, 1), c(q, -1, 1), c(q, 1, 1), c(p, 1, 1));
      quad(c(p, 1, -1), c(q, 1, -1), c(q, -1, -1), c(p, -1, -1));
      quad(c(p, 1, 1), c(q, 1, 1), c(q, 1, -1), c(p, 1, -1));
      quad(c(p, -1, -1), c(q, -1, -1), c(q, -1, 1), c(p, -1, 1));
      if (i === n - 1) quad(c(q, -1, 1), c(q, -1, -1), c(q, 1, -1), c(q, 1, 1));
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    put(strap, g, TINT.cobalt, undefined, { rough: 0.75 });
    for (const s of [-1, 1])
      stroke(strap, Array.from({ length: n + 1 }, (_, i) => row(i)).map((r) => V(s * (r.w - 0.07), r.y + r.th + 0.004, r.z)), 0.5); // prettier-ignore
    return row;
  };
  const tail = band(1, 1.85);
  const head = band(-1, 1.45);
  for (let i = 0; i < 8; i++) {
    const r = tail(6.5 + i * 1.25);
    put(strap, ring(0.03, 0.055, 0.02, 16), TINT.navy, T(0, r.y + r.th - 0.008, r.z, r.y < -0.05 ? 0.35 : 0.2), { line: 0.8 }); // prettier-ignore
  }
  const end = head(18);
  const frame = roundedRect(1.02, 0.42, 0.08);
  frame.holes.push(roundedRect(0.84, 0.24, 0.04) as never);
  put(strap, extrude(frame, 0.07, 0.014), TINT.steel, T(0, end.y, end.z - 0.1, Math.PI / 2 - 0.45), { metal: 0.8, rough: 0.25 }); // prettier-ignore
  put(strap, box(0.06, 0.05, 0.4, 0.012), TINT.steel, T(0, end.y + 0.06, end.z - 0.08, 0.45), { metal: 0.8, rough: 0.25 }); // prettier-ignore
  put(strap, box(0.98, 0.26, 0.16, 0.04), TINT.cobalt, T(0, head(13).y, head(13).z, 0.35), { rough: 0.75 }); // prettier-ignore

  // Case: a hollow ring with lugs, crown and four pushers
  const shell = b.part('case');
  put(
    shell,
    revolve(
      [
        [0.98, -0.2],
        [1.16, -0.24],
        [1.27, -0.16],
        [R, -0.02],
        [R, 0.12],
        [1.22, 0.19],
        [1.06, 0.19],
        [1.06, 0.06],
        [0.98, 0.04],
      ],
      seg,
      { closed: true },
    ),
    TINT.slate,
    undefined,
    { metal: 0.35, rough: 0.38 },
  );
  for (const s of [-1, 1])
    for (const x of [-1, 1])
      put(shell, box(0.16, 0.26, 0.42, 0.05), TINT.slate, T(x * 0.64, -0.06, s * 1.2, s * 0.22, x * s * -0.12), { metal: 0.35, rough: 0.4 }); // prettier-ignore
  for (const [a, w] of [
    [0.62, 0],
    [0, 1],
    [-0.62, 0],
    [Math.PI - 0.62, 0],
    [Math.PI + 0.62, 0],
  ]) {
    // prettier-ignore
    const m = T(0, 0, 0, 0, a, 0).multiply(T(R - 0.02, 0.0, 0, 0, 0, -Math.PI / 2));
    put(shell, cyl(w ? 0.1 : 0.075, w ? 0.17 : 0.12, 20, 0.02), w ? TINT.steel : TINT.navy, m, { metal: 0.7, rough: 0.25 }); // prettier-ignore
    if (w)
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2;
        stroke(shell, [0.03, 0.14].map((y) => V(Math.cos(t) * 0.101, y, Math.sin(t) * 0.101).applyMatrix4(m)), 0.5); // prettier-ignore
      }
  }

  // Bezel, graduated
  const bezel = b.part('bezel');
  put(bezel, revolve([[1.02, 0.19], [1.24, 0.19], [1.22, 0.27], [1.08, 0.31], [1.02, 0.28]], seg, { closed: true }), TINT.steel, undefined, { metal: 0.75, rough: 0.25 }); // prettier-ignore
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const [r0, r1] = i % 5 ? [1.13, 1.18] : [1.1, 1.2];
    const y = (r: number) => 0.31 - ((r - 1.08) / 0.14) * 0.04 + 0.004;
    stroke(bezel, [r0, r1].map((r) => V(Math.cos(a) * r, y(r), Math.sin(a) * r)), i % 5 ? 0.5 : 1.1, 0); // prettier-ignore
  }
  const glass = b.part('glass');
  put(glass, cyl(1.02, 0.07, seg, 0.02), TINT.sky, T(0, 0.2, 0), { glass: 0.16, rough: 0.02 });

  // Display, with the sample run on it
  const screen = b.part('display');
  put(screen, cyl(1.03, 0.05, seg, 0.01), TINT.navy, T(0, 0.12, 0), { rough: 0.3 });
  put(screen, box(0.26, 0.012, 0.42, 0.002), '#d9a24a', T(0.25, 0.115, 0.98), { line: 0.8 });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = st.low ? 512 : 1024;
  const face = new CanvasTexture(canvas);
  face.colorSpace = SRGBColorSpace;
  face.anisotropy = 8;
  drawFace(canvas, 0);
  put(screen, new CircleGeometry(1, seg).rotateX(-Math.PI / 2), '#ffffff', T(0, 0.174, 0), { map: true, rough: 0.25, line: 0 }); // prettier-ignore

  // Main board: round, notched, with shielded chips and an antenna trace
  const board = b.part('board');
  const pcb = disc(0.94);
  for (const a of [0.7, 2.5, 4.4])
    pcb.holes.push(hole(0.05, Math.cos(a) * 0.82, Math.sin(a) * 0.82));
  put(board, extrude(pcb, 0.045, 0.006, 40), '#4d7f78', T(0, 0.02, 0, Math.PI / 2), { rough: 0.5 });
  const chips: [number, number, number, number, string][] = [
    [-0.28, -0.22, 0.52, 0.46, TINT.steel],
    [0.34, -0.34, 0.34, 0.34, TINT.navy],
    [0.36, 0.14, 0.26, 0.4, TINT.steel],
    [-0.36, 0.34, 0.3, 0.22, TINT.navy],
    [0.02, 0.42, 0.22, 0.22, TINT.navy],
  ];
  for (const [x, z, w, d, c] of chips) {
    put(board, box(w, 0.07, d, 0.01), c, T(x, 0.075, z), { metal: c === TINT.steel ? 0.7 : 0, rough: 0.35 }); // prettier-ignore
    if (c === TINT.navy)
      for (let i = 0; i < 5; i++)
        for (const s of [-1, 1])
          put(board, box(0.02, 0.012, 0.05, 0), TINT.steel, T(x - w / 2 + (w * (i + 0.5)) / 5, 0.05, z + (s * d) / 2 + s * 0.02), { line: 0.4 }); // prettier-ignore
  }
  for (let i = 0; i < 16; i++)
    put(board, box(0.05, 0.03, 0.028, 0.004), i % 3 ? TINT.wood : '#ffffff', T(-0.62 + (i % 4) * 0.09, 0.057, 0.05 + Math.floor(i / 4) * 0.07 - 0.1), { line: 0.45 }); // prettier-ignore
  stroke(board, circlePts(0.88, 40, 0.9, 4.2).map((v) => V(v.x, 0.047, v.y)), 1.2, 2); // prettier-ignore
  for (let i = 0; i < 7; i++)
    stroke(board, [V(-0.02 + i * 0.03, 0.047, -0.1), V(-0.02 + i * 0.03, 0.047, 0.02 + i * 0.03), V(0.2, 0.047, 0.24 + i * 0.025)], 0.4); // prettier-ignore

  const battery = b.part('battery');
  put(battery, extrude(roundedRect(1.18, 1.0, 0.1), 0.16, 0.025), TINT.pale, T(0, -0.08, 0, Math.PI / 2), { metal: 0.3, rough: 0.4 }); // prettier-ignore
  put(battery, box(1.0, 0.012, 0.16, 0.002), TINT.cobalt, T(0, 0.003, -0.3), { line: 0.6 });
  put(battery, box(0.3, 0.014, 0.1, 0.002), '#d9a24a', T(0.3, 0.0, 0.5), { line: 0.6 });

  // Sensor back: cover, window, two lights and a photodiode
  const back = b.part('back');
  put(back, revolve([[0, -0.3], [0.52, -0.3], [0.78, -0.26], [1.0, -0.2], [0.98, -0.17], [0, -0.17]], seg), TINT.slate, undefined, { metal: 0.35, rough: 0.4 }); // prettier-ignore
  put(back, cyl(0.46, 0.05, 40, 0.012), TINT.navy, T(0, -0.35, 0), { rough: 0.12 });
  put(back, cyl(0.72, 0.03, 40, 0.008), TINT.steel, T(0, -0.17, 0), { metal: 0.5, rough: 0.3 });
  for (const [x, z] of [[-0.2, 0], [0.2, 0], [0, 0.2], [0, -0.2]]) // prettier-ignore
    put(back, box(0.13, 0.02, 0.13, 0.008), x ? '#54c184' : TINT.white, T(x, -0.13, z), { line: 0.8 }); // prettier-ignore
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    put(back, cyl(0.045, 0.03, 12, 0.008), TINT.steel, T(Math.cos(a) * 0.88, -0.18, Math.sin(a) * 0.88), { metal: 0.7, line: 0.8 }); // prettier-ignore
  }

  // ---- The run: contour model, route, elevation plate and runner ----
  const terrain = b.part('terrain');
  const rings = st.low ? 22 : 40;
  const spokes = st.low ? 48 : 96;
  const pos: number[] = [];
  const idx: number[] = [];
  const heights: number[] = [];
  for (let i = 0; i <= rings; i++)
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2;
      const r = (i / rings) * LAND;
      const h = land(Math.cos(a) * r, Math.sin(a) * r);
      heights.push(h);
      pos.push(Math.cos(a) * r, h, Math.sin(a) * r);
    }
  for (let i = 0; i < rings; i++)
    for (let k = 0; k < spokes; k++) {
      const n = (k + 1) % spokes;
      const [p, q, u, v] = [i * spokes + k, i * spokes + n, (i + 1) * spokes + n, (i + 1) * spokes + k]; // prettier-ignore
      idx.push(p, q, u, p, u, v);
    }
  const surface = new BufferGeometry();
  surface.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  surface.setIndex(idx);
  surface.computeVertexNormals();
  put(terrain, surface, '#eef2ea', undefined, { rough: 0.85, line: 0 });
  const wall: number[] = [];
  for (let k = 0; k < spokes; k++) {
    const p = (i: number, top: boolean) => {
      const a = (i / spokes) * Math.PI * 2;
      return [
        Math.cos(a) * LAND,
        top ? heights[rings * spokes + (i % spokes)] : 0,
        Math.sin(a) * LAND,
      ];
    };
    wall.push(...p(k, false), ...p(k, true), ...p(k + 1, true), ...p(k, false), ...p(k + 1, true), ...p(k + 1, false)); // prettier-ignore
  }
  const skirt = new BufferGeometry();
  skirt.setAttribute('position', new BufferAttribute(new Float32Array(wall), 3));
  skirt.computeVertexNormals();
  put(terrain, skirt, TINT.white, undefined, { section: true });
  contours(st.low ? 48 : 80, (p, q, major) => stroke(terrain, [p, q], major ? 0.75 : 0.4, major ? COBALT : SOFT)); // prettier-ignore
  const path = Array.from({ length: 161 }, (_, i) => {
    const q = ROUTE[i % 160];
    return V(q.x, land(q.x, q.z) + 0.012, q.z);
  });
  stroke(terrain, path, 3.4, RED);

  const plate = b.part('plate');
  const prof = new Shape();
  prof.moveTo(-0.95, 0);
  for (let i = 0; i <= 60; i++) prof.lineTo(-0.95 + (1.9 * i) / 60, 0.08 + climb(i / 60) * 1.05);
  prof.lineTo(0.95, 0);
  prof.closePath();
  put(plate, extrude(prof, 0.05, 0.006), '#ffffff', T(0, 0, -1.12), { section: true });
  const bead = b.part('bead', plate);
  put(bead, ball(0.05, 16), TINT.red, undefined, { rough: 0.3 });

  const holder = b.part('holder');
  const lean = b.part('lean', holder);
  lean.quaternion.setFromRotationMatrix(PLAN);
  const runner = buildFigure(b, lean, { seg: st.low ? 8 : 12 });
  runner.root.scale.setScalar(0.52);

  const model = b.build(st.shared, { map: face });
  const draw = model.lineUniforms.uDraw as { value: number };

  let apart = 0;
  let follow = 0;
  const e = new Spring(0, 0, 60, 11);
  const rise = new Spring(0, 0, 70, 9);
  let s = 0;
  let phase = 0;
  let speed = 0;
  let shownAt = -1;
  const p3 = new Vector3();
  const mid = V();

  const up = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(PLAN);
  const whenApart = () => smoothstep(0.12, 0.4, e.x);
  const callouts: Callout[] = [
    { text: 'Bezel', side: 'right', part: bezel, at: up(1.2, 0.28, 0.1) },
    { text: 'Glass', side: 'right', part: glass, at: up(1.0, 0.22, 0.1), show: whenApart, phone: true }, // prettier-ignore
    { text: 'Display', side: 'right', part: screen, at: up(1.02, 0.14, 0.1), show: whenApart, phone: true }, // prettier-ignore
    { text: 'Case and strap', side: 'right', part: shell, at: up(1.26, 0.0, 0.3) },
    { text: 'Main board', side: 'right', part: board, at: up(0.93, 0.02, 0.1), show: whenApart, phone: true }, // prettier-ignore
    { text: 'Battery', side: 'right', part: battery, at: up(0.58, -0.08, 0.2), show: whenApart, phone: true }, // prettier-ignore
    { text: 'Sensor back', side: 'right', part: back, at: up(0.92, -0.2, 0.2), show: whenApart, phone: true }, // prettier-ignore
    { text: 'Sample run', side: 'left', part: terrain, at: up(-0.8, 0.2, 0.4), show: () => smoothstep(0.1, 0.5, rise.x), phone: true }, // prettier-ignore
    { text: 'Climb, start to finish', side: 'left', part: plate, at: up(-0.7, 0.3, -1.12), show: () => smoothstep(0.1, 0.5, rise.x) }, // prettier-ignore
  ];

  return {
    model,
    fit: { w: 4.0, h: 6.0 },
    up: 'z',
    yaw: 0.42,
    lean: 0.06,
    tilt: 0.9,
    float: 1.5,
    hint: 'Follow the run',
    callouts,
    annotate(pen) {
      pen.cross(0, 0, 1.75, 3.35);
      pen.dim([R, 0], [-R, 0], 3.35, 'A', { gap: 1.4 });
      pen.dim([R + 0.2, -R], [R + 0.2, R], -0.5, 'B');
      pen.text('NOT TO SCALE', 1.25, -2.9, 0.18, { c: SOFT });
      // Smaller windows have no room for the margin notes beside the controls
      if (st.ctx.width < 1200) return;
      pen.text('The map and', -3.0, -1.7, 0.3, { face: 'hand', c: RED, rot: 0.05 });
      pen.text('the honest bit.', -2.95, -2.08, 0.3, { face: 'hand', c: RED, rot: 0.05 });
      pen.text('No paywall.', -2.8, -2.46, 0.3, { face: 'hand', c: RED, rot: 0.05 });
    },
    controls: [
      {
        kind: 'range',
        id: 'apart',
        label: 'Pull it apart',
        value: 0,
        min: 0,
        max: 1,
        step: 0.01,
        format: percent,
        onChange: (v) => (apart = v),
      },
      {
        kind: 'range',
        id: 'run',
        label: 'Follow the run',
        value: 0,
        min: 0,
        max: 1,
        step: 0.005,
        format: (v) => `${percent(v)} of a sample run`,
        onChange: (v) => (follow = v),
      },
    ],
    update(dt) {
      const still = st.ctx.reduced;
      e.target = apart;
      rise.target = follow > 0.004 ? 1 : 0;
      for (const q of [e, rise]) if (still) q.snap(q.target); else q.step(dt); // prettier-ignore
      const was = s;
      s = still ? follow : damp(s, follow, 7, dt);
      speed = damp(speed, Math.abs(s - was) / Math.max(dt, 0.004), 10, dt);
      phase += Math.abs(s - was) * 95 + (still ? 0 : dt * 1.2 * Math.min(1, speed * 4));

      const x = e.x;
      const r = Math.max(0, rise.x);
      const lift = (i: number) => stagger(x, i, 7);
      // z is "off the page" here, because the plan lies flat
      bezel.position.z = 1.75 * lift(0);
      glass.position.z = 1.2 * lift(1);
      screen.position.z = 0.55 * lift(2);
      board.position.z = -0.62 * lift(3);
      battery.position.z = -1.1 * lift(4);
      back.position.z = -1.6 * lift(5);
      glass.alpha = 1 - clamp(r);
      model.root.scale.setScalar(1 - 0.24 * clamp(x));
      model.root.position.z = 0.35 * clamp(x);

      const base = 0.19 + screen.position.z;
      for (const q of [terrain, plate]) {
        q.position.z = base;
        q.scale.set(1, 1, Math.max(0.0001, r));
        q.alpha = r > 0.02 ? 1 : 0;
      }
      terrain.scale.setScalar(Math.max(0.0001, r * 0.98));
      plate.position.y = 0;
      const f = s * 160;
      const i = Math.floor(f) % 160;
      p3.lerpVectors(path[i], path[i + 1], f - Math.floor(f));
      const ahead = path[(i + 3) % 160];
      holder.position.set(p3.x * r, -p3.z * r, base + p3.y * r);
      holder.scale.setScalar(Math.max(0.0001, r));
      holder.alpha = r > 0.02 ? 1 : 0;
      mid.copy(ahead).sub(p3);
      runner.root.rotation.y = Math.atan2(mid.x, mid.z);
      runPose(runner, phase * 1.6, 1);
      runner.root.position.y = Math.abs(Math.sin(phase * 1.6)) * 0.035;
      bead.position.set(-0.95 + 1.9 * s, 1.12, 0.1 + climb(s) * 1.05);
      bead.scale.set(1, 1, 1 / Math.max(0.2, r));
      bead.alpha = plate.alpha;
      draw.value = r > 0.02 ? Math.max(0.0001, s) : 0;
      const step = Math.round(s * 100);
      if (step !== shownAt) {
        shownAt = step;
        drawFace(canvas, s);
        face.needsUpdate = true;
      }
    },
    dispose: () => face.dispose(),
  };
}

function drawFace(c: HTMLCanvasElement, s: number): void {
  const g = c.getContext('2d')!;
  const k = c.width / 512;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = '#22304f';
  g.fillRect(0, 0, 512, 512);
  const line = (upTo: number, style: string, w: number) => {
    g.beginPath();
    for (let i = 0; i <= Math.round(160 * upTo); i++) {
      const q = ROUTE[i % 160];
      g.lineTo(256 + q.x * 215, 268 + q.z * 215);
    }
    g.strokeStyle = style;
    g.lineWidth = w;
    g.lineJoin = g.lineCap = 'round';
    g.stroke();
  };
  line(1, '#6f86c4', 7);
  line(s, '#ff8a6b', 11);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.font = "600 38px 'National Park', sans-serif";
  g.fillText('Sample run', 256, 262);
  g.font = "600 30px 'National Park', sans-serif";
  g.fillStyle = '#a9bbf5';
  g.fillText(s > 0.002 ? percent(s) : 'Ready', 256, 304);
}

/** Marching squares: contour lines across the land at even heights. */
function contours(n: number, seg: (a: Vector3, b: Vector3, major: boolean) => void): void {
  const step = (LAND * 2) / n;
  const grid: number[][] = [];
  for (let i = 0; i <= n; i++) {
    grid.push([]);
    for (let j = 0; j <= n; j++) grid[i].push(land(-LAND + i * step, -LAND + j * step));
  }
  for (let level = 1; level < 14; level++) {
    const h = level * 0.045;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = -LAND + i * step;
        const z = -LAND + j * step;
        if (Math.hypot(x + step / 2, z + step / 2) > LAND - step) continue;
        const v = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
        const cx = [x, x + step, x + step, x];
        const cz = [z, z, z + step, z + step];
        const cut: Vector3[] = [];
        for (let q = 0; q < 4; q++) {
          const w = (q + 1) % 4;
          if (v[q] > h === v[w] > h) continue;
          const t = (h - v[q]) / (v[w] - v[q]);
          cut.push(V(cx[q] + (cx[w] - cx[q]) * t, h + 0.004, cz[q] + (cz[w] - cz[q]) * t));
        }
        if (cut.length >= 2) seg(cut[0], cut[1], level % 4 === 0);
        if (cut.length === 4) seg(cut[2], cut[3], level % 4 === 0);
      }
  }
}
