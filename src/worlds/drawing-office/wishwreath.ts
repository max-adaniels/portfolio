// A gift box with the same lock on both faces. From the family's side the tag reads "Bought" and the
// lock opens. From the recipient's side the tag is blank and the lock won't say why it refuses.
import { IcosahedronGeometry, Shape, Vector3 } from 'three';
import { clamp, damp, smoothstep } from '../kit';
import { TINT, type Callout, type Exhibit, type Studio } from './exhibit';
import { ball, box, cyl, extrude, gear, hole, hull, ring, roundedRect, Spring, T, tube, V } from './geo'; // prettier-ignore
import { INK, InkBuilder, RED, SOFT, type Part } from './ink';
import { Pen } from './pen';

const S = 1.36; // half the box
const HB = 1.18; // half its height
const BOLTS = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
/** Where each tumbler's gate rests when locked, in radians from the top. */
const SHUT = [2.1, -1.35, 0.95];

interface Lock {
  wheels: Part[];
  drive: Part;
  planets: Part[];
  bolts: Part[];
  fence: Part;
}

export function wishwreath(st: Studio): Exhibit {
  const b = new InkBuilder();
  const seg = st.low ? 32 : 56;
  const body = b.part('body');

  // Carcass: four sides with a round window in the front and back ones
  const face = roundedRect(S * 2, HB * 2, 0.06);
  face.holes.push(hole(0.9));
  for (const s of [-1, 1]) {
    b.add(body, extrude(face, 0.12, 0.02, 28), TINT.white, T(0, 0, s * (S - 0.06)), {
      rough: 0.65,
    });
    b.add(body, box(0.12, HB * 2, S * 2 - 0.24, 0.015), TINT.white, T(s * (S - 0.06), 0, 0), { rough: 0.65 }); // prettier-ignore
    b.add(body, box(0.05, HB * 2, 0.42, 0.012), TINT.cobalt, T(s * (S + 0.02), 0, 0), {
      rough: 0.4,
    });
    for (const y of [-1, 1])
      b.add(body, box(0.42, HB - 0.98, 0.05, 0.012), TINT.cobalt, T(0, y * (HB / 2 + 0.49), s * (S + 0.02)), { rough: 0.4 }); // prettier-ignore
  }
  b.add(body, box(S * 2, 0.1, S * 2, 0.02), TINT.pale, T(0, -HB + 0.02, 0));
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    // prettier-ignore
    b.add(body, cyl(0.1, 0.1, 16), TINT.slate, T(x * (S - 0.2), -HB - 0.12, z * (S - 0.2)));

  // The lock, built once for each side
  const ringWithGate = (r0: number, r1: number, z: number) => {
    const g = 0.075;
    const s = new Shape();
    const a = Math.asin(g / r1);
    s.absarc(0, 0, r1, Math.PI / 2 + a, Math.PI / 2 - a + Math.PI * 2, false);
    s.lineTo(g, r1 - (r1 - r0) * 0.68);
    s.lineTo(-g, r1 - (r1 - r0) * 0.68);
    s.closePath();
    s.holes.push(hole(r0));
    return extrude(s, z, 0.008, 40);
  };
  const wheelGeo = [ringWithGate(0.4, 0.52, 0.07), ringWithGate(0.545, 0.665, 0.07), ringWithGate(0.69, 0.81, 0.07)]; // prettier-ignore
  const sun = gear(18, 0.18, 0.09, 0.05);
  const planet = gear(10, 0.1, 0.08, 0.03);
  const lock = (side: number): Lock => {
    const base = b.part('lock');
    base.rotation.y = side > 0 ? 0 : Math.PI;
    const z = S - 0.16;
    b.add(base, cyl(0.9, 0.05, seg, 0), TINT.navy, T(0, 0, z - 0.12, Math.PI / 2), { rough: 0.7 });
    b.add(base, ring(0.86, 1.0, 0.09, seg), TINT.steel, T(0, 0, S - 0.02, Math.PI / 2), { metal: 0.7, rough: 0.28 }); // prettier-ignore
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13;
      b.add(base, cyl(0.026, 0.03, 10, 0.006), TINT.slate, T(Math.cos(a) * 0.93, Math.sin(a) * 0.93, S + 0.065, Math.PI / 2), { line: 0.7 }); // prettier-ignore
    }
    const wheels = wheelGeo.map((g, i) => {
      const p = b.part('wheel', base);
      p.position.z = z;
      b.add(p, g, [TINT.steel, TINT.pale, TINT.sky][i], undefined, { metal: 0.55, rough: 0.3 });
      const r = [0.46, 0.605, 0.75][i];
      for (let k = 1; k < 20 + i * 6; k++) {
        const a = Math.PI / 2 + (k / (20 + i * 6)) * Math.PI * 2;
        b.line(p, [r - 0.045, r - 0.005].map((q) => V(Math.cos(a) * q, Math.sin(a) * q, 0.037)), 0.5); // prettier-ignore
      }
      return p;
    });
    const drive = b.part('drive', base);
    drive.position.z = z;
    b.add(drive, sun, TINT.cobalt, undefined, { metal: 0.4, rough: 0.3 });
    b.add(drive, cyl(0.075, 0.16, 20), TINT.steel, T(0, 0, 0, Math.PI / 2), {
      metal: 0.7,
      rough: 0.2,
    });
    b.add(drive, box(0.035, 0.1, 0.02, 0.005), TINT.navy, T(0, 0, 0.165));
    const planets = [0, 1, 2].map((i) => {
      const p = b.part('planet', base);
      const a = Math.PI / 2 + (i * Math.PI * 2) / 3 + Math.PI / 3;
      p.position.set(Math.cos(a) * 0.283, Math.sin(a) * 0.283, z);
      b.add(p, planet, TINT.white, undefined, { metal: 0.5, rough: 0.3 });
      b.add(p, cyl(0.032, 0.1, 12), TINT.slate, T(0, 0, 0, Math.PI / 2), { line: 0.7 });
      return p;
    });
    const bolts = BOLTS.map((a) => {
      const guide = T(Math.cos(a) * 1.16, Math.sin(a) * 1.16, S + 0.07, 0, 0, a);
      b.add(base, box(0.12, 0.26, 0.14, 0.02), TINT.navy, guide, { rough: 0.5 });
      const p = b.part('bolt', base);
      p.rotation.z = a;
      p.position.z = S + 0.075;
      b.add(p, cyl(0.062, 0.52, 16, 0.02), TINT.steel, T(0.94, 0, 0, 0, 0, -Math.PI / 2), { metal: 0.8, rough: 0.2 }); // prettier-ignore
      b.add(p, cyl(0.085, 0.05, 16, 0.012), TINT.slate, T(0.94, 0, 0, 0, 0, -Math.PI / 2), { metal: 0.6, rough: 0.3 }); // prettier-ignore
      return p;
    });
    const fence = b.part('fence', base);
    fence.position.set(0, 0, z);
    b.add(fence, box(0.12, 0.44, 0.06, 0.012), TINT.red, T(0, 1.035, 0.09), { rough: 0.4 });
    b.add(fence, box(0.3, 0.1, 0.1, 0.02), TINT.navy, T(0, 1.18, 0.17), { rough: 0.5 });
    return { wheels, drive, planets, bolts, fence };
  };
  const locks = [lock(1), lock(-1)];

  // Lid, hinged on the left so it opens the same from either side
  const lid = b.part('lid');
  lid.position.set(-S - 0.05, HB, 0);
  const lx = S + 0.05;
  b.add(lid, box(S * 2 + 0.2, 0.34, S * 2 + 0.2, 0.03), TINT.white, T(lx, 0.19, 0), { rough: 0.6 });
  b.add(lid, box(S * 2 + 0.26, 0.36, 0.42, 0.012), TINT.cobalt, T(lx, 0.2, 0), { rough: 0.4 });
  b.add(lid, box(0.42, 0.36, S * 2 + 0.26, 0.012), TINT.cobalt, T(lx, 0.202, 0), { rough: 0.4 });
  // Bow: two flat loops, two tails and a knot
  const loop = (s: number) => {
    const sh = new Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(0.2, 0.62, 0.95, 0.66, 0.98, 0.24);
    sh.bezierCurveTo(0.98, -0.02, 0.5, -0.02, 0, 0);
    const inner = new Shape();
    inner.moveTo(0.16, 0.08);
    inner.bezierCurveTo(0.45, 0.05, 0.88, 0.05, 0.88, 0.24);
    inner.bezierCurveTo(0.86, 0.5, 0.34, 0.5, 0.16, 0.08);
    sh.holes.push(inner);
    b.add(lid, extrude(sh, 0.36, 0.02, 18), TINT.cobalt, T(lx, 0.4, 0, 0, s > 0 ? 0.35 : Math.PI + 0.35, 0), { rough: 0.4 }); // prettier-ignore
  };
  loop(1);
  loop(-1);
  b.add(lid, box(0.26, 0.24, 0.42, 0.06), TINT.cobalt, T(lx, 0.5, 0, 0, 0.35), { rough: 0.4 });
  for (const z of [-0.9, 0.9])
    b.add(lid, cyl(0.06, 0.5, 14), TINT.slate, T(0, 0.02, z - 0.25, Math.PI / 2), { metal: 0.6 });

  // The present: a football, because of course it is
  const gift = b.part('gift');
  const R = 0.62;
  b.add(gift, ball(R, st.low ? 24 : 40), TINT.white, undefined, { rough: 0.45 });
  stitch(b, gift, R);

  // Tag on a string, off the right-hand edge
  const tag = b.part('tag');
  tag.position.set(S + 0.52, HB + 0.12, 0);
  b.add(tag, tube([V(-0.5, 0.14, 0), V(-0.15, 0.08, 0), V(0.12, -0.2, 0), V(0.2, -0.42, 0)], 0.014, 20, 6), TINT.navy, undefined, { line: 0.7 }); // prettier-ignore
  const label = hull(
    [-1, 1].flatMap((z) =>
      [[-0.44, -0.62], [0.72, -0.62], [0.84, -0.74], [0.84, -1.1], [0.72, -1.22], [-0.44, -1.22]] // prettier-ignore
        .map(([x, y]) => V(x, y + 0.14, z * 0.02)),
    ),
  );
  b.add(tag, label, '#fffdf6', undefined, { rough: 0.8 });
  b.add(tag, ring(0.035, 0.065, 0.055, 18), TINT.cobalt, T(0.2, -0.47 - 0.08, -0.027, Math.PI / 2));

  const model = b.build(st.shared, {});
  const pen = new Pen(st.letters);
  pen.text('Bought', 0.2, -0.88, 0.31, { align: 'centre', c: RED, face: 'hand' });
  pen.path([[-0.3, -0.97], [0.7, -0.95]], { w: 1, c: RED, dash: 4 }); // prettier-ignore
  const writing = pen.done(st.shared, { order: 7, bias: 0.001 });
  model.group.add(writing);
  const writingLift = V(0, 0, 0.026);

  // ---- Turning ----
  let angle = 0;
  let vel = 0;
  const flip = new Spring(0, 0, 34, 8.5);
  let swing = 0;
  let swingV = 0;
  let last = 0;
  const facing = () => Math.cos(angle + flip.x - 0.42);
  const family = () => facing() >= 0;

  // ---- The lock's little drama ----
  type Phase = 'idle' | 'opening' | 'open' | 'refusing' | 'closing';
  let phase: Phase = 'idle';
  let t = 0;
  let use = 0;
  const wheelSprings = SHUT.map((x) => new Spring(x, x, 46, 9));
  const fence = new Spring(0, 0, 150, 13);
  const bolts = new Spring(0, 0, 90, 12);
  const lift_ = new Spring(0, 0, 42, 8);
  const pop = new Spring(0, 0, 40, 6.5);
  const shake = new Spring(0, 0, 520, 9);
  let driveTurn = 0;

  function tryLock(): void {
    if (phase === 'open' || phase === 'opening') return shut();
    use = family() ? 0 : 1;
    phase = use === 0 ? 'opening' : 'refusing';
    t = 0;
    // Whirr: each wheel takes a full extra turn on its way
    wheelSprings.forEach((s, i) => (s.target = (i % 2 ? -1 : 1) * Math.PI * 2));
    if (use === 1) wheelSprings[2].target += 0.42;
    st.ctx.announce(use === 0 ? 'The lock turns.' : 'The lock whirs.');
  }
  function shut(): void {
    phase = 'closing';
    t = 0;
    wheelSprings.forEach((s, i) => {
      s.x -= Math.round(s.x / (Math.PI * 2)) * Math.PI * 2;
      s.target = SHUT[i];
    });
    fence.target = bolts.target = lift_.target = pop.target = 0;
  }

  const at = (x: number, y: number) => V(x, y, S);
  const show = (fam: boolean) => () => (family() === fam ? 1 : 0);
  const callouts: Callout[] = [
    { text: 'The tag: nothing on it', side: 'left', part: tag, at: V(0.8, -0.8, 0), phone: true, show: show(false) }, // prettier-ignore
    { text: () => (family() ? 'Family’s side' : 'Recipient’s side'), side: 'left', part: body, at: V(-S, -HB + 0.2, S), phone: true, show: show(true) }, // prettier-ignore
    { text: 'Recipient’s side', side: 'right', part: body, at: V(-S, -HB + 0.2, -S), phone: true, show: show(false) }, // prettier-ignore
    { text: 'Three tumblers', side: 'left', part: locks[0].wheels[2], at: V(-0.72, 0.2, 0.04), show: show(true) }, // prettier-ignore
    {
      text: 'Fence',
      side: 'left',
      part: locks[0].fence,
      at: V(-0.05, 1.12, 0.1),
      show: show(true),
    },
    {
      text: 'Bolts, one per corner',
      side: 'right',
      part: body,
      at: at(1.0, -1.0),
      show: show(true),
    },
    { text: 'Same lock. Won’t say why.', side: 'left', part: locks[1].wheels[2], at: V(0.72, 0.2, 0.04), show: show(false) }, // prettier-ignore
  ];

  return {
    model,
    fit: { w: 4.7, h: 4.9 },
    up: 'y',
    yaw: -0.42,
    lean: 1.12,
    tilt: 0.66,
    float: 2.0,
    hint: 'Drag round to the back',
    callouts,
    turn: () => angle + flip.x,
    annotate(p) {
      p.cross(0, 0, 1.75, 1.75);
      p.arc(0, 0, 1.16, 0, Math.PI * 2, { w: 0.55, c: SOFT, dash: 2 });
      p.dim([-S, -HB - 0.12], [S, -HB - 0.12], -0.6, 'A');
      p.dim([-S - 0.05, -HB], [-S - 0.05, HB], 0.75, 'B', { gap: 0.15 });
      p.text('NOT TO SCALE', 1.75, -1.55, 0.18, { c: SOFT });
      // Smaller windows have no room for the margin notes beside the controls
      if (st.ctx.width < 1200) return;
      p.text('One rule: they never find out.', -1.75, -2.9, 0.3, {
        face: 'hand',
        c: RED,
        rot: 0.04,
      });
    },
    controls: [
      {
        kind: 'button',
        id: 'flip',
        label: 'Switch sides',
        onPress: () => {
          const toBack = family();
          // Settle on a clean front or back view, whatever dragging did before
          angle -= Math.round(angle / (Math.PI * 2)) * Math.PI * 2;
          const now = angle + flip.x;
          angle = 0;
          vel = 0;
          flip.x = now;
          const turns = Math.round((now - (toBack ? Math.PI : 0)) / (Math.PI * 2));
          let to = turns * Math.PI * 2 + (toBack ? Math.PI : 0);
          if (to < now - 0.3) to += Math.PI * 2;
          flip.target = to;
          st.ctx.announce(
            toBack
              ? 'The recipient’s side. The tag says nothing.'
              : 'The family’s side. The tag says bought.',
          );
        },
      },
      { kind: 'button', id: 'lock', label: 'Try the lock', onPress: tryLock },
    ],
    drag(dx) {
      angle += dx * 0.0085;
      vel = dx * 0.0085 * 40;
    },
    update(dt, _t, lift) {
      const still = st.ctx.reduced;
      angle += vel * dt;
      vel = damp(vel, 0, still ? 60 : 3.2, dt);
      t += dt;
      // The surprise comes first: it never stays open once the recipient can see in.
      if ((phase === 'open' || phase === 'opening') && !family()) shut();
      if (phase === 'opening') {
        if (t > 1.15) fence.target = 1;
        if (t > 1.45) bolts.target = 1;
        if (t > 1.85) lift_.target = 1;
        if (t > 2.1) {
          pop.target = 1;
          phase = 'open';
          st.ctx.announce('Open. It is a football.');
        }
      }
      if (phase === 'refusing') {
        fence.target = t > 1.15 && t < 1.42 ? 0.42 : 0;
        if (t > 1.24 && t < 1.24 + dt * 1.5) shake.v = 2.4;
        if (t > 1.7) {
          shut();
          st.ctx.announce('It refuses. It won’t say why.');
        }
      }
      if (phase === 'closing' && t > 1.2) phase = 'idle';
      for (const s of [...wheelSprings, fence, bolts, lift_, pop, shake, flip])
        if (still) s.snap(s.target); else s.step(dt); // prettier-ignore

      const total = angle + flip.x;
      if (dt > 0 && !still) {
        const w = (total - last) / dt;
        swingV += (-swing * 38 - swingV * 2.6 - clamp(w, -6, 6) * 2.2) * dt;
        swing += swingV * dt;
      }
      last = total;
      tag.rotation.set(0, 0, swing * 0.5 - 0.03);
      tag.rotation.x = swing * 0.35;

      locks.forEach((l, i) => {
        const mine = i === use;
        l.wheels.forEach((p, k) => (p.rotation.z = mine ? wheelSprings[k].x : SHUT[k]));
        l.fence.position.y = -(mine ? fence.x : 0) * 0.15;
        l.bolts.forEach((p) => (p.position.x = 0));
        const pull = bolts.x * 0.2;
        l.bolts.forEach((p, k) => {
          p.position.x = -Math.cos(BOLTS[k]) * pull;
          p.position.y = -Math.sin(BOLTS[k]) * pull;
        });
        l.drive.rotation.z = mine ? driveTurn : 0;
        l.planets.forEach((p) => (p.rotation.z = mine ? -driveTurn * 1.8 + 0.15 : 0.15));
      });
      driveTurn = wheelSprings[0].x * 1.7;

      lid.rotation.z = Math.max(0, lift_.x) * 1.85;
      gift.position.y = -0.42 + Math.max(0, pop.x) * 1.75;
      gift.rotation.set(0.4, pop.x * 2.4, 0.2);
      body.rotation.z = shake.x * 0.05;
      model.root.rotation.z = shake.x * 0.06;
      model.root.position.y = -0.35 * smoothstep(0, 1, lift_.x);

      model.root.updateMatrixWorld(true);
      model.carry(tag, writing);
      writing.matrix.multiply(T(writingLift.x, writingLift.y, writingLift.z));
      writing.alpha.value = lift > 0.05 ? 1 : 0.999;
    },
  };
}

