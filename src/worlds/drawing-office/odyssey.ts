// A globe in a graduated meridian ring, on a geared stand with a crank. Drop pins to plan a trip:
// each country you visit fills in, as it does in the app.
import { CanvasTexture, Matrix4, SphereGeometry, Sphere, SRGBColorSpace, Vector3 } from 'three';
import { clamp, damp, disposeTree } from '../kit';
import { countryAt, readAtlas, type Country, type LonLat } from './atlas';
import { TINT, type Callout, type Exhibit, type Studio } from './exhibit';
import { ball, box, circlePts, cyl, gear, revolve, ring, Spring, T, tube, V } from './geo';
import { COBALT, INK, InkBuilder, RED, SOFT } from './ink';
import { Pen, type Drawing } from './pen';

const R = 1.52;
const AXIS = -0.409; // 23.4 degrees
const CY = 0.82;
const PINS = 8;
/** Where the button goes next, as [lon, lat]. */
const TRIP: LonLat[] = [
  [18.4, -33.9],
  [36.8, -1.3],
  [16.4, 48.2],
  [-9.1, 38.7],
  [-74, 40.7],
  [-58.4, -34.6],
  [139.7, 35.7],
  [151.2, -33.9],
];

const onGlobe = ([lon, lat]: LonLat, r = R, out = new Vector3()) => {
  const a = (lon * Math.PI) / 180;
  const b = (lat * Math.PI) / 180;
  return out.set(Math.cos(b) * Math.sin(a) * r, Math.sin(b) * r, Math.cos(b) * Math.cos(a) * r);
};

