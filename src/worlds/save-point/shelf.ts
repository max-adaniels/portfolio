// The shelf of small things by the door: scarves, balls, shoes, a mug, and a match on the telly.
import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { canvasTexture, rng } from '../kit';
import { ball, box, Build, cbox, cyl, lathe, PAT, ring, sheet, tube, type Look } from './build';
import { screen } from './pixel';
import { spring, type Bench } from './toy';

const X = -2.18;
const Z = 0.52;
const TOP = 0.86;

/** Truncated icosahedron, painted by asking which panel each point is nearest. */
function footballTexture() {
  const p = (1 + Math.sqrt(5)) / 2;
  const five: Vector3[] = [];
  for (const a of [-1, 1])
    for (const c of [-p, p])
      five.push(new Vector3(0, a, c), new Vector3(a, c, 0), new Vector3(c, 0, a));
  const six: Vector3[] = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) for (const c of [-1, 1]) six.push(new Vector3(a, b, c));
  for (const a of [-1 / p, 1 / p])
    for (const c of [-p, p])
      six.push(new Vector3(0, a, c), new Vector3(a, c, 0), new Vector3(c, 0, a));
  // Icosahedron vertices are the dodecahedron's faces with the axes swapped.
  const faces = [
    ...five.map((v) => ({ v: v.normalize(), k: 1.018, dark: true })),
    ...six.map((v) => ({ v: new Vector3(v.x, v.z, v.y).normalize(), k: 1, dark: false })),
  ];
  return canvasTexture(512, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    const v = new Vector3();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        v.setFromSphericalCoords(1, ((y + 0.5) / h) * Math.PI, (x / w) * Math.PI * 2);
        let a = -2;
        let b = -2;
        let dark = false;
        for (const f of faces) {
          const d = v.dot(f.v) * f.k - (f.dark ? 0.032 : 0);
          if (d > a) {
            b = a;
            a = d;
            dark = f.dark;
          } else if (d > b) b = d;
        }
        const seam = Math.min(1, (a - b) * 46);
        const o = (y * w + x) * 4;
        const c = dark ? [32, 38, 38] : [238, 230, 212];
        for (let i = 0; i < 3; i++) img.data[o + i] = c[i] * (0.35 + 0.65 * seam);
        img.data[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  });
}

