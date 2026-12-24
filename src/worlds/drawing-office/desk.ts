// The parts of the sheet between the projects: the compass and the wooden person at the start, the
// control panel that gets crossed out, the argument, and the final title block.
import { Matrix4, Shape, type Object3D } from 'three';
import { clamp, damp, lerp, smoothstep } from '../kit';
import { TINT, type Studio } from './exhibit';
import { buildFigure, type Figure } from './figure';
import {
  ball,
  box,
  cyl,
  extrude,
  gear,
  hull,
  revolve,
  ring,
  roundedRect,
  Spring,
  T,
  V,
} from './geo';
import { COBALT, INK, InkBuilder, PENCIL, RED, SOFT, type InkModel, type Part } from './ink';
import { Pen, type Drawing } from './pen';
import { STOPS } from './sheet';

/** Things that stand on the sheet are built y-up, then stood up with this. */
const STAND = new Matrix4().makeRotationX(Math.PI / 2);

export interface Shot {
  x: number;
  y: number;
  z: number;
  dist: number;
  tilt: number;
  aimX: number;
  aimY: number;
}
export interface Scenery {
  stop: number;
  objects: Object3D[];
  models: InkModel[];
  shot: (phone: boolean) => Shot;
  update(dt: number, time: number, smooth: number, pointer: [number, number]): void;
  /** Where its shadows are centred, if not at the stop itself. */
  tap?(): void;
}

// ---------------------------------------------------------------------------------------------
// Instruments
// ---------------------------------------------------------------------------------------------
const RADIUS = 3.05;
const LEG = 4.7;

/** A spring bow compass standing on its needle at the origin, pencil leg out along +x. */
function compass(b: InkBuilder, st: Studio): Part {
  const c = b.part('compass');
  const seg = st.low ? 20 : 32;
  const steel = { metal: 0.55, rough: 0.24 };
  const apexX = RADIUS / 2;
  const apexY = Math.sqrt(LEG * LEG - apexX * apexX);
  const add = (g: Parameters<InkBuilder['add']>[1], col: string, m: Matrix4, o = {}) =>
    b.add(c, g, col, STAND.clone().multiply(m), { ...steel, ...o });
  for (const s of [-1, 1]) {
    // A frame running up the leg from its tip
    const tip = s < 0 ? V(0, 0, 0) : V(RADIUS, 0, 0);
    const a = Math.asin(apexX / LEG) * s;
    const up = T(tip.x, 0, 0, 0, 0, a);
    const at = (y: number, more = T()) =>
      up
        .clone()
        .multiply(T(0, y, 0))
        .multiply(more);
    const w = (y: number) => 0.085 + 0.06 * (y / LEG);
    add(
      hull(
        [1.25, LEG - 0.12].flatMap((y) =>
          [-1, 1].flatMap((x) => [-1, 1].map((z) => V(x * w(y), y, z * w(y) * 1.25))),
        ),
      ),
      TINT.steel,
      up,
    );
    add(box(0.05, 2.3, 0.02, 0.006), TINT.slate, at(2.75, T(-s * 0.0, 0, 0.155)), { line: 0.7 });
    // Shoulder, clutch and thumb screw
    add(revolve([[0, 0], [0.1, 0], [0.15, 0.12], [0.15, 0.42], [0.11, 0.55], [0, 0.55]], seg), TINT.steel, at(0.78)); // prettier-ignore
    add(cyl(0.12, 0.09, seg, 0.02), TINT.slate, at(1.0, T(0, 0, 0.14, Math.PI / 2)));
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * Math.PI * 2;
      add(box(0.02, 0.05, 0.075, 0.004), TINT.slate, at(1.0, T(Math.cos(t) * 0.12, Math.sin(t) * 0.12, 0.185, 0, 0, t)), { line: 0.4 }); // prettier-ignore
    }
    if (s < 0) {
      add(cyl(0.012, 0.35, 10, 0.004, 0.055), TINT.slate, at(0));
      add(cyl(0.075, 0.5, seg, 0.02), TINT.steel, at(0.33));
    } else {
      add(cyl(0.008, 0.16, 12, 0.002, 0.045), TINT.cobalt, at(0), { metal: 0, rough: 0.6 });
      add(cyl(0.045, 0.24, 12, 0.004), TINT.cobalt, at(0.15), { metal: 0, rough: 0.6 });
      add(cyl(0.08, 0.5, seg, 0.02, 0.11), TINT.navy, at(0.34), { metal: 0.3 });
    }
  }
  // Threaded bar and centre wheel
  const bar = 2.35;
  const half = apexX * (1 - bar / apexY);
  add(cyl(0.035, half * 2 + 0.7, 12, 0.008), TINT.steel, T(apexX - half - 0.35, bar, 0, 0, 0, -Math.PI / 2)); // prettier-ignore
  const threads = st.low ? 14 : 30;
  for (let i = 0; i < threads; i++)
    add(ring(0.03, 0.05, 0.012, 12), TINT.steel, T(apexX - half + 0.1 + ((half * 2 - 0.2) * i) / threads, bar, 0, 0, 0, -Math.PI / 2), { line: 0.4 }); // prettier-ignore
  add(gear(30, 0.3, 0.16, 0.05), TINT.cobalt, T(apexX, bar, 0, 0, Math.PI / 2), { metal: 0.4, rough: 0.3 }); // prettier-ignore
  // Bow spring, hinge and knurled handle
  add(ring(0.3, 0.37, 0.3, seg, { from: 0, to: Math.PI * 2 }), TINT.steel, T(apexX, apexY + 0.1, -0.15, Math.PI / 2)); // prettier-ignore
  add(cyl(0.16, 0.44, seg, 0.03), TINT.navy, T(apexX, apexY - 0.02, -0.22, Math.PI / 2), { metal: 0.4 }); // prettier-ignore
  add(revolve([[0, 0], [0.12, 0], [0.12, 0.12], [0.17, 0.18], [0.17, 0.78], [0.12, 0.86], [0.12, 0.92], [0, 0.95]], seg), TINT.steel, T(apexX, apexY + 0.44, 0)); // prettier-ignore
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * Math.PI * 2;
    add(box(0.022, 0.52, 0.022, 0.005), TINT.slate, T(apexX + Math.cos(t) * 0.17, apexY + 0.92, Math.sin(t) * 0.17, 0, -t), { line: 0.5 }); // prettier-ignore
  }
  return c;
}