export function odyssey(st: Studio): Exhibit {
  const atlas = readAtlas();
  const seg = st.low ? 40 : 64;

  // ---- The map: countries on a canvas, coastlines as real ink ----
  const canvas = document.createElement('canvas');
  canvas.width = st.low ? 1024 : 2048;
  canvas.height = canvas.width / 2;
  const g = canvas.getContext('2d')!;
  const k = canvas.width / 360;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const visited = new Set<Country>();
  const fill = (c: Country, style: string) => {
    g.fillStyle = style;
    g.beginPath();
    for (const poly of c.polys)
      for (const r of poly) {
        r.forEach(([lon, lat], i) => {
          const x = (lon + 180) * k;
          const y = (90 - lat) * k;
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        });
        g.closePath();
      }
    g.fill('evenodd');
  };
  const paint = () => {
    g.fillStyle = '#c9d6f3';
    g.fillRect(0, 0, canvas.width, canvas.height);
    for (const c of atlas.countries) fill(c, '#f7f4ec');
    for (const c of visited) fill(c, '#4a66e0');
    map.needsUpdate = true;
  };
  paint();

  const b = new InkBuilder();
  const axis = b.part('axis');
  axis.position.y = CY;
  axis.rotation.z = AXIS;
  const globe = b.part('globe', axis);
  b.add(globe, new SphereGeometry(R, seg, seg / 2).rotateY(-Math.PI / 2), '#ffffff', undefined, {
    map: true,
    rough: 0.42,
  });
  for (const { pts, border } of atlas.arcs) {
    if (st.low && border) continue;
    b.line(
      globe,
      pts.map((p) => onGlobe(p, R * 1.0015)),
      border ? 0.45 : 1.05,
      border ? SOFT : INK,
    );
  }
  for (const lat of [-60, -30, 0, 30, 60])
    b.line(
      globe,
      Array.from({ length: 73 }, (_, i) => onGlobe([i * 5, lat], R * 1.001)),
      lat ? 0.35 : 0.7,
      lat ? SOFT : COBALT,
    );
  for (let lon = 0; lon < 360; lon += 30)
    b.line(
      globe,
      Array.from({ length: 33 }, (_, i) => onGlobe([lon, -80 + i * 5], R * 1.001)),
      0.35,
      SOFT,
    );

  // ---- Meridian ring, graduated every ten degrees ----
  const meridian = b.part('meridian', axis);
  b.add(meridian, ring(R + 0.13, R + 0.29, 0.12, st.low ? 56 : 90), TINT.pale, T(0, 0, -0.06, Math.PI / 2), { metal: 0.55, rough: 0.32 }); // prettier-ignore
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36;
    const long = i % 2 === 0;
    b.line(
      meridian,
      [R + 0.15, R + (long ? 0.25 : 0.2)].map((r) => V(Math.cos(a) * r, Math.sin(a) * r, 0.061)),
      long ? 0.8 : 0.5,
    );
  }
  for (const s of [-1, 1]) {
    b.add(meridian, cyl(0.05, 0.36, 16), TINT.slate, T(0, s > 0 ? R - 0.02 : -R - 0.34, 0), { metal: 0.6, rough: 0.3 }); // prettier-ignore
    b.add(meridian, ball(0.075, 16), TINT.cobalt, T(0, s * (R + 0.4), 0), { rough: 0.3 });
  }

  // ---- Stand: a turned foot, a forked bracket and a gear train ----
  const stand = b.part('stand');
  b.add(
    stand,
    revolve(
      [
        [0, -2.72],
        [1.02, -2.72],
        [1.06, -2.68],
        [1.06, -2.58],
        [0.98, -2.52],
        [0.62, -2.46],
        [0.4, -2.36],
        [0.2, -2.24],
        [0.15, -2.05],
        [0.13, -1.55],
        [0.19, -1.42],
        [0.12, -1.3],
        [0, -1.3],
      ],
      st.low ? 32 : 48,
    ),
    TINT.wood,
    undefined,
    { rough: 0.5 },
  );
  for (const z of [-0.11, 0.11]) {
    const arc = circlePts(R + 0.37, 26, -Math.PI * 0.86, -Math.PI * 0.14, z).map((p) => p.add(V(0, CY, 0))); // prettier-ignore
    b.add(stand, tube(arc, 0.045, 40, 10), TINT.steel, undefined, { metal: 0.6, rough: 0.3 });
  }
  for (const s of [-1, 1])
    b.add(stand, cyl(0.1, 0.34, 18), TINT.slate, T(s * (R + 0.37) * Math.cos(Math.PI * 0.14), CY - (R + 0.37) * Math.sin(Math.PI * 0.14), -0.17, Math.PI / 2), { metal: 0.5, rough: 0.3 }); // prettier-ignore

  const M = 0.0442;
  const big = b.part('gear');
  big.position.set(0, -1.78, 0.24);
  b.add(big, gear(28, M * 14, 0.1, 0.07, 5), TINT.sky, undefined, { metal: 0.35, rough: 0.35 });
  b.add(big, cyl(0.1, 0.36, 18), TINT.slate, T(0, 0, -0.24, Math.PI / 2), { metal: 0.5 });
  const small = b.part('pinion');
  small.position.set(M * 20, -1.78, 0.24);
  b.add(small, gear(12, M * 6, 0.12, 0.05), TINT.steel, undefined, { metal: 0.6, rough: 0.3 });
  b.add(small, cyl(0.045, 0.62, 14), TINT.slate, T(0, 0, -0.1, Math.PI / 2), { metal: 0.5 });
  b.add(small, box(0.09, 0.56, 0.05, 0.015), TINT.steel, T(0, 0.22, 0.46), { metal: 0.5 });
  b.add(small, cyl(0.065, 0.3, 16, 0.025), TINT.red, T(0, 0.44, 0.48, Math.PI / 2), { rough: 0.4 });
  b.add(stand, box(1.02, 0.13, 0.08, 0.025), TINT.steel, T(0.45, -1.78, 0.02), { metal: 0.5, rough: 0.35 }); // prettier-ignore
  const idler = b.part('idler');
  idler.position.set(-M * 18.4, -1.78 + M * 7.6, 0.24);
  b.add(idler, gear(12, M * 6, 0.1, 0.05), TINT.pale, undefined, { metal: 0.6, rough: 0.3 });

  // ---- Pins, ready to drop ----
  const pins = Array.from({ length: PINS }, () => {
    const p = b.part('pin', globe);
    b.add(p, ball(0.062, st.low ? 10 : 16), TINT.red, T(0, 0.21, 0), { rough: 0.25 });
    b.add(p, cyl(0.009, 0.2, 6, 0.002), TINT.slate, undefined, { metal: 0.6, line: 0.7 });
    p.scale.setScalar(0.001);
    return { p, drop: new Spring(0, 0, 130, 12), at: [0, 0] as LonLat, on: false };
  });

  const model = b.build(st.shared, { map });

  // ---- The trip ----
  let count = 0;
  let lastName = '';
  let route: Drawing | null = null;
  let draw = 2;
  let angle = -0.45;
  let speed = 0;
  let aim: number | null = null;
  let since = 9;
  const up = new Vector3(0, 1, 0);

  function redraw(): void {
    if (route) {
      model.group.remove(route);
      disposeTree(route);
      route = null;
    }
    if (count < 2) return;
    const pen = new Pen(st.letters);
    for (let i = 1; i < count; i++) {
      const p = onGlobe(pins[i - 1].at, 1);
      const q = onGlobe(pins[i].at, 1);
      const w = Math.max(0.05, p.angleTo(q));
      const n = 28;
      const pts: [number, number, number][] = [];
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const v = p
          .clone()
          .multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w))
          .addScaledVector(q, Math.sin(t * w) / Math.sin(w))
          .multiplyScalar(R * (1.01 + Math.sin(Math.PI * t) * Math.min(0.3, w * 0.2)));
        pts.push([v.x, v.y, v.z]);
      }
      const newest = i === count - 1;
      pen.path(pts, { w: 2, c: RED, t: newest ? [0, 1] : [0, 0] });
    }
    route = pen.done(st.shared, { order: 7, bias: 0.003 });
    draw = st.ctx.reduced ? 2 : 0;
    model.group.add(route);
  }

  function drop(at: LonLat): void {
    if (count === PINS) {
      count = 0;
      visited.clear();
      pins.forEach((p) => {
        p.on = false;
        p.drop.snap(0);
      });
    }
    const pin = pins[count++];
    pin.at = at;
    pin.on = true;
    pin.drop.x = 0;
    pin.drop.v = 0;
    pin.drop.target = 1;
    const c = countryAt(atlas, at[0], at[1]);
    lastName = c?.name ?? 'Open water';
    if (c) visited.add(c);
    paint();
    redraw();
    since = 0;
    const places = `${count} ${count === 1 ? 'stop' : 'stops'}`;
    st.ctx.announce(`Pin dropped on ${lastName}. ${places} on the trip.`);
  }

  const inv = new Matrix4();
  const hit = new Vector3();
  const callouts: Callout[] = [
    { text: 'Meridian ring', side: 'right', part: meridian, at: V(1.25, 1.18, 0.06) },
    { text: 'Tilted 23.4°, like the real one', side: 'right', part: meridian, at: V(0, R + 0.45, 0) }, // prettier-ignore
    { text: 'Hand crank', side: 'right', part: small, at: V(0, 0.44, 0.7), phone: true },
    { text: 'Pinion', side: 'right', part: small, at: V(0.2, -0.12, 0.05) },
    { text: 'Turned foot', side: 'right', part: stand, at: V(0.95, -2.6, 0.4) },
  ];

  return {
    model,
    fit: { w: 4.3, h: 6.1 },
    up: 'y',
    yaw: -0.32,
    lean: 1.02,
    tilt: 0.72,
    float: 2.9,
    hint: 'Drag to spin',
    callouts,
    annotate(pen) {
      const o = { w: 0.6, c: SOFT };
      pen.path([[0, -3.0], [0, 3.1]], { ...o, dash: 2 }); // prettier-ignore
      pen.path([[-2.35, CY], [2.35, CY]], { ...o, dash: 2 }); // prettier-ignore
      const s = Math.sin(-AXIS);
      const c = Math.cos(-AXIS);
      pen.path([[-s * 2.5, CY - c * 2.5], [s * 2.6, CY + c * 2.6]], { w: 0.7, c: COBALT, dash: 2 }); // prettier-ignore
      pen.arc(0, CY, 2.3, Math.PI / 2 + AXIS, Math.PI / 2, { w: 0.6, c: COBALT });
      pen.text('23.4°', 0.28, CY + 2.38, 0.22, { c: COBALT });
      pen.text('NOT TO SCALE', 1.4, -2.7, 0.18, { c: SOFT });
      pen.dim([-1.06, -2.72], [1.06, -2.72], -0.5, 'B');
      pen.dim([1.81, CY - 1.81], [1.81, CY + 1.81], -0.75, 'A', { gap: 0.2 });
      revisions(pen, -4.15, 0.55);
    },
    controls: [
      {
        kind: 'button',
        id: 'pin',
        label: 'Drop a pin',
        onPress: () => {
          const at = TRIP[count % PINS];
          drop(at);
          const to = (-at[0] * Math.PI) / 180 + 0.25;
          aim = angle + Math.atan2(Math.sin(to - angle), Math.cos(to - angle));
        },
      },
      {
        kind: 'button',
        id: 'clear',
        label: 'Start again',
        onPress: () => {
          count = 0;
          visited.clear();
          pins.forEach((p) => {
            p.on = false;
            p.drop.target = 0;
          });
          paint();
          redraw();
          lastName = '';
          st.ctx.announce('Trip cleared');
        },
      },
    ],
    drag(dx) {
      aim = null;
      angle += dx * 0.0075;
      speed = dx * 0.0075 * 45;
    },
    tap(ray) {
      model.group.updateMatrixWorld();
      inv.multiplyMatrices(model.group.matrixWorld, globe.matrixWorld);
      const s = new Sphere(new Vector3().setFromMatrixPosition(inv), R);
      if (!ray.ray.intersectSphere(s, hit)) return;
      hit.applyMatrix4(inv.invert()).normalize();
      drop([
        (Math.atan2(hit.x, hit.z) * 180) / Math.PI,
        (Math.asin(clamp(hit.y, -1, 1)) * 180) / Math.PI,
      ]);
    },
    update(dt, _t, lift) {
      since += dt;
      if (st.ctx.reduced) {
        if (aim !== null) angle = aim;
        aim = null;
        speed = 0;
      } else if (aim !== null) {
        angle = damp(angle, aim, 3.2, dt);
        speed = 0;
        if (Math.abs(aim - angle) < 0.003) aim = null;
      } else {
        angle += speed * dt;
        speed = damp(speed, since > 4 ? 0.09 * lift : 0, 1.7, dt);
      }
      globe.rotation.y = angle;
      small.rotation.z = -angle * 2.4;
      big.rotation.z = angle * 2.4 * (12 / 28) + Math.PI / 28;
      idler.rotation.z = -angle * 2.4 + 0.24;
      for (const { p, drop: d, at, on } of pins) {
        if (st.ctx.reduced) d.snap(d.target);
        else d.step(dt);
        onGlobe(at, 1, hit);
        p.quaternion.setFromUnitVectors(up, hit);
        p.position.copy(hit).multiplyScalar(R + (on ? (1 - clamp(d.x)) * 0.9 : 0));
        const size = on ? 0.35 + 0.65 * d.x : d.x;
        p.scale.setScalar(Math.max(0.001, size));
      }
      if (route) {
        draw = Math.min(2, draw + dt * 0.9);
        route.progress.value = draw;
        route.alpha.value = clamp(lift * 2 - 1);
        model.root.updateMatrixWorld(true);
        model.carry(globe, route);
      }
    },
    dispose: () => map.dispose(),
  };
}