function shoe(b: Build, tone: string, mid: string): void {
  const L = 0.27;
  const wide = (t: number) =>
    0.036 +
    0.013 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) -
    0.008 * Math.sin(t * Math.PI * 2 - 0.6) * (t < 0.6 ? 1 : 0.4) -
    Math.pow(Math.max(0, t - 0.78) / 0.22, 2) * 0.026 -
    Math.pow(Math.max(0, 0.1 - t) / 0.1, 2) * 0.012;
  const tall = (t: number) =>
    (t < 0.36
      ? 0.083 - 0.02 * Math.sin((t / 0.36) * Math.PI)
      : 0.083 - Math.pow((t - 0.36) / 0.64, 0.8) * 0.052) -
    Math.pow(Math.max(0, t - 0.9) / 0.1, 2) * 0.018;
  // Foam: swept up at the toe and heel, wider than the foot it carries.
  b.add(
    sheet(20, 46, (u, v, o) => {
      const a = u * Math.PI * 2;
      const t = v;
      const pinch = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t - 0.5) * 2, 9)));
      const w = (wide(t) + 0.006) * pinch;
      const lift =
        0.02 * Math.pow(Math.max(0, t - 0.62) / 0.38, 2) +
        0.007 * Math.pow(Math.max(0, 0.16 - t) / 0.16, 2);
      const h = 0.034 - 0.012 * t;
      const sx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.45);
      const sy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.55);
      o.set(sx * w, lift + h / 2 + (sy * h) / 2, (t - 0.5) * (L + 0.012));
    }),
    { c: mid, r: 0.75, paint: (_x, y) => (y < 0.005 ? '#2a2f2e' : null) },
  );
  // Knitted upper, open at the ankle.
  b.add(
    sheet(30, 40, (u, v, o) => {
      const t = 0.012 + v * 0.976;
      const cut =
        t < 0.36
          ? 0.2 + 0.05 * Math.sin((t / 0.36) * Math.PI)
          : Math.max(0, 0.2 - (t - 0.36) * 2.6);
      const a = Math.PI * (cut * 0.9 + 0) + u * (Math.PI * 2 - Math.PI * cut * 1.8);
      const w = wide(t) * Math.sqrt(Math.max(0.001, 1 - Math.pow(Math.abs(t - 0.5) * 2, 12)));
      const s = Math.sin(a);
      const c = Math.cos(a);
      const lift = 0.018 * Math.pow(Math.max(0, t - 0.62) / 0.38, 2);
      const up = Math.max(0, c);
      o.set(
        s * w * (1 - up * 0.32),
        0.024 + lift + (c > 0 ? c * tall(t) : c * 0.004),
        (t - 0.5) * L,
      );
    }),
    {
      c: tone,
      r: 0.85,
      p: PAT.knit,
      paint: (x, y, z) => {
        const s = z * 1.0 + y * 0.9;
        if (Math.abs(x) > 0.017 && s > 0.024 && s < 0.036) return mid;
        if (z < -0.105) return '#2a2f2e';
        return null;
      },
    },
  );
  b.add(ball(1, 18, 12), { c: '#141a1a', r: 1 }, 0, 0.066, -0.078, 0, 0, 0, [0.022, 0.012, 0.042]);
  b.add(
    sheet(4, 10, (u, v, o) =>
      o.set((u - 0.5) * 0.034, 0.08 + v * 0.02 - Math.pow(1 - v, 2) * 0.022, 0.025 - v * 0.066),
    ),
    { c: '#2a2f2e', r: 0.85, p: PAT.cloth },
  );
  for (let i = 0; i < 5; i++) {
    const z = 0.024 - i * 0.0145;
    const y = 0.079 + i * 0.0055 - (i === 0 ? 0.004 : 0);
    b.add(
      tube(
        [
          [-0.02, y - 0.007, z - 0.004],
          [0, y + 0.003, z],
          [0.02, y - 0.007, z + 0.004],
        ],
        0.0021,
        10,
        6,
      ),
      { c: '#f3ead6', r: 0.8 },
    );
  }
  for (const s of [-1, 1])
    b.add(
      tube(
        [
          [0, 0.106, -0.034],
          [s * 0.016, 0.116, -0.028],
          [s * 0.026, 0.1, -0.022],
          [s * 0.01, 0.103, -0.03],
        ],
        0.0018,
        16,
        6,
      ),
      { c: '#f3ead6', r: 0.8 },
    );
}

export interface Shelf {
  group: Group;
  update: (time: number, dt: number, near: number) => void;
  kick: () => void;
  tap: (ray: Raycaster) => boolean;
}