/** Lies on the sheet: origin at its middle, along x. */
function scaleRule(b: InkBuilder, st: Studio, len = 5.6): Part {
  const p = b.part('rule');
  const h = 0.42;
  const w = 0.46;
  const s = new Shape();
  // Three-sided section with a groove down each face
  const c = [V(-w, 0), V(w, 0), V(0, h * 1.75)];
  c.forEach((v, i) => {
    const n = c[(i + 1) % 3];
    const at = (t: number, inn: number) => {
      const m = v.clone().lerp(n, t);
      return m.lerp(V(0, h * 0.58), inn);
    };
    if (i === 0) s.moveTo(v.x * 0.96, v.y);
    else s.lineTo(v.x, v.y);
    for (const [t, inn] of [
      [0.36, 0],
      [0.42, 0.14],
      [0.58, 0.14],
      [0.64, 0],
    ]) {
      // prettier-ignore
      const q = at(t, inn);
      s.lineTo(q.x, q.y);
    }
  });
  s.closePath();
  b.add(p, extrude(s, len, 0.012), TINT.white, STAND.clone().multiply(T(0, 0, 0, 0, Math.PI / 2)), { rough: 0.45 }); // prettier-ignore
  // Graduations on the face towards the viewer
  const slope = V(0, h * 1.75).sub(V(w, 0));
  const n = st.low ? 56 : 112;
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + 0.12 + ((len - 0.24) * i) / n;
    const l = i % 10 === 0 ? 0.3 : i % 5 === 0 ? 0.22 : 0.14;
    const q = [0.02, l].map((t) => V(x, slope.y * t + 0.004, w + slope.x * t + 0.004).applyMatrix4(STAND)); // prettier-ignore
    b.line(p, q, i % 10 ? 0.55 : 1, INK);
  }
  return p;
}

function pencil(b: InkBuilder, color: string, lead: string, len = 4.2): Part {
  const p = b.part('pencil');
  const r = 0.135;
  const hex = (y: number, q: number) =>
    Array.from({ length: 6 }, (_, i) => V(Math.cos((i * Math.PI) / 3) * q, y, Math.sin((i * Math.PI) / 3) * q)); // prettier-ignore
  const m = STAND.clone().multiply(T(0, r * 0.87, 0, 0, 0, -Math.PI / 2));
  b.add(p, hull([...hex(-len / 2, r), ...hex(len / 2 - 0.55, r)]), color, m, { rough: 0.3 });
  b.add(p, revolve([[r * 0.98, len / 2 - 0.56], [0.045, len / 2 - 0.12]], 24), TINT.wood, m, { rough: 0.8 }); // prettier-ignore
  b.add(
    p,
    revolve(
      [
        [0.045, len / 2 - 0.12],
        [0.006, len / 2],
        [0, len / 2],
      ],
      16,
    ),
    lead,
    m,
  );
  b.add(p, cyl(r * 1.02, 0.12, 20), TINT.steel, m.clone().multiply(T(0, -len / 2 - 0.1, 0)), { metal: 0.8, rough: 0.3 }); // prettier-ignore
  return p;
}