/** Football panels: the edges of a truncated icosahedron, wrapped round a ball. */
function stitch(b: InkBuilder, p: Part, r: number): void {
  const pos = new IcosahedronGeometry(1, 0).attributes.position;
  const verts: Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    const v = new Vector3().fromBufferAttribute(pos, i).normalize();
    if (!verts.some((u) => u.distanceTo(v) < 0.01)) verts.push(v);
  }
  const near = (a: Vector3) => verts.filter((v) => v !== a && v.distanceTo(a) < 1.1);
  const arc = (a: Vector3, c: Vector3) =>
    b.line(p, Array.from({ length: 6 }, (_, i) => a.clone().lerp(c, i / 5).setLength(r * 1.003)), 0.9, INK); // prettier-ignore
  verts.forEach((a, i) => {
    const third = near(a).map((n) => a.clone().lerp(n, 1 / 3));
    // Order the five corners round the vertex
    const ux = third[0].clone().sub(a).projectOnPlane(a).normalize();
    const uy = a.clone().cross(ux);
    third.sort((m, n) => Math.atan2(m.dot(uy), m.dot(ux)) - Math.atan2(n.dot(uy), n.dot(ux)));
    third.forEach((c, k) => arc(c, third[(k + 1) % 5]));
    b.add(p, hull([a, ...third].flatMap((v) => [v.clone().setLength(r * 1.004), v.clone().setLength(r * 0.9)])), TINT.navy, undefined, { rough: 0.5, line: 0 }); // prettier-ignore
    for (const n of near(a))
      if (verts.indexOf(n) > i) arc(a.clone().lerp(n, 1 / 3), a.clone().lerp(n, 2 / 3));
  });
}