export function shelf({ mat, ctx }: Bench): Shelf {
  const group = new Group();
  const b = new Build();
  const oak: Look = { c: '#a06b3b', r: 0.45, p: PAT.woodZ };
  // Two rows of cubbies.
  b.at(X, 0, Z, (d) => {
    for (const y of [0.05, 0.44, TOP - 0.03]) d.add(box(0.38, 0.03, 1.1, 0.006), oak, 0, y, 0);
    for (const z of [-0.535, 0, 0.535])
      d.add(box(0.38, TOP - 0.05, 0.03, 0.006), { ...oak, p: PAT.woodY }, 0, 0.04, z);
    d.add(
      box(0.012, TOP - 0.06, 1.08, 0.002, 1),
      { ...oak, c: '#6d4727', p: PAT.woodY },
      -0.18,
      0.05,
      0,
    );
    for (const z of [-0.5, 0.5])
      for (const x of [-0.15, 0.15])
        d.add(cyl(0.016, 0.012, 0.05, 0.003, 12), { c: '#c08a3e', r: 0.3, m: 0.95 }, x, 0, z);
    // Lower left: boxes of games with invented spines. Lower right is left for the rugby ball.
    const r = rng(77);
    let z = -0.5;
    for (let i = 0; i < 12; i++) {
      const w = 0.026 + r() * 0.012;
      const c = ['#28504a', '#b8452a', '#d9a14a', '#3a2a22', '#7a8f6a', '#e3d7bd'][
        Math.floor(r() * 6)
      ];
      d.add(box(0.2, 0.25 + (i % 4) * 0.012, w, 0.003), { c, r: 0.4 }, 0.03, 0.08, z + w / 2);
      d.add(
        box(0.002, 0.05, w * 0.55, 0.0006, 1),
        { c: '#f3e3c0', r: 0.6 },
        0.131,
        0.12 + (i % 3) * 0.05,
        z + w / 2,
      );
      z += w + 0.0015;
    }
    // Upper left: mug, tin, small cactus. Upper right: folded jersey-coloured blankets.
    d.at(0.05, 0.47, -0.36, (m) => {
      m.add(
        lathe(
          [
            [0, 0],
            [0.034, 0],
            [0.043, 0.006],
            [0.045, 0.09],
            [0.0465, 0.095],
            [0.044, 0.098],
            [0.041, 0.095],
            [0.039, 0.012],
            [0, 0.01],
          ],
          36,
        ),
        { c: '#c8321f', r: 0.25, paint: (_x, y) => (y > 0.034 && y < 0.062 ? '#f7efdd' : null) },
      );
      m.add(
        ring(0.026, 0.006, 22, 9, Math.PI),
        { c: '#c8321f', r: 0.25 },
        0.0,
        0.05,
        0.043,
        0,
        -Math.PI / 2,
        -Math.PI / 2,
      );
    });
    d.at(0.03, 0.47, -0.16, (m) => {
      m.add(cyl(0.05, 0.038, 0.07, 0.004, 28), { c: '#c08a5a', r: 0.9, p: PAT.plaster });
      m.add(
        ball(0.042, 22, 16),
        {
          c: '#5b8a52',
          r: 0.7,
          paint: (x, _y, zz) => (Math.floor((Math.atan2(x, zz) + 3.15) * 5) % 2 ? '#457243' : null),
        },
        0,
        0.1,
        0,
        0,
        0,
        0,
        [1, 1.35, 1],
      );
      m.add(
        ball(0.012, 12, 8),
        { c: '#f08a4b', r: 0.7 },
        0.004,
        0.158,
        0.004,
        0,
        0,
        0,
        [1, 0.7, 1],
      );
    });
    for (let i = 0; i < 3; i++)
      d.add(
        cbox(0.27, 0.05, 0.36, 0.022, 4),
        { c: ['#e3d7bd', '#b8572f', '#28504a'][i], r: 1, p: PAT.knit },
        0.01,
        0.497 + i * 0.05,
        0.28,
      );
    // Telly.
    d.at(-0.03, TOP, -0.2, (t) => {
      t.add(box(0.24, 0.3, 0.4, 0.03, 4), { c: '#b8572f', r: 0.35 }, 0, 0.022, 0);
      t.add(box(0.02, 0.232, 0.27, 0.014, 3), { c: '#1b2223', r: 0.4 }, 0.115, 0.056, -0.045);
      for (const y of [0.24, 0.185])
        t.add(
          cyl(0.018, 0.02, 0.016, 0.004, 24),
          { c: '#ece2cb', r: 0.35 },
          0.12,
          y,
          0.145,
          0,
          0,
          -Math.PI / 2,
        );
      for (let i = 0; i < 6; i++)
        t.add(
          cbox(0.004, 0.004, 0.05, 0.001, 1),
          { c: '#6e2f17', r: 0.6 },
          0.1205,
          0.07 + i * 0.013,
          0.145,
        );
      for (const zz of [-0.15, 0.15])
        for (const x of [-0.08, 0.08])
          t.add(cyl(0.01, 0.007, 0.026, 0.002, 10), { c: '#7c4e2c', r: 0.5 }, x, 0, zz);
      for (const s of [-1, 1])
        t.add(
          tube(
            [
              [-0.02, 0.32, 0],
              [-0.03, 0.43, s * 0.05],
              [-0.04, 0.55, s * 0.12],
            ],
            0.0022,
            10,
            6,
          ),
          { c: '#c9ccc8', r: 0.25, m: 0.9 },
        );
      t.add(ball(0.03, 16, 10), { c: '#1b2223', r: 0.5 }, -0.02, 0.318, 0, 0, 0, 0, [1, 0.5, 1]);
    });
  });

  // Peg rail with two scarves: red and white, green and gold. Just colours, no badges.
  b.add(cbox(0.022, 0.07, 1.16, 0.006, 2), oak, -2.386, 1.86, 0.52);
  const scarf = (z: number, one: string, two: string, bar: string, long: number, wide: number) => {
    b.add(
      cyl(0.009, 0.012, 0.075, 0.004, 14),
      { c: '#c08a3e', r: 0.3, m: 0.95 },
      -2.375,
      1.855,
      z,
      0,
      0,
      -Math.PI / 2,
    );
    for (const [s, len, off] of [
      [-1, long, 0],
      [1, long * 0.82, 0.018],
    ] as const) {
      const rows = Math.round(len / 0.0165);
      b.add(
        sheet(10, rows, (u, v, o) => {
          const drop = 1 - v;
          const open = Math.min(1, drop * 5);
          const w = wide * (0.32 + 0.68 * open);
          const y = 1.878 - drop * len - (1 - open) * 0.0;
          const fold = Math.sin(u * 9 + drop * 3 + s) * 0.008 * (0.5 + open);
          o.set(
            -2.338 + off + fold + (1 - open) * 0.012,
            y,
            z + s * (0.012 + w * 0.42 * open) + (u - 0.5) * w,
          );
        }),
        {
          c: one,
          r: 1,
          p: PAT.knit,
          paint: (_x, y) => {
            const k = (1.878 - y) / len;
            const n = Math.floor(k * 14);
            if (k > 0.965) return bar;
            return n % 2 ? two : null;
          },
        },
      );
      for (let i = 0; i < 9; i++)
        b.add(
          cyl(0.0016, 0.0022, 0.035, 0.0005, 5),
          { c: i % 2 ? one : two, r: 1 },
          -2.334 + off,
          1.878 - len - 0.033,
          z + s * (0.012 + wide * 0.42) + (i / 8 - 0.5) * wide * 0.94,
        );
    }
  };
  scarf(0.3, '#c8281c', '#f4ead6', '#f4ead6', 0.62, 0.125);
  scarf(0.76, '#1c5a3c', '#e0a52e', '#1c5a3c', 0.68, 0.125);

  // Shoes on the mat, one not quite straight.
  b.at(-2.1, 0.018, 1.4, (d) => shoe(d, '#d2532c', '#f3ead6'), Math.PI / 2 + 0.1);
  b.at(-2.06, 0.018, 1.56, (d) => shoe(d, '#d2532c', '#f3ead6'), Math.PI / 2 - 0.22);
  group.add(b.mesh(mat));

  // Balls that can be played with.
  const football = new Mesh(
    ball(0.108, 48, 32),
    new MeshStandardMaterial({ map: footballTexture(), roughness: 0.42 }),
  );
  const rugby = new Mesh(
    new Build()
      .add(
        lathe(
          Array.from({ length: 41 }, (_, i) => {
            const t = (i / 40) * Math.PI;
            return [Math.pow(Math.sin(t), 0.86) * 0.088 + 0.00001, -Math.cos(t) * 0.142] as const;
          }),
          48,
        ),
        {
          c: '#f1e7d0',
          r: 0.55,
          p: PAT.leather,
          paint: (x, y, z) => {
            const a = Math.atan2(z, x);
            if (Math.abs(y) > 0.112) return '#1c5a3c';
            if (Math.abs(y) > 0.096) return '#e0a52e';
            return Math.abs(Math.sin(a * 2)) < 0.045 ? '#9c9079' : null;
          },
        },
      )
      .geometry(),
    mat,
  );
  const balls = [
    {
      m: football,
      r: 0.108,
      x: X + 0.02,
      y: TOP + 0.108,
      z: Z + 0.32,
      sq: spring(1, 260, 9),
      h: 0,
      v: 0,
      w: 0,
      roll: 0.4,
      lean: 0,
    },
    {
      m: rugby,
      r: 0.088,
      x: X + 0.04,
      y: 0.08 + 0.088,
      z: Z + 0.27,
      sq: spring(1, 260, 9),
      h: 0,
      v: 0,
      w: 0,
      roll: 0.3,
      lean: Math.PI / 2 - 0.1,
    },
  ];
  for (const k of balls) {
    k.m.castShadow = k.m.receiveShadow = true;
    group.add(k.m);
  }

  // The match: two sides, one ball, nobody you know.
  const tv = screen(new PlaneGeometry(0.245, 0.196).rotateY(Math.PI / 2), 60, 48, 1.5, 0.3);
  tv.mesh.position.set(X + 0.0965, TOP + 0.172, Z - 0.245);
  group.add(tv.mesh);
  const rand = rng(5);
  const men = Array.from({ length: 14 }, (_, i) => ({
    side: i % 2,
    x: rand() * 60,
    y: 12 + rand() * 28,
    a: rand() * 6,
    s: 0.7 + rand(),
  }));
  let since = 1;

  function drawMatch(t: number): void {
    const { g } = tv;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#2f7a4a' : '#38894f';
      g.fillRect(i * 8 - 2, 0, 8, 48);
    }
    g.fillStyle = 'rgba(240,240,220,.55)';
    g.fillRect(0, 6, 60, 1);
    g.fillRect(0, 43, 60, 1);
    g.fillRect(30, 6, 1, 38);
    g.fillRect(0, 16, 9, 1);
    g.fillRect(0, 33, 9, 1);
    g.fillRect(8, 16, 1, 18);
    const bx = 30 + Math.sin(t * 0.9) * 22 + Math.sin(t * 2.3) * 5;
    const by = 25 + Math.sin(t * 1.3 + 1) * 13;
    for (const p of men) {
      const dx = bx - p.x;
      const dy = by - p.y;
      const d = Math.hypot(dx, dy) + 1;
      const chase = d < 16 ? 0.05 : 0.012;
      p.x += dx * chase + Math.cos(t * p.s + p.a) * 0.32;
      p.y += dy * chase + Math.sin(t * p.s * 1.2 + p.a) * 0.26;
      for (const o of men) {
        if (o === p) continue;
        const [ex, ey] = [p.x - o.x, p.y - o.y];
        const e = ex * ex + ey * ey;
        if (e < 60 && e > 0.01) {
          p.x += (ex / e) * 1.1;
          p.y += (ey / e) * 1.1;
        }
      }
      p.x = Math.min(57, Math.max(1, p.x));
      p.y = Math.min(40, Math.max(8, p.y));
      g.fillStyle = 'rgba(10,30,18,.5)';
      g.fillRect(Math.round(p.x) + 1, Math.round(p.y) + 3, 2, 1);
      g.fillStyle = p.side ? '#d8321f' : '#f2ead8';
      g.fillRect(Math.round(p.x), Math.round(p.y), 2, 3);
    }
    g.fillStyle = '#fff';
    g.fillRect(Math.round(bx), Math.round(by), 1, 1);
    tv.push();
  }
  drawMatch(0);

  function kick(i: number, power: number): void {
    const k = balls[i];
    k.v = power;
    k.w = 5 + power * 2;
    k.sq.kick(-3);
  }

  return {
    group,
    kick: () => {
      kick(0, 2.5);
      ctx.announce('The football bounces.');
    },
    tap: (ray) => {
      for (let i = 0; i < 2; i++)
        if (ray.intersectObject(balls[i].m).length) {
          kick(i, i ? 1.0 : 2.5);
          return true;
        }
      return false;
    },
    update: (time, dt, near) => {
      since += dt;
      if (near > 0.02 && since > 1 / 14 && !ctx.reduced) {
        since = 0;
        drawMatch(time);
      } else if (since > 0.25 && !ctx.reduced) {
        since = 0;
        drawMatch(time);
      }
      for (const [i, k] of balls.entries()) {
        if (k.v || k.h > 0) {
          k.v -= 7.2 * dt;
          k.h += k.v * dt;
          // The rugby ball lives in a cubby, so it only gets a small hop.
          if (k.h <= 0) {
            k.h = 0;
            const hit = -k.v;
            k.v = hit > 0.5 ? hit * 0.66 : 0;
            k.sq.kick(-hit * 1.5);
            k.w *= 0.6;
          }
          if (i && k.h > 0.1) {
            k.h = 0.1;
            k.v = -Math.abs(k.v) * 0.5;
          }
        }
        k.w *= Math.exp(-1.1 * dt);
        k.roll += k.w * dt;
        const s = Math.max(0.6, k.sq.step(dt));
        k.m.position.set(k.x, k.y + k.h - (1 - s) * k.r, k.z);
        if (i) k.m.rotation.set(k.lean, 0, k.roll);
        else k.m.rotation.set(k.roll, 0.5, 0.3);
        k.m.scale.set(2 - s > 1.3 ? 1.3 : 1 + (1 - s) * 0.5, s, 1 + (1 - s) * 0.5);
      }
    },
  };
}