function setSquare(b: InkBuilder, size: number): Part {
  const p = b.part('square');
  const s = new Shape();
  s.moveTo(0, 0);
  s.lineTo(size, 0);
  s.lineTo(0, size);
  s.closePath();
  const k = size * 0.2;
  const o = new Shape();
  o.moveTo(k, k);
  o.lineTo(k, size - k * 2.42);
  o.lineTo(size - k * 2.42, k);
  o.closePath();
  s.holes.push(o);
  b.add(p, extrude(s, 0.09, 0.02), TINT.cobalt, T(0, 0, 0.05), { glass: 0.2, rough: 0.05, lineColor: COBALT }); // prettier-ignore
  for (let i = 0; i <= 60; i++) {
    const x = size * 0.06 + (size * 0.8 * i) / 60;
    b.line(p, [V(x, 0.03, 0.1), V(x, i % 10 ? 0.14 : 0.26, 0.1)], i % 10 ? 0.45 : 0.9, INK);
  }
  return p;
}

// ---------------------------------------------------------------------------------------------
// 0. Hero: draw a circle, then the person in it stands up
// ---------------------------------------------------------------------------------------------
export function hero(st: Studio): Scenery {
  const [ox, oy] = STOPS[0];
  const TALL = 3.9;
  const FEET = -TALL / 2;

  const tools = new InkBuilder();
  const comp = compass(tools, st);
  const rule = scaleRule(tools, st);
  rule.position.set(4.6, -4.9, 0);
  rule.rotation.z = 0.16;
  const red = pencil(tools, TINT.red, TINT.red, 3.6);
  red.position.set(4.9, -1.9, 0);
  red.rotation.z = 2.2;
  const navy = pencil(tools, TINT.navy, TINT.navy);
  navy.position.set(-0.4, -6.0, 0);
  navy.rotation.z = -0.12;
  const sq = setSquare(tools, 5.4);
  sq.position.set(-0.6, 5.2, 0.01);
  sq.rotation.z = -0.28;
  // On a phone the headline sits where the set square would be
  if (st.ctx.width < 768) sq.alpha = 0;
  const kit = tools.build(st.shared, { ghost: false });
  kit.group.position.set(ox, oy, 0.01);

  const fb = new InkBuilder();
  const fig = buildFigure(fb, fb.root, { seg: st.low ? 18 : 28 });
  fig.root.scale.setScalar(TALL);
  const phone = fb.part('phone', fig.fore[1]);
  phone.position.set(0, -0.2, 0.02);
  fb.add(phone, extrude(roundedRect(0.058, 0.11, 0.01), 0.01, 0.002), TINT.navy, T(0, 0, 0.012), { rough: 0.3 }); // prettier-ignore
  fb.add(phone, extrude(roundedRect(0.048, 0.092, 0.006), 0.003, 0.0005), TINT.sky, T(0, 0, 0.0185), { line: 0.6 }); // prettier-ignore
  // Arms out, as in every reference drawing of a person since the first one
  fig.arm.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * 1.35));
  const person = fb.build(st.shared, {});
  person.group.position.set(ox, oy + FEET, 0.01);
  person.ghost.position.set(ox, oy + FEET, 0.004);

  const pen = new Pen(st.letters);
  pen.arc(0, 0, RADIUS, 0, Math.PI * 2, { w: 2.6, c: COBALT, t: [0, 0.5] });
  pen.t = [0.5, 0.62];
  pen.cross(0, 0, RADIUS + 0.7, RADIUS + 0.7);
  pen.rect(-TALL / 2, FEET, TALL, TALL, { w: 0.7, c: SOFT });
  for (let i = 1; i < 8; i++)
    pen.path([[-0.75, FEET + (TALL * i) / 8], [0.75, FEET + (TALL * i) / 8]], { w: 0.45, c: SOFT, dash: 1, t: [0.55 + i * 0.01, 0.6 + i * 0.01] }); // prettier-ignore
  pen.dim([-TALL / 2, FEET], [-TALL / 2, -FEET], 0.62, 'One person', {
    t: [0.62, 0.72],
    gap: 0.12,
  });
  pen.t = [0.72, 0.82];
  pen.text('Start with the person.', -2.75, -4.35, 0.62, {
    face: 'hand',
    c: RED,
    rot: 0.03,
    t: 0.74,
  });
  pen.path([[-2.7, -4.6], [0, -4.5], [2.9, -4.42]], { w: 2, c: RED, dash: PENCIL, t: [0.84, 0.92] }); // prettier-ignore
  // The next arc, where the compass comes to rest
  const PARK: [number, number] = [2.35, 3.0];
  pen.arc(...PARK, RADIUS, 0.35, 2.4, { w: 0.6, c: SOFT, dash: 2, t: [0.8, 0.95] });
  pen.arc(...PARK, RADIUS, -0.62, 0.02, { w: 2.6, c: COBALT, t: [0.8, 1] });
  const art = pen.done(st.shared);
  art.position.set(ox, oy, 0.002);

  let clock = st.ctx.reduced ? 99 : -0.35;
  const stand = new Spring(st.ctx.reduced ? 1 : 0, 0, 46, 8.6);
  const wave = new Spring(0, 0, 60, 9);
  let look = 0;
  let nod = 0;
  return {
    stop: 0,
    objects: [kit.group, person.group, person.ghost, art],
    models: [kit, person],
    shot: (p) =>
      p
        ? { x: ox + 0.4, y: oy + 0.4, z: 1.5, dist: 27, tilt: 0.93, aimX: 0, aimY: 0.08 }
        : { x: ox + 0.5, y: oy - 0.1, z: 1.5, dist: 19.5, tilt: 0.95, aimX: 0.42, aimY: -0.12 },
    update(dt, time, smooth, [px, py]) {
      if (smooth < 0.9) clock += dt;
      const sweep = smoothstep(0, 1, clamp(clock / 2.5));
      const hop = smoothstep(0, 1, clamp((clock - 2.65) / 1.15));
      const arc = smoothstep(0, 1, clamp((clock - 3.9) / 1.1));
      art.progress.value = clock > 6 ? 2 : sweep * 0.5 + clamp((clock - 2.5) / 2.6) * 0.5;
      // Sweep a full turn, step across, then start the next one
      comp.position.set(PARK[0] * hop, PARK[1] * hop, Math.sin(Math.PI * hop) * 1.5);
      comp.rotation.z = sweep * Math.PI * 2 - 0.62 * hop + 0.64 * arc;
      stand.target = clock > 3.0 ? 1 : 0;
      if (st.ctx.reduced) stand.snap(1);
      else stand.step(dt);
      const s = stand.x;
      person.group.rotation.x = 1.42 * s;
      person.group.rotation.y = 0;
      person.setDepth(clamp(s * 1.6), smoothstep(0.1, 0.6, s) * 0.6);

      // Awake: arms come down, one hand waves, the head follows your pointer
      const awake = smoothstep(0.7, 1, s) * smoothstep(3.8, 5, clock);
      wave.target = awake;
      if (st.ctx.reduced) wave.snap(1);
      else wave.step(dt);
      const w = wave.x;
      const idle = st.ctx.reduced ? 0 : time;
      const hello = st.ctx.reduced ? 0 : smoothstep(4.4, 5, clock) * (1 - smoothstep(8, 9, clock));
      fig.arm[0].rotation.z = lerp(-1.35, -0.2 - hello * 2.25, w);
      fig.arm[0].rotation.x = 0;
      fig.fore[0].rotation.z = -hello * (0.5 + Math.sin(idle * 7) * 0.4) * w;
      fig.arm[1].rotation.z = lerp(1.35, 0.22, w);
      fig.arm[1].rotation.x = -0.35 * w;
      fig.fore[1].rotation.x = -1.55 * w;
      fig.fore[1].rotation.z = -0.25 * w;
      look = damp(look, px * 0.9 - 0.25, 4, dt);
      nod = damp(nod, -py * 0.35, 4, dt);
      fig.head.rotation.y = look * w;
      fig.head.rotation.x = nod * w;
      fig.chest.rotation.y = look * 0.25 * w;
      fig.chest.position.y = 0.6 + Math.sin(idle * 1.6) * 0.0025 * w;
      fig.root.rotation.y = -0.22 * w;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// 1. Principles: an over-complicated panel, crossed out until one button is left
// ---------------------------------------------------------------------------------------------
export function principles(st: Studio): Scenery {
  const [ox, oy] = STOPS[1];
  const b = new InkBuilder();
  const steel = { metal: 0.5, rough: 0.35 };
  const plate = b.part('plate');
  b.add(plate, extrude(roundedRect(7, 5, 0.3), 0.2, 0.05), TINT.white, T(0, 0, 0.1));
  for (const [x, y] of [
    [-3.2, -2.2],
    [3.2, -2.2],
    [-3.2, 2.2],
    [3.2, 2.2],
  ])
    // prettier-ignore
    b.add(plate, cyl(0.1, 0.05, 14), TINT.steel, T(x, y, 0.2, Math.PI / 2), steel);

  const items: { p: Part; x: number; y: number; w: number; h: number }[] = [];
  const item = (x: number, y: number, w: number, h: number, make: (p: Part) => void) => {
    const p = b.part('item');
    p.position.set(x, y, 0.2);
    make(p);
    items.push({ p, x, y, w, h });
  };
  const dial = (r: number) => (p: Part) => {
    b.add(p, cyl(r, 0.12, 32, 0.03), TINT.pale, T(0, 0, 0, Math.PI / 2), steel);
    b.add(p, gear(24, r * 0.68, 0.3, 0.05), TINT.navy, T(0, 0, 0.25), { rough: 0.5 });
    for (let i = 0; i <= 10; i++) {
      const a = -0.7 + (i / 10) * (Math.PI + 1.4);
      b.line(
        p,
        [r * 1.1, r * 1.26].map((q) => V(Math.cos(a) * q, Math.sin(a) * q, 0.02)),
        0.7,
      );
    }
    b.line(p, [V(0, 0, 0.41), V(-r * 0.45, r * 0.42, 0.41)], 1.6, RED);
  };
  const slider = (p: Part) => {
    b.add(p, box(0.12, 1.5, 0.05, 0.02), TINT.navy, T(0, 0, 0.02));
    b.add(p, box(0.42, 0.26, 0.24, 0.05), TINT.steel, T(0, Math.sin(p.index * 2) * 0.45, 0.14), steel); // prettier-ignore
    for (let i = -4; i <= 4; i++)
      b.line(p, [V(0.28, i * 0.17, 0.02), V(0.38, i * 0.17, 0.02)], 0.6);
  };
  const lever = (p: Part) => {
    b.add(p, cyl(0.2, 0.08, 24, 0.02), TINT.steel, T(0, 0, 0, Math.PI / 2), steel);
    b.add(p, cyl(0.045, 0.55, 12, 0.02, 0.09), TINT.steel, T(0, 0, 0.05, Math.PI / 2 - 0.5), steel);
  };
  const keypad = (p: Part) => {
    for (let i = 0; i < 12; i++)
      b.add(p, box(0.3, 0.3, 0.14, 0.04), i === 9 ? TINT.red : TINT.pale, T(-0.4 + (i % 3) * 0.4, 0.6 - Math.floor(i / 3) * 0.4, 0.07)); // prettier-ignore
  };
  const meter = (p: Part) => {
    b.add(p, extrude(roundedRect(1.5, 0.95, 0.08), 0.16, 0.03), TINT.navy, T(0, 0, 0.08));
    b.add(p, extrude(roundedRect(1.3, 0.75, 0.04), 0.02, 0.004), '#ffffff', T(0, 0, 0.17));
    for (let i = 0; i <= 12; i++) {
      const a = 0.6 + (i / 12) * (Math.PI - 1.2);
      b.line(p, [0.72, i % 3 ? 0.8 : 0.86].map((q) => V(Math.cos(a) * q, Math.sin(a) * q - 0.42, 0.185)), 0.7); // prettier-ignore
    }
    b.line(p, [V(0, -0.34, 0.185), V(-0.3, 0.32, 0.185)], 1.4, RED);
  };
  item(-2.45, 1.45, 1.6, 1.1, meter);
  item(-0.65, 1.5, 1.2, 1.1, dial(0.42));
  item(0.75, 1.5, 1.2, 1.1, dial(0.42));
  item(2.45, 1.1, 1.3, 1.8, keypad);
  item(-2.95, -0.7, 0.6, 1.7, slider);
  item(-2.3, -0.7, 0.6, 1.7, slider);
  item(-1.65, -0.7, 0.6, 1.7, slider);
  item(1.7, -0.7, 0.6, 0.8, lever);
  item(2.3, -0.7, 0.6, 0.8, lever);
  item(2.9, -0.7, 0.6, 0.8, lever);
  item(-1.2, -1.95, 1.0, 0.5, (p) => {
    for (let i = 0; i < 4; i++)
      b.add(p, ball(0.1, 14), i === 2 ? '#54c184' : TINT.pale, T(-0.42 + i * 0.28, 0, 0.02), { rough: 0.2 }); // prettier-ignore
  });
  item(2.1, -1.75, 1.6, 0.6, (p) => {
    b.add(p, extrude(roundedRect(1.6, 0.4, 0.2), 0.14, 0.03), TINT.steel, T(0, 0, 0.07), steel);
    b.add(p, cyl(0.17, 0.2, 24, 0.03), TINT.navy, T(-0.35, 0, 0.1, Math.PI / 2));
  });

  const button = b.part('button');
  button.position.set(0, -0.55, 0.2);
  b.add(button, ring(0.86, 1.05, 0.16, 56), TINT.steel, T(0, 0, 0, Math.PI / 2), { metal: 0.8, rough: 0.25 }); // prettier-ignore
  const cap = b.part('cap', button);
  b.add(cap, revolve([[0, 0], [0.82, 0], [0.82, 0.3], [0.76, 0.38], [0.5, 0.42], [0, 0.43]], 56), TINT.cobalt, T(0, 0, 0, Math.PI / 2), { rough: 0.3 }); // prettier-ignore
  const model = b.build(st.shared, {});
  model.group.position.set(ox, oy, 0.01);
  model.ghost.position.set(ox, oy, 0.003);

  const order = [3, 0, 7, 4, 1, 9, 11, 5, 2, 8, 10, 6];
  const N = order.length;
  const pen = new Pen(st.letters);
  order.forEach((id, n) => {
    const { x, y, w, h } = items[id];
    const t = (n / N) * 0.86;
    const j = Math.sin(id * 7.3) * 0.12;
    const s = { w: 3.2, c: RED, dash: PENCIL };
    pen.path([[x - w * 0.6, y - h * 0.5 + j], [x - w * 0.1, y + j * 0.4], [x + w * 0.62, y + h * 0.52]], { ...s, t: [t, t + 0.03] }); // prettier-ignore
    pen.path([[x - w * 0.55, y + h * 0.5], [x + w * 0.1, y - j * 0.4], [x + w * 0.58, y - h * 0.52 + j]], { ...s, t: [t + 0.03, t + 0.06] }); // prettier-ignore
  });
  const crosses = pen.done(st.shared, { depthTest: false, order: 9 });
  crosses.position.set(ox, oy, 0.25);
  const say = new Pen(st.letters);
  const hand = { face: 'hand', c: RED } as const;
  say.text('Why is this here?', 0.9, 2.86, 0.42, { ...hand, rot: 0.04, t: 0.02 });
  say.path(
    [
      [2.3, 2.75],
      [2.55, 2.45],
      [2.5, 2.15],
    ],
    { w: 2, c: RED, dash: PENCIL, t: [0.04, 0.07] },
  );
  say.text('And this?', -3.4, 2.8, 0.42, { ...hand, rot: -0.03, t: 0.1 });
  say.text('Who asked for three of these?', -3.6, -3.05, 0.4, { ...hand, rot: 0.02, t: 0.5 });
  say.text('That’s it. That’s the one.', -3.5, -3.75, 0.46, { face: 'hand', c: COBALT, rot: 0.03, t: 0.92 }); // prettier-ignore
  const notes = say.done(st.shared);
  notes.position.set(ox, oy, 0.002);

  let seq = 0;
  let lift = 0;
  const press = new Spring(0, 0, 220, 10);
  return {
    stop: 1,
    objects: [model.group, model.ghost, crosses, notes],
    models: [model],
    shot: (p) =>
      p
        ? { x: ox, y: oy - 0.2, z: 0.2, dist: 34, tilt: 0.5 * lift, aimX: 0, aimY: 0.62 }
        : { x: ox, y: oy - 0.2, z: 0.2, dist: 19, tilt: 0.62 * lift, aimX: -0.44, aimY: -0.04 },
    tap: () => (press.v = -9),
    update(dt, _t, smooth) {
      const want = clamp((smooth - 0.42) / 0.5);
      seq = st.ctx.reduced ? want : damp(seq, want, 3.5, dt);
      crosses.progress.value = notes.progress.value = seq * 1.03;
      order.forEach((id, n) => {
        const t = (n / N) * 0.86 + 0.09;
        const gone = smoothstep(t, t + 0.08, seq);
        items[id].p.alpha = 1 - gone;
        items[id].p.position.z = 0.2 - gone * 0.4;
      });
      const to = smoothstep(0.86, 1, seq);
      lift = st.ctx.reduced ? to : damp(lift, to, 4, dt);
      crosses.alpha.value = 1 - 0.86 * lift;
      model.setDepth(lift < 0.002 ? 0 : lift, 0.28 * lift);
      if (st.ctx.reduced) press.snap(0);
      else press.step(dt);
      cap.position.z = clamp(press.x, -1.2, 0.3) * 0.22;
      button.rotation.z = 0;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// 7. About: an argument, settled
// ---------------------------------------------------------------------------------------------
export function argument(st: Studio): Scenery {
  const [ox, oy] = STOPS[7];
  const b = new InkBuilder();
  const TALL = 3.3;
  const seg = st.low ? 16 : 26;
  const mine = b.part('mine');
  const theirs = b.part('theirs');
  for (const p of [mine, theirs]) p.rotation.x = Math.PI / 2;
  mine.position.set(-1.75, 0, 0);
  theirs.position.set(1.75, 0.1, 0);
  const a = buildFigure(b, mine, { seg });
  const c = buildFigure(b, theirs, { seg, wood: '#c3cfe4', joint: '#8fa2c4' });
  a.root.scale.setScalar(TALL);
  c.root.scale.setScalar(TALL * 0.97);
  a.root.rotation.y = 1.15;
  c.root.rotation.y = -1.15;
  const roll = pencil(b, TINT.cobalt, TINT.cobalt, 3.4);
  roll.position.set(4.2, -0.9, 0);
  roll.rotation.z = 0.5;
  const model = b.build(st.shared, { ghost: false });
  model.group.position.set(ox, oy, 0.01);

  const pen = new Pen(st.letters);
  // What they are standing over: a list of three, each settled a different way
  const rows: [string, string][] = [
    ['The colour', 'Won'],
    ['The icon', 'Conceded'],
    ['The type', 'Met in the middle'],
  ];
  pen.rect(-3.1, -3.5, 6.2, 2.2, { w: 1.4 });
  rows.forEach(([l, v], i) => {
    const y = -1.9 - i * 0.7;
    if (i) pen.path([[-3.1, y + 0.55], [3.1, y + 0.55]], { w: 0.7, c: SOFT }); // prettier-ignore
    pen.text(l, -2.85, y, 0.36);
    pen.text(v, -0.75, y - 0.02, 0.42, { face: 'hand', c: RED, t: 0.2 + i * 0.25 });
  });
  pen.path(
    [
      [-0.95, -1.3],
      [-0.95, -3.5],
    ],
    { w: 0.7, c: SOFT },
  );
  pen.arc(0, 0, 3.4, 0.15, Math.PI - 0.15, { w: 0.6, c: SOFT, dash: 2 });
  pen.text('Ask why. Then ask again.', -3.2, 7.4, 0.62, {
    face: 'hand',
    c: RED,
    rot: 0.04,
    t: 0.05,
  });
  const art = pen.done(st.shared);
  art.position.set(ox, oy, 0.002);
  let seq = 0;
  const pose = (f: Figure, t: number, on: number) => {
    // Weight shifting, one arm making the point
    f.arm[0].rotation.set(-0.5 * on, 0, -0.35);
    f.fore[0].rotation.x = -1.1 * on;
    f.arm[1].rotation.set(-1.15 * on + Math.sin(t * 2.6) * 0.16 * on, 0, 0.18);
    f.fore[1].rotation.x = -0.55 - Math.max(0, Math.sin(t * 5.2)) * 0.35 * on;
    f.head.rotation.x = Math.sin(t * 2.6) * 0.09 * on + 0.05;
    f.chest.rotation.x = 0.07 * on;
    f.chest.rotation.y = Math.sin(t * 1.3) * 0.06;
  };
  return {
    stop: 7,
    objects: [model.group, art],
    models: [model],
    shot: (p) =>
      p
        ? { x: ox, y: oy, z: 1.0, dist: 27, tilt: 0.95, aimX: 0, aimY: 0.4 }
        : { x: ox, y: oy, z: 0.9, dist: 16.5, tilt: 0.95, aimX: 0.42, aimY: 0.0 },
    update(dt, time, smooth) {
      const want = smoothstep(6.6, 7, smooth);
      seq = st.ctx.reduced ? want : damp(seq, want, 2.2, dt);
      art.progress.value = seq * 1.02;
      const t = st.ctx.reduced ? 0.6 : time;
      // They take turns
      const turn = 0.5 + 0.5 * Math.tanh(Math.sin(t * 0.8) * 5);
      pose(a, t, 0.25 + 0.75 * turn);
      pose(c, t + 1.7, 0.25 + 0.75 * (1 - turn));
    },
  };
}

// ---------------------------------------------------------------------------------------------
// 8. Contact: signed and stamped
// ---------------------------------------------------------------------------------------------
export function titleBlock(st: Studio): Scenery {
  const [ox, oy] = STOPS[8];
  const b = new InkBuilder();
  const stamp = b.part('stamp');
  const at = (m: Matrix4) => STAND.clone().multiply(m);
  b.add(stamp, box(3.0, 0.1, 1.35, 0.02), TINT.red, at(T(0, 0.05, 0)), { rough: 0.8 });
  b.add(stamp, box(3.1, 0.34, 1.45, 0.06), TINT.wood, at(T(0, 0.27, 0)), { rough: 0.45 });
  b.add(
    stamp,
    revolve(
      [
        [0, 0.42],
        [0.52, 0.42],
        [0.54, 0.5],
        [0.4, 0.58],
        [0.22, 0.78],
        [0.19, 1.05],
        [0.3, 1.35],
        [0.42, 1.65],
        [0.4, 1.92],
        [0.24, 2.1],
        [0, 2.16],
      ],
      st.low ? 28 : 44,
    ),
    TINT.cobalt,
    at(T()),
    { rough: 0.22 },
  );
  const nib = pencil(b, TINT.navy, TINT.navy, 3.8);
  nib.position.set(-0.6, -3.6, 0);
  nib.rotation.z = -0.35;
  const model = b.build(st.shared, { ghost: false });
  model.group.position.set(ox, oy, 0.01);

  const pen = new Pen(st.letters);
  const [l, w] = [-3.9, 7.8];
  pen.rect(l, -2.9, w, 5.7, { w: 2 });
  for (const y of [-1.75, -0.6]) pen.path([[l, y], [l + w, y]], { w: 0.9 }); // prettier-ignore
  pen.path(
    [
      [0, -2.9],
      [0, -0.6],
    ],
    { w: 0.9 },
  );
  const cell = (label: string, x: number, y: number) =>
    pen.text(label, x + 0.16, y, 0.24, { c: SOFT });
  cell('Drawn by', l, -0.98);
  cell('Checked by', 0, -0.98);
  cell('Scale', l, -2.13);
  cell('Revision', 0, -2.13);
  pen.text('Whoever has to use it', 0.16, -1.52, 0.33);
  pen.text('Yours, not mine', l + 0.16, -2.67, 0.33);
  pen.text('Whatever you need', 0.16, -2.67, 0.33);
  const signed = new Pen(st.letters);
  signed.text('Max Daniels', l + 1.2, -1.55, 0.44, {
    face: 'hand',
    c: COBALT,
    t: 0.05,
    rot: 0.03,
  });
  signed.path([[l + 1.15, -1.63], [l + 2.2, -1.62], [l + 3.6, -1.53], [l + 2.9, -1.67]], { w: 1.8, c: COBALT, t: [0.7, 0.95] }); // prettier-ignore
  const mark = new Pen(st.letters);
  mark.rect(-1.5, -0.62, 3, 1.24, { w: 4.4, c: RED, dash: PENCIL });
  mark.rect(-1.41, -0.53, 2.82, 1.06, { w: 1.4, c: RED, dash: PENCIL });
  mark.text('APPROVED', 0, -0.05, 0.56, { align: 'centre', c: RED });
  mark.text('after some arguing', 0, -0.38, 0.24, { align: 'centre', c: RED });
  const drawings: Drawing[] = [pen, signed, mark].map((p, i) => {
    const d = p.done(st.shared, { order: 1 + i * 0.1 });
    d.position.set(ox, oy, 0.002 + i * 0.001);
    return d;
  });
  const REST: [number, number, number] = [2.15, 1.35, 0];
  const HIT: [number, number, number] = [-1.55, 1.1, 0.16];
  drawings[2].position.x += HIT[0];
  drawings[2].position.y += HIT[1];
  drawings[2].rotation.z = HIT[2];

  let clock = st.ctx.reduced ? 99 : 0;
  return {
    stop: 8,
    objects: [model.group, ...drawings],
    models: [model],
    shot: (p) =>
      p
        ? { x: ox, y: oy, z: 0.4, dist: 58, tilt: 0.45, aimX: 0, aimY: 0.76 }
        : { x: ox, y: oy, z: 0.4, dist: 19.5, tilt: 0.72, aimX: 0.4, aimY: 0.08 },
    update(dt, _t, smooth) {
      if (smooth > 7.72) clock += dt;
      else if (smooth < 7.3 && !st.ctx.reduced) clock = 0;
      drawings[1].progress.value = clock > 90 ? 2 : clamp((clock - 0.2) / 1.1) * 1.05;
      const t = clock - 1.35;
      const go = smoothstep(0, 0.45, t);
      const down = clamp((t - 0.5) / 0.14) ** 2;
      const back = smoothstep(0.85, 1.6, t);
      const x = lerp(lerp(REST[0], HIT[0], go), REST[0], back);
      const y = lerp(lerp(REST[1], HIT[1], go), REST[1], back);
      const arc = Math.max(0, go * (1 - down) * 1.5, Math.sin(Math.PI * back) * 1.5);
      stamp.position.set(x, y, arc);
      stamp.rotation.z = lerp(lerp(-0.35, HIT[2], go), -0.35, back);
      const squash = down * (1 - smoothstep(0.66, 0.85, t));
      stamp.scale.set(1 + squash * 0.03, 1 + squash * 0.03, 1 - squash * 0.07);
      drawings[2].alpha.value = t > 0.62 ? 0.92 : 0;
    },
  };
}
