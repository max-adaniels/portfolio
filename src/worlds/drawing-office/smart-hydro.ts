// A vertical hydroponic tower, drawn in half section: the front right quarter is cut away so you can
// see the riser, the drip plates and the tank. General arrangement only, not the real unit.
import { InstancedMesh, Matrix4, MeshBasicMaterial, PointLight, Quaternion, Vector3 } from 'three';
import { clamp, damp, lerp, rng, smoothstep } from '../kit';
import { percent, stagger, TINT, type Callout, type Exhibit, type Studio } from './exhibit';
import {
  ball,
  box,
  circlePts,
  cyl,
  extrude,
  leaf,
  revolve,
  revolveCaps,
  ring,
  roundedRect,
  Spring,
  T,
  tube,
  V,
} from './geo';
import { COBALT, FLOW, GREEN, InkBuilder, RED, SOFT, type Part } from './ink';
import { Shape } from 'three';

const CUT_FROM = Math.PI / 2;
const CUT_TO = Math.PI * 2;
const FLOORS = 5;
const PITCH = 0.62;
const BASE = -1.5;

export function smartHydro(st: Studio): Exhibit {
  const b = new InkBuilder();
  const seg = st.low ? 24 : 36;
  const cutAway = (p: Part, profile: [number, number][], color: string, y: number, rough = 0.6) => {
    b.add(
      p,
      revolve(profile, seg, { closed: true, from: CUT_FROM, to: CUT_TO }),
      color,
      T(0, y, 0),
      { rough },
    );
    b.add(p, revolveCaps(profile, CUT_FROM, CUT_TO), TINT.white, T(0, y, 0), { section: true });
  };

  // Tank
  const tank = b.part('tank');
  cutAway(
    tank,
    [
      [0, 0],
      [0.84, 0],
      [0.92, 0.07],
      [0.99, 0.82],
      [1.06, 0.84],
      [1.06, 0.92],
      [0.92, 0.92],
      [0.85, 0.12],
      [0, 0.08],
    ],
    TINT.white,
    -2.62,
  );
  for (let i = 0; i < 6; i++)
    b.add(tank, cyl(0.09, 0.1, 14), TINT.slate, T(Math.sin(i * 1.05 + 1.7) * 0.68, -2.72, Math.cos(i * 1.05 + 1.7) * 0.68)); // prettier-ignore
  const pool = b.part('pool');
  b.add(
    pool,
    revolve(
      [
        [0, 0],
        [0.87, 0],
        [0.91, 0.52],
        [0, 0.52],
      ],
      seg,
      { from: CUT_FROM, to: CUT_TO },
    ),
    TINT.cobalt,
    T(0, -2.53, 0),
    { glass: 0.34, rough: 0.1, lineColor: COBALT, line: 0.7 },
  );
  b.add(
    pool,
    revolveCaps(
      [
        [0, 0],
        [0.87, 0],
        [0.91, 0.52],
        [0, 0.52],
      ],
      CUT_FROM,
      CUT_TO,
    ),
    TINT.cobalt,
    T(0, -2.53, 0),
    { glass: 0.28, line: 0 },
  );

  // Pump, sitting on the tank floor
  const pump = b.part('pump');
  b.add(pump, box(0.42, 0.26, 0.34, 0.04), TINT.navy, T(0, -2.4, 0), { rough: 0.5 });
  b.add(pump, cyl(0.1, 0.12, 18), TINT.slate, T(0, -2.27, 0));
  for (let i = -2; i <= 2; i++)
    b.add(pump, box(0.03, 0.17, 0.02, 0.005), TINT.slate, T(i * 0.07, -2.4, 0.175), { line: 0.6 });

  // Lid
  const lid = b.part('lid');
  cutAway(
    lid,
    [
      [0.2, 0],
      [1.09, 0],
      [1.09, 0.07],
      [0.52, 0.13],
      [0.47, 0.2],
      [0.2, 0.2],
    ],
    TINT.pale,
    -1.7,
  );
  b.add(lid, cyl(0.12, 0.08, 20), TINT.cobalt, T(-0.72, -1.62, -0.3), { rough: 0.4 });

  // Riser: a clear tube with the water inside it
  const riser = b.part('riser');
  b.add(riser, ring(0.05, 0.068, 3.98, 16), TINT.sky, T(0, -2.16, 0), { glass: 0.35, rough: 0.05 });
  const column = b.part('column');
  b.add(column, cyl(0.046, 1, 12, 0), TINT.cobalt, undefined, { rough: 0.2, line: 0 });

  // Planting modules
  const profile: [number, number][] = [
    [0.27, 0],
    [0.37, 0],
    [0.37, 0.1],
    [0.33, 0.14],
    [0.33, 0.46],
    [0.41, 0.52],
    [0.41, 0.6],
    [0.37, 0.6],
    [0.36, 0.55],
    [0.285, 0.47],
  ];
  const plate: [number, number][] = [
    [0.075, 0.47],
    [0.3, 0.47],
    [0.3, 0.5],
    [0.075, 0.5],
  ];
  const cup: [number, number][] = [
    [0.105, 0],
    [0.13, 0],
    [0.155, 0.3],
    [0.185, 0.3],
    [0.185, 0.34],
    [0.13, 0.34],
  ];
  const cupGeo = revolve(cup, 18, { closed: true });
  const netGeo = revolve(
    [
      [0, 0.04],
      [0.08, 0.04],
      [0.128, 0.31],
      [0, 0.31],
    ],
    12,
  );
  const leaves = [leaf(0.44, 0.13, 1.15), leaf(0.36, 0.115, 1.5), leaf(0.25, 0.09, 1.9)];
  const rand = rng(7);
  const modules: Part[] = [];
  const plants: { p: Part; seed: number; out: Vector3 }[] = [];
  for (let i = 0; i < FLOORS; i++) {
    const m = b.part(`module${i}`);
    modules.push(m);
    const y = BASE + i * PITCH;
    cutAway(m, profile, i % 2 ? TINT.pale : TINT.white, y);
    cutAway(m, plate, TINT.steel, y);
    const angles = i % 2 ? [Math.PI, Math.PI * 1.5, Math.PI * 1.97] : [2.36, 3.93, 5.5];
    for (const a of angles) {
      const seat = T(0, y + 0.13, 0, 0, a, 0).multiply(T(0, 0, 0.25, 0.8));
      b.add(m, cupGeo, i % 2 ? TINT.pale : TINT.white, seat);
      const p = b.part('plant', m);
      const root = new Vector3(0, 0.3, 0).applyMatrix4(seat);
      p.position.copy(root);
      p.quaternion.setFromRotationMatrix(seat);
      b.add(p, netGeo, TINT.navy, T(0, -0.3, 0), { line: 0.7 });
      const n = st.low ? 7 : 10;
      for (let k = 0; k < n; k++) {
        const g = leaves[k < n * 0.5 ? 0 : k < n * 0.8 ? 1 : 2];
        b.add(
          p,
          g,
          k % 3 ? TINT.leaf : TINT.leafDark,
          T(
            0,
            0.02 + k * 0.012,
            0,
            -0.15 - rand() * 0.25,
            k * 2.4 + rand() * 0.3,
            0,
            0.92 + rand() * 0.2,
          ),
          { rough: 0.8, line: 0.62, lineColor: GREEN },
        );
      }
      plants.push({ p, seed: rand() * 9, out: V(0, 0.32, 0).applyQuaternion(p.quaternion) });
    }
  }

  // Cap and spreader
  const cap = b.part('cap');
  const capY = BASE + FLOORS * PITCH;
  cutAway(
    cap,
    [
      [0.3, 0],
      [0.45, 0],
      [0.45, 0.09],
      [0.38, 0.26],
      [0.2, 0.36],
      [0, 0.39],
      [0, 0.34],
      [0.18, 0.31],
      [0.33, 0.22],
      [0.38, 0.09],
    ],
    TINT.cobalt,
    capY,
    0.35,
  );
  b.add(cap, cyl(0.12, 0.035, 18), TINT.steel, T(0, capY + 0.12, 0), { metal: 0.3 });

  // Grow lights on their own posts
  const lights: Part[] = [];
  for (const s of [-1, 1]) {
    const l = b.part('light');
    lights.push(l);
    l.position.set(s * 1.42, 0, -0.1);
    b.add(l, box(0.16, 3.3, 0.12, 0.03), TINT.pale, T(0, 0.02, 0), { metal: 0.3, rough: 0.4 });
    b.add(l, box(0.5, 0.06, 0.1, 0.015), TINT.steel, T(-s * 0.2, -1.62, 0), { metal: 0.4 });
    b.add(l, box(0.06, 0.22, 0.1, 0.015), TINT.steel, T(-s * 0.42, -1.6, 0), { metal: 0.4 });
    for (let i = -3; i <= 3; i++)
      b.add(l, box(0.05, 0.012, 0.15, 0.003), TINT.slate, T(0, i * 0.46, 0), { line: 0.5 });
  }
  const tubes: Part[] = lights.map((l, i) => {
    const t = b.part('led', l);
    const s = i ? 1 : -1;
    b.add(t, box(0.05, 3.0, 0.075, 0.02), '#fff6dc', T(-s * 0.1, 0.02, 0.02), {
      rough: 0.3,
      line: 0.7,
    });
    return t;
  });
  const rays = lights.map((l, i) => {
    const r = b.part('rays', l);
    const s = i ? 1 : -1;
    for (let k = -5; k <= 5; k++) {
      const y = k * 0.27;
      b.line(r, [V(-s * 0.2, y, 0.02), V(-s * (k % 2 ? 0.42 : 0.52), y, 0.02)], 0.9, RED);
    }
    r.alpha = 0;
    return r;
  });

  // Fan on the right-hand post
  const fan = b.part('fan');
  fan.position.set(1.42, 2.08, 0.12);
  fan.rotation.y = -0.45;
  b.add(fan, ring(0.4, 0.45, 0.16, seg), TINT.white, T(0, 0, -0.08, Math.PI / 2));
  for (const r of [0.13, 0.22, 0.31])
    b.line(fan, circlePts(r, 28, 0, Math.PI * 2, 0.09), 0.6, SOFT);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    b.line(fan, [V(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.09), V(-Math.cos(a) * 0.4, -Math.sin(a) * 0.4, 0.09)], 0.6, SOFT); // prettier-ignore
  }
  b.add(fan, box(0.1, 0.24, 0.1, 0.02), TINT.steel, T(0, -0.5, -0.02));
  const blades = b.part('blades', fan);
  b.add(blades, cyl(0.08, 0.1, 16), TINT.navy, T(0, 0, -0.05, Math.PI / 2));
  const blade = new Shape();
  blade.moveTo(0.05, -0.05);
  blade.bezierCurveTo(0.2, -0.16, 0.34, -0.12, 0.37, 0.02);
  blade.bezierCurveTo(0.3, 0.12, 0.16, 0.1, 0.05, 0.05);
  const bladeGeo = extrude(blade, 0.02, 0.004, 6);
  for (let i = 0; i < 5; i++)
    b.add(blades, bladeGeo, TINT.steel, T(0, 0, 0, 0, 0, i * 1.2566).multiply(T(0, 0, 0, 0.45)));

  // Control box with its ESP32, and the two probes
  const brain = b.part('box');
  brain.position.set(-0.6, -2.12, 0.98);
  brain.rotation.y = -0.42;
  b.add(brain, extrude(roundedRect(0.62, 0.46, 0.05), 0.18, 0.02), TINT.white);
  b.add(brain, box(0.34, 0.22, 0.03, 0.01), TINT.navy, T(-0.06, 0.02, 0.1));
  b.add(brain, box(0.16, 0.14, 0.035, 0.006), TINT.steel, T(-0.1, 0.02, 0.12), {
    metal: 0.7,
    rough: 0.3,
  });
  for (let i = 0; i < 6; i++)
    b.add(brain, box(0.018, 0.018, 0.01, 0.002), TINT.wood, T(-0.2 + i * 0.056, 0.12, 0.116), { line: 0.4 }); // prettier-ignore
  b.add(brain, cyl(0.018, 0.42, 8, 0.004), TINT.navy, T(0.24, 0.2, 0));
  for (const [x, y] of [
    [-0.26, -0.18],
    [0.26, -0.18],
    [-0.26, 0.18],
    [0.26, 0.14],
  ] as const)
    // prettier-ignore
    b.add(brain, cyl(0.02, 0.02, 8, 0.003), TINT.steel, T(x, y, 0.085, Math.PI / 2), { line: 0.5 });
  const led = b.part('led', brain);
  b.add(led, ball(0.03, 10), '#2fa36b', T(0.2, -0.05, 0.1), { line: 0.6 });

  const probes = [-0.98, -0.66].map((a, i) => {
    const p = b.part('probe');
    const x = Math.sin(a) * 0.66;
    const z = Math.cos(a) * 0.66;
    b.add(p, cyl(0.05, 0.22, 14), i ? TINT.red : TINT.cobalt, T(x, -1.62, z), { rough: 0.4 });
    b.add(p, cyl(0.03, 0.62, 12), TINT.pale, T(x, -2.24, z));
    const k = V(x, -1.4, z);
    b.add(
      p,
      tube(
        [
          k,
          k.clone().add(V(-0.03, 0.14, 0.12)),
          V(-0.95 + i * 0.1, -1.55, 1.05),
          V(-0.72 + i * 0.14, -1.86, 1.0),
        ],
        0.014,
        22,
        6,
      ),
      TINT.navy,
      undefined,
      { line: 0.7 },
    );
    return p;
  });

  // The cloud, the phone and the two ways of talking
  const cloud = b.part('cloud');
  cloud.position.set(-1.42, 2.2, 0.1);
  const puff = new Shape();
  puff.moveTo(-0.34, -0.16);
  puff.lineTo(0.34, -0.16);
  puff.absarc(0.34, 0, 0.16, -Math.PI / 2, 1.75, false);
  puff.absarc(0.05, 0.12, 0.25, 0.2, 2.75, false);
  puff.absarc(-0.34, 0, 0.16, 1.35, Math.PI * 1.5, false);
  b.add(cloud, extrude(puff, 0.16, 0.03, 8), TINT.white);
  const link = b.part('link');
  const linkPath = [V(-1.42, 2.02, 0.12), V(-1.72, 1.2, 0.4), V(-1.86, 0, 0.8), V(-1.5, -1.2, 1.1), V(-0.86, -1.78, 1.12)]; // prettier-ignore
  b.line(link, linkPath, 1.5, COBALT, FLOW);
  const snap = b.part('snap');
  snap.position.set(-1.85, 0.3, 0.7);
  for (const s of [-1, 1]) b.line(snap, [V(-0.17, -0.17 * s, 0), V(0.17, 0.17 * s, 0)], 3, RED);
  const phone = b.part('phone');
  phone.position.set(-1.72, -2.1, 1.25);
  phone.rotation.set(-0.12, 0.35, 0.06);
  b.add(phone, extrude(roundedRect(0.4, 0.78, 0.06), 0.06, 0.014), TINT.navy, undefined, {
    rough: 0.3,
  });
  b.add(phone, extrude(roundedRect(0.34, 0.68, 0.03), 0.012, 0.002), TINT.white, T(0, 0, 0.032));
  for (let i = 0; i < 3; i++)
    b.add(phone, box(0.25, 0.13, 0.012, 0.003), i ? TINT.pale : TINT.cobalt, T(0, 0.2 - i * 0.18, 0.042), { line: 0.6 }); // prettier-ignore
  const waves = b.part('waves');
  waves.position.set(-1.34, -2.05, 1.25);
  for (const r of [0.12, 0.21, 0.3])
    b.line(waves, circlePts(r, 14, -0.8, 0.8).map((v) => v.add(V(-0.1, 0, 0))), 1.6, COBALT); // prettier-ignore
  phone.scale.setScalar(0.001);
  for (const p of [waves, snap]) p.alpha = 0;

  const model = b.build(st.shared, {});

  // Drops falling from plate to plate
  const DROPS = st.low ? 54 : 120;
  const dropGeo = ball(0.017, 6, 2.1);
  const dropMat = new MeshBasicMaterial({ color: TINT.cobalt });
  const drops = new InstancedMesh(dropGeo, dropMat, DROPS);
  drops.frustumCulled = false;
  drops.renderOrder = 5;
  drops.visible = false;
  model.group.add(drops);
  const dropSeed = Array.from({ length: DROPS }, () => [rand(), rand() * Math.PI * 2, rand()]);
  const lamps = [-1, 1].map((s) => {
    const l = new PointLight('#ffe6b0', 0, 4.5, 1.4);
    l.position.set(s * 1.1, 0.2, 0.9);
    model.group.add(l);
    return l;
  });

  let apart = 0;
  let pumping = false;
  let lit = false;
  let blowing = false;
  let offline = false;
  const e = new Spring(0, 0, 60, 11);
  const speed = new Spring(0, 0, 5, 4.4);
  const glow = new Spring(0, 0, 200, 14);
  const cutOff = new Spring(0, 0, 120, 13);
  let level = 0;
  let wet = 0;
  let spin = 0;
  let clock = 0;
  const m4 = new Matrix4();
  const pos = new Vector3();
  const one = new Vector3();
  const none = new Quaternion();
  const topY = capY + 0.1;

  const offset = (i: number) => stagger(e.x, i, 9) * (i - 2) * 0.42;

  const callouts: Callout[] = [
    { text: 'Spreader cap', side: 'right', part: cap, at: V(0.2, capY + 0.33, 0.1) },
    { text: 'Fan', side: 'right', part: fan, at: V(0.4, 0.1, 0) },
    { text: 'Drip plate', side: 'right', part: modules[3], at: V(0.2, BASE + 3 * PITCH + 0.5, 0) },
    { text: 'Riser', side: 'right', part: riser, at: V(0.06, -0.2, 0) },
    { text: 'Grow light', side: 'right', part: lights[1], at: V(0.05, -0.75, 0.05) },
    { text: 'Tank and pump', side: 'right', part: pump, at: V(0.2, -2.38, 0.1), phone: true },
    { text: 'Net cup', side: 'left', part: modules[4], at: V(-0.42, BASE + 4 * PITCH + 0.34, 0.4) },
    { text: 'Planting module', side: 'left', part: modules[2], at: V(-0.36, BASE + 2 * PITCH + 0.08, 0.2), phone: true }, // prettier-ignore
    { text: 'Water probes', side: 'left', part: probes[0], at: V(-0.55, -1.42, 0.36) },
    { text: 'ESP32 control box', side: 'left', part: brain, at: V(-0.3, 0, 0.1), phone: true },
  ];

  return {
    model,
    fit: { w: 4.5, h: 6.3 },
    up: 'y',
    yaw: -0.3,
    lean: 1.02,
    tilt: 0.72,
    float: 2.9,
    hint: 'Pull the tower apart',
    callouts,
    annotate(pen) {
      const o = { w: 0.6, c: SOFT };
      pen.path([[0, -3.1], [0, 2.95]], { ...o, dash: 2 }); // prettier-ignore
      pen.dim([1.06, -2.72], [1.06, capY + 0.39], -1.3, 'A', { gap: 0.75 });
      pen.dim([-1.06, -2.72], [1.06, -2.72], -0.55, 'B');
      pen.dim([-0.41, capY + 0.39], [0.41, capY + 0.39], 0.62, 'C');
      pen.text('NOT TO SCALE', 2.6, -2.68, 0.18, { c: SOFT });
      // Smaller windows have no room for the margin notes beside the controls
      if (st.ctx.width < 1200) return;
      pen.text('Works with no signal.', -4.0, -2.1, 0.3, { face: 'hand', c: RED, rot: 0.06 });
      pen.text('That was the brief.', -3.9, -2.5, 0.3, { face: 'hand', c: RED, rot: 0.06 });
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
        kind: 'toggle',
        id: 'pump',
        label: 'Run the pump',
        value: false,
        onChange: (v) => {
          pumping = v;
          st.ctx.announce(v ? 'Pump running' : 'Pump off');
        },
      },
      { kind: 'toggle', id: 'lights', label: 'Lights', value: false, onChange: (v) => (lit = v) },
      { kind: 'toggle', id: 'fan', label: 'Fan', value: false, onChange: (v) => (blowing = v) },
      {
        kind: 'toggle',
        id: 'signal',
        label: 'Cut the signal',
        value: false,
        onChange: (v) => {
          offline = v;
          st.ctx.announce(
            v ? 'Signal cut. The phone talks to the tower over Bluetooth.' : 'Signal back',
          );
        },
      },
    ],
    update(dt, _time, lift) {
      const still = st.ctx.reduced;
      e.target = apart;
      glow.target = lit ? 1 : 0;
      cutOff.target = offline ? 1 : 0;
      speed.target = blowing ? 22 : 0;
      for (const s of [e, glow, cutOff, speed]) if (still) s.snap(s.target); else s.step(dt); // prettier-ignore
      if (still) speed.x = 0;
      clock += still ? 0 : dt;

      // Apart
      const x = e.x;
      const lo = stagger(x, 0, 9);
      tank.position.y = pool.position.y = -0.95 * lo;
      pump.position.y = -0.3 * lo;
      lid.position.y = 0.28 * lo - 0.32 * stagger(x, 1, 9);
      modules.forEach((m, i) => {
        m.position.y = offset(i + 1);
        m.rotation.y = 0;
      });
      cap.position.y = offset(7) + 0.1 * x;
      riser.position.y = 0.45 * x;
      lights.forEach((l, i) => (l.position.x = (i ? 1 : -1) * (1.42 + 0.75 * stagger(x, 3, 9))));
      fan.position.set(1.42 + 0.75 * stagger(x, 3, 9), 2.08 + 0.45 * x, 0.12 + 0.4 * x);
      const away = stagger(x, 5, 9);
      brain.position.set(-0.6 - 0.75 * away, -2.12 - 0.35 * away, 0.98 + 0.6 * away);
      probes.forEach((p, i) => p.position.set((-0.3 - i * 0.1) * away, 0.5 * away, 0.3 * away));
      const s = lerp(1, 0.7, clamp(x));
      model.root.scale.setScalar(s);
      model.root.position.y = -0.3 * x * s;

      // Fan, and what it does to the leaves
      spin -= speed.x * dt;
      blades.rotation.z = spin;
      const gust = speed.x / 22;
      for (const { p, seed, out } of plants) {
        const w =
          gust * (Math.sin(clock * 9 + seed) * 0.07 + Math.sin(clock * 5.3 + seed * 2) * 0.05);
        p.rotation.z = w - gust * 0.1;
        const k = 0.9 * stagger(x, 6, 9);
        p.position.copy(plantHome(p)).addScaledVector(out, k);
      }

      // Water: up the riser first, then down through the plates
      level = still ? (pumping ? 1 : 0) : clamp(level + dt * (pumping ? 0.75 : -1.1));
      wet = still ? (pumping ? 1 : 0) : damp(wet, pumping && level > 0.97 ? 1 : 0, 2.2, dt);
      const h = 3.95 * level;
      column.scale.set(1, Math.max(h, 0.001), 1);
      column.position.set(0, -2.16 + riser.position.y, 0);
      column.alpha = level > 0.01 ? 1 : 0;
      pool.scale.y = 1 - 0.12 * level;
      pool.position.y -= 0.12 * 2.53 * level;
      drops.visible = wet > 0.02 && lift > 0.4;
      if (drops.visible) {
        drops.matrixAutoUpdate = false;
        drops.matrix.copy(model.root.matrixWorld);
        for (let i = 0; i < DROPS; i++) {
          const [a, ang, r] = dropSeed[i];
          const run = (a + clock * 0.24) % 1;
          const f = run * (FLOORS + 1);
          const floor = Math.floor(f);
          const t = f - floor;
          const fall = t * t;
          const from = topY - floor * PITCH;
          const rad = 0.09 + r * 0.17 * Math.min(1, 0.4 + t);
          const upper = FLOORS - floor;
          const shift = (n: number) => (n > 0 ? modules[n - 1].position.y : tank.position.y);
          const drift = upper >= FLOORS ? cap.position.y : shift(upper + 1);
          const y0 = from + drift;
          const y1 = upper === 0 ? -2.06 + tank.position.y : from - PITCH + shift(upper);
          pos.set(Math.sin(ang + floor) * rad, lerp(y0, y1, fall), Math.cos(ang + floor) * rad);
          const on = i / DROPS < wet ? smoothstep(0, 0.12, t) : 0;
          m4.compose(pos, none, one.set(on, on * (0.7 + t), on));
          drops.setMatrixAt(i, m4);
        }
        drops.instanceMatrix.needsUpdate = true;
      }

      // Lights
      tubes.forEach((t) => (t.glow = clamp(glow.x)));
      rays.forEach((r) => (r.alpha = clamp(glow.x)));
      lamps.forEach((l) => (l.intensity = Math.max(0, glow.x) * 7 * lift));

      // Signal
      const c = cutOff.x;
      cloud.position.y = 2.2 + 0.35 * x - 0.16 * c;
      cloud.position.x = -1.42 - 0.6 * x;
      cloud.rotation.z = 0.12 * c;
      cloud.alpha = 1;
      link.alpha = clamp(1 - c * 1.6) * clamp(1 - x * 3);
      snap.alpha = clamp(c) * clamp(1 - x * 3);
      snap.scale.setScalar(0.6 + 0.4 * c);
      phone.scale.setScalar(Math.max(0.001, c));
      phone.alpha = c > 0.02 ? 1 : 0;
      phone.position.y = -2.1 - 0.5 * (1 - c) - 0.7 * x;
      waves.alpha = clamp(c * 2 - 1);
      waves.scale.setScalar(1 + (still ? 0 : Math.sin(clock * 5) * 0.08));
      waves.position.y = -2.05 - 0.6 * x;
      led.glow = still ? 1 : 0.5 + 0.5 * Math.sin(clock * (offline ? 7 : 2.5));
    },
    dispose() {
      dropGeo.dispose();
      dropMat.dispose();
    },
  };
}

const homes = new WeakMap<Part, Vector3>();
function plantHome(p: Part): Vector3 {
  let h = homes.get(p);
  if (!h) homes.set(p, (h = p.position.clone()));
  return h;
}