/** Max wanted a Greek ship for the icon. The team wanted a travel icon. The table remembers. */
function revisions(pen: Pen, x: number, y: number): void {
  const w = 2.05;
  const o = { w: 0.8 };
  pen.rect(x, y, w, 2.72, { w: 1.4 });
  for (const h of [0.72, 2.36]) pen.path([[x, y + h], [x + w, y + h]], o); // prettier-ignore
  pen.text('Revisions', x + 0.12, y + 2.46, 0.2);
  pen.text('A', x + 0.12, y + 2.06, 0.2).text('Greek icon.', x + 0.4, y + 2.06, 0.17);
  pen.text('Superseded.', x + 0.4, y + 0.84, 0.17);
  pen.text('B', x + 0.12, y + 0.42, 0.2).text('Travel icon.', x + 0.4, y + 0.42, 0.17);
  pen.text('I conceded.', x + 0.4, y + 0.14, 0.2, { face: 'hand', c: RED });

  // A small galley: hull, ram, sternpost, mast, square sail and oars
  const at = (px: number, py: number): [number, number] => [x + 1.1 + px, y + 1.28 + py];
  const curve = (pts: [number, number][], s = {}) => pen.path(pts.map(([a, c]) => at(a, c)), { w: 0.9, ...s }); // prettier-ignore
  curve([[-0.72, 0.02], [-0.6, -0.02], [-0.5, -0.12], [-0.3, -0.19], [0.3, -0.19], [0.52, -0.11], [0.62, 0.04], [0.66, 0.22], [0.58, 0.32], [0.5, 0.26]]); // prettier-ignore
  curve([
    [-0.72, 0.02],
    [-0.45, 0.04],
    [0.3, 0.03],
    [0.54, 0.09],
    [0.6, 0.2],
  ]);
  curve([
    [-0.02, 0.03],
    [-0.02, 0.62],
  ]);
  curve([
    [-0.38, 0.55],
    [0.34, 0.55],
  ]);
  curve([
    [-0.34, 0.55],
    [-0.38, 0.36],
    [-0.32, 0.16],
    [0.28, 0.16],
    [0.34, 0.36],
    [0.3, 0.55],
  ]);
  curve(
    [
      [-0.02, 0.62],
      [-0.6, 0.04],
    ],
    { w: 0.5 },
  );
  curve(
    [
      [-0.02, 0.62],
      [0.52, 0.12],
    ],
    { w: 0.5 },
  );
  for (let i = 0; i < 7; i++) curve([[-0.3 + i * 0.1, -0.06], [-0.36 + i * 0.1, -0.3]], { w: 0.5 }); // prettier-ignore
  pen.arc(...at(-0.55, -0.02), 0.03, 0, 6.3, { w: 0.7 });
  // Struck through
  pen.path([at(-0.85, -0.3), at(-0.2, 0.12), at(0.85, 0.66)], { w: 2.6, c: RED, dash: 4 });
  pen.path([at(-0.8, 0.62), at(0.1, 0.18), at(0.85, -0.32)], { w: 2.6, c: RED, dash: 4 });
}
