// Matchday: a stadium cut open down one end, under lights on a clear night, with a move building.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  ShaderMaterial,
  ShapeUtils,
  SphereGeometry,
  Vector2,
  Vector3,
  AdditiveBlending,
} from 'three';
import { canvasTexture, clamp, lerp, rng, smoothstep } from '../../kit';
import { box, matrix, once, Parts, rod, strut } from './build';
import { INNER, marble, type Marble } from './marble';
import { glowMaterial, NOISE, rgb } from './shaders';

const G = -0.36;
const RED = '#d3202f';
/** Half the pitch, touchline to touchline and goal to goal. */
const PX = 0.245;
const PZ = 0.375;

/** Rounded-rectangle outline of the bowl, `d` outwards from the front row. */
function outline(a: number, d: number): [number, number] {
  const e = 2 / 3.6;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    Math.sign(c) * Math.pow(Math.abs(c), e) * (PX + 0.05 + d),
    Math.sign(s) * Math.pow(Math.abs(s), e) * (PZ + 0.045 + d),
  ];
}
// The near end is cut away so you can see in.
const OPEN = 0.98;
const A0 = Math.PI / 2 + OPEN;
const A1 = Math.PI / 2 + Math.PI * 2 - OPEN;

/** Pulls a cross-section round the bowl. */
function sweep(profile: [number, number][], steps = 150, caps = true): BufferGeometry {
  const pos: number[] = [];
  for (let i = 0; i < steps; i++) {
    const a = lerp(A0, A1, i / steps);
    const b = lerp(A0, A1, (i + 1) / steps);
    for (let k = 0; k < profile.length - 1; k++) {
      const [d0, h0] = profile[k];
      const [d1, h1] = profile[k + 1];
      const [ax, az] = outline(a, d0);
      const [bx, bz] = outline(b, d0);
      const [cx, cz] = outline(a, d1);
      const [ex, ez] = outline(b, d1);
      pos.push(ax, h0, az, bx, h0, bz, cx, h1, cz, bx, h0, bz, ex, h1, ez, cx, h1, cz);
    }
  }
  if (caps) {
    const flat = profile.map(([d, h]) => new Vector2(d, h));
    for (const a of [A0, A1])
      for (const tri of ShapeUtils.triangulateShape(flat, []))
        for (const i of a === A0 ? tri : [...tri].reverse()) {
          const [x, z] = outline(a, profile[i][0]);
          pos.push(x, profile[i][1], z);
        }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}

const ROWS: { d: number; h: number }[] = [];
const bowl: [number, number][] = [
  [0, 0],
  [0, 0.028],
];
{
  let d = 0.004;
  let h = 0.028;
  bowl.push([d, h]);
  for (let i = 0; i < 8; i++) {
    ROWS.push({ d: d + 0.011, h });
    d += 0.02;
    bowl.push([d, h]);
    h += 0.0125;
    bowl.push([d, h]);
  }
  d += 0.012;
  bowl.push([d, h]);
  h += 0.045;
  bowl.push([d, h]);
  for (let i = 0; i < 8; i++) {
    ROWS.push({ d: d + 0.01, h });
    d += 0.0175;
    bowl.push([d, h]);
    h += 0.0175;
    bowl.push([d, h]);
  }
  bowl.push([d + 0.012, h], [d + 0.02, 0]);
}
const BACK = bowl[bowl.length - 1][0];
const TOP = bowl[bowl.length - 2][1];

function pitch(g: CanvasRenderingContext2D, w: number, h: number) {
  const sx = w / (2 * PX + 0.07);
  const X = (x: number) => w / 2 + x * sx;
  const Y = (z: number) => h / 2 + z * sx;
  g.fillStyle = '#1b6b34';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? '#24833f' : '#1a6a33';
    g.fillRect(X(-PX), Y(-PZ + (i * PZ) / 7), 2 * PX * sx, (PZ / 7) * sx + 1);
  }
  const r = rng(2);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,200,0.035)' : 'rgba(0,20,0,0.06)';
    g.fillRect(r() * w, r() * h, 2, 5);
  }
  g.strokeStyle = '#f2fff4';
  g.lineWidth = 5;
  g.strokeRect(X(-PX), Y(-PZ), 2 * PX * sx, 2 * PZ * sx);
  g.beginPath();
  g.moveTo(X(-PX), Y(0));
  g.lineTo(X(PX), Y(0));
  g.moveTo(X(0.066), Y(0));
  g.arc(X(0), Y(0), 0.066 * sx, 0, 7);
  g.stroke();
  for (const s of [-1, 1]) {
    g.strokeRect(X(-0.145), Y(s * PZ), 0.29 * sx, -s * 0.118 * sx);
    g.strokeRect(X(-0.066), Y(s * PZ), 0.132 * sx, -s * 0.04 * sx);
    g.beginPath();
    g.arc(
      X(0),
      Y(s * (PZ - 0.079)),
      0.066 * sx,
      s > 0 ? Math.PI * 1.205 : Math.PI * 0.205,
      s > 0 ? Math.PI * 1.795 : Math.PI * 0.795,
    );
    g.stroke();
  }
}

const GOAL_W = 0.062;
const GOAL_H = 0.052;
function goalNet(side: number): BufferGeometry {
  const v: number[] = [];
  const z0 = side * PZ;
  const deep = side * 0.036;
  const N = 14;
  const M = 7;
  const back = (h: number) => z0 + deep * (1 - 0.5 * (h / GOAL_H) ** 2);
  for (let i = 0; i <= N; i++) {
    const x = lerp(-GOAL_W, GOAL_W, i / N);
    for (let k = 0; k < M; k++) {
      const a = (k / M) * GOAL_H;
      const b = ((k + 1) / M) * GOAL_H;
      v.push(x, a, back(a), x, b, back(b));
    }
    v.push(x, GOAL_H, back(GOAL_H), x, GOAL_H, z0);
  }
  for (let k = 0; k <= M; k++) {
    const h = (k / M) * GOAL_H;
    v.push(-GOAL_W, h, back(h), GOAL_W, h, back(h));
    for (const s of [-1, 1]) v.push(s * GOAL_W, h, z0, s * GOAL_W, h, back(h));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  return g;
}

// ---- The move: who has the ball when, ending in the far net ----
const MOVE: [number, number, number][] = [
  // x, z, how high the pass to the next point climbs
  [-0.05, 0.31, 0.005],
  [0.12, 0.23, 0.005],
  [-0.02, 0.13, 0.004],
  [-0.17, 0.05, 0.05],
  [0.17, -0.1, 0.004],
  [0.19, -0.27, 0.06],
  [-0.085, -0.29, 0.012],
  [0.035, -PZ - 0.022, 0],
];
const BEAT = 0.82;
const LOOP = MOVE.length * BEAT + 2.2;

const structure = () =>
  once('stadium', () => {
    const kit = new Parts();
    kit.add(new BoxGeometry(0.001, 0.001, 0.001), '#000000');
    const concrete = new Color('#4f5a62');
    const riser = new Color('#2b343a');
    const step = new Color('#727f88');
    kit.add(sweep(bowl), (p, n) => (n.y > 0.7 ? step : n.y < -0.1 ? riser : concrete), {
      p: [0, G, 0],
    });
    // Red wall round the pitch, and a band between the tiers.
    kit.add(
      sweep(
        [
          [-0.004, 0],
          [-0.004, 0.034],
          [0.002, 0.034],
          [0.002, 0],
        ],
        150,
        false,
      ),
      RED,
      { p: [0, G, 0] },
    );
    const mid = ROWS[8];
    kit.add(
      sweep(
        [
          [mid.d - 0.0125, mid.h - 0.022],
          [mid.d - 0.0125, mid.h + 0.006],
          [mid.d - 0.0085, mid.h + 0.006],
        ],
        150,
        false,
      ),
      '#b81727',
      { p: [0, G, 0] },
    );
    // Roof, cantilevered over the upper tier, with its steelwork.
    const ry = TOP + 0.075;
    const roof: [number, number][] = [
      [BACK - 0.2, ry + 0.028],
      [BACK - 0.2, ry + 0.04],
      [BACK + 0.012, ry + 0.012],
      [BACK + 0.012, ry - 0.004],
      [BACK - 0.2, ry + 0.028],
    ];
    kit.add(sweep(roof), (_, n) => new Color(n.y > 0.3 ? '#8b9c96' : '#4d5c57'), { p: [0, G, 0] });
    kit.add(
      sweep(
        [
          [BACK - 0.204, ry + 0.018],
          [BACK - 0.204, ry + 0.046],
          [BACK - 0.198, ry + 0.046],
        ],
        150,
        false,
      ),
      RED,
      { p: [0, G, 0] },
    );
    for (let i = 0; i <= 26; i++) {
      const a = lerp(A0 + 0.01, A1 - 0.01, i / 26);
      const at = (d: number, h: number) => {
        const [x, z] = outline(a, d);
        return [x, G + h, z] as [number, number, number];
      };
      kit.add(strut(at(BACK - 0.005, 0), at(BACK + 0.008, ry + 0.06), 0.0045), '#93a39d');
      kit.add(strut(at(BACK + 0.008, ry + 0.06), at(BACK - 0.15, ry + 0.036), 0.0025), '#93a39d');
    }
    // Goals.
    for (const s of [-1, 1]) {
      for (const x of [-GOAL_W, GOAL_W])
        kit.add(rod(0.0024, GOAL_H, 8), '#ffffff', { p: [x, G + GOAL_H / 2, s * PZ] });
      kit.add(rod(0.0024, GOAL_W * 2 + 0.004, 8), '#ffffff', {
        p: [0, G + GOAL_H, s * PZ],
        r: [0, 0, Math.PI / 2],
      });
    }
    // Dugouts and corner flags, the flags in green and gold.
    for (const z of [-0.07, 0.07])
      kit.add(box(0.02, 0.022, 0.07, 0.006), '#dfe9e5', { p: [-PX - 0.028, G + 0.011, z] });
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        kit.add(rod(0.0013, 0.04, 6), '#ffffff', { p: [x * PX, G + 0.02, z * PZ] });
        kit.add(box(0.017, 0.006, 0.0012, 0.0005), '#ffc629', {
          p: [x * PX + 0.009, G + 0.0365, z * PZ],
        });
        kit.add(box(0.017, 0.006, 0.0012, 0.0005), '#0f8a4a', {
          p: [x * PX + 0.009, G + 0.0305, z * PZ],
        });
      }
    // Floodlight masts at the four corners.
    const heads: Vector3[] = [];
    const lamps = new Parts();
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const bx = x * 0.6;
        const bz = z * 0.62;
        const y1 = 0.27;
        const w = 0.017;
        for (const [i, k] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          kit.add(
            strut(
              [bx + i * w, G, bz + k * w],
              [bx + i * w * 0.45, y1, bz + k * w * 0.45],
              0.0028,
              5,
            ),
            '#aebcb6',
          );
        for (let i = 0; i < 9; i++) {
          const a = G + (i / 9) * (y1 - G);
          const b = G + ((i + 1) / 9) * (y1 - G);
          const wa = w * (1 - 0.55 * (i / 9));
          const wb = w * (1 - 0.55 * ((i + 1) / 9));
          const f = i % 2 ? 1 : -1;
          kit.add(
            strut([bx - f * wa, a, bz + wa], [bx + f * wb, b, bz + wb], 0.0015, 4),
            '#8b9a94',
          );
          kit.add(
            strut([bx + wa, a, bz - f * wa], [bx + wb, b, bz + f * wb], 0.0015, 4),
            '#8b9a94',
          );
        }
        const head = new Matrix4().lookAt(
          new Vector3(bx, y1 + 0.03, bz),
          new Vector3(0, G, 0),
          new Vector3(0, 1, 0),
        );
        head.setPosition(bx, y1 + 0.03, bz);
        kit.add(box(0.125, 0.082, 0.014, 0.004), '#3c4a46', head);
        for (let i = 0; i < 5; i++)
          for (let k = 0; k < 3; k++)
            lamps.add(
              new SphereGeometry(0.0098, 10, 8),
              '#ffffff',
              head
                .clone()
                .multiply(
                  matrix({ p: [(i - 2) * 0.0235, (k - 1) * 0.0245, -0.008], s: [1, 1, 0.5] }),
                ),
            );
        heads.push(new Vector3(bx, y1 + 0.03, bz));
      }
    // Strip lights under the roof edge.
    lamps.add(
      sweep(
        [
          [BACK - 0.19, ry + 0.022],
          [BACK - 0.182, ry + 0.022],
        ],
        150,
        false,
      ),
      '#fff4d8',
      { p: [0, G, 0] },
    );
    const frame = kit.build((p) => 0.6 + 0.4 * smoothstep(G, G + 0.2, p.y));
    return { frame, lamps: lamps.build(), heads };
  });

const nets = () =>
  once('nets', () => {
    const lines = new Parts();
    for (const s of [-1, 1]) {
      const seg = goalNet(s).getAttribute('position');
      const a = new Vector3();
      const b = new Vector3();
      for (let i = 0; i < seg.count; i += 2) {
        a.fromBufferAttribute(seg, i);
        b.fromBufferAttribute(seg, i + 1);
        if (a.distanceTo(b) < 1e-5) continue;
        lines.add(strut([a.x, G + a.y, a.z], [b.x, G + b.y, b.z], 0.00038, 3), '#ffffff');
      }
    }
    return lines.build();
  });

const fans = () =>
  once('fans', () => {
    // Thirty-odd rows of people, mostly in red, getting up in a wave.
    const r = rng(5);
    const seats: [number, number, number, number][] = [];
    ROWS.forEach(({ d, h }) => {
      let a = A0 + 0.015;
      while (a < A1 - 0.01) {
        const [x, z] = outline(a, d);
        const [x2, z2] = outline(a + 0.01, d);
        const pace = Math.hypot(x2 - x, z2 - z) / 0.01;
        if (r() < 0.93) seats.push([x, h, z, a]);
        a += (0.0125 + r() * 0.0025) / pace;
      }
    });
    const fan = new InstancedBufferGeometry();
    const shape = new Parts()
      // Nearly three thousand of these: every triangle counts.
      .add(rod(0.0054, 0.0125, 6, 0.0046), '#ffffff', { p: [0, 0.006, 0], s: [1, 1, 0.65] })
      .add(new BoxGeometry(0.0044, 0.0048, 0.0044), '#ffffff', { p: [0, 0.0148, 0] })
      .build();
    fan.setAttribute('position', shape.getAttribute('position'));
    fan.setAttribute('normal', shape.getAttribute('normal'));
    const at = new Float32Array(seats.length * 4);
    const shirt = new Float32Array(seats.length * 3);
    const c = new Color();
    const kits = [RED, RED, '#e8323f', '#c21626', '#f4f1ee', '#241a1c', RED, '#a5101e', '#e8323f'];
    seats.forEach(([x, y, z, a], i) => {
      at.set([x, G + y, z, a], i * 4);
      const k = r();
      c.set(k > 0.985 ? '#ffc629' : k > 0.965 ? '#0f8a4a' : kits[Math.floor(r() * kits.length)]);
      c.multiplyScalar(0.65 + r() * 0.5).toArray(shirt, i * 3);
    });
    fan.setAttribute('at', new InstancedBufferAttribute(at, 4));
    fan.setAttribute('shirt', new InstancedBufferAttribute(shirt, 3));
    fan.instanceCount = seats.length;
    return fan;
  });

export const stadiumShapes = [structure, nets, fans];

export function stadium(): Marble {
  const m = marble({
    light: ['#080d11', '#26343e', '#7b92a0', '#1b4a34', '#1d1518'],
    ground: G,
    ambient: 0.8,
    glassTint: '#d3e4f0',
    glassStrength: 0.8,
    edge: 'light',
    rush: { shape: 'pixel', colors: ['#ff4a55', '#ffffff'], count: 170 },
    sky: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        vec3 d = normalize(p);
        float h = d.y + 0.36;
        vec3 c = mix(${rgb('#7b92a0')}, ${rgb('#26343e')}, smoothstep(0.0, 0.5, h));
        c = mix(c, ${rgb('#080d11')}, smoothstep(0.35, 1.15, h));
        c *= 0.8;
        // A clear night: a few stars above the lamps.
        vec3 cell = floor(d * 34.0);
        c += vec3(0.8, 0.9, 1.0) * step(0.975, hash(cell)) * smoothstep(0.3, 0.05, length(fract(d * 34.0) - 0.5)) * smoothstep(0.35, 0.8, h);
        // Rows of lit windows past the stands.
        float a = atan(d.x, d.z);
        vec2 g = vec2(a * 46.0, d.y * 60.0);
        float sky = 0.045 * hash(vec3(floor(a * 13.0), 2.0, 2.0)) - 0.2;
        float lit = step(d.y, sky) * step(0.6, hash(vec3(floor(g), 3.0))) * step(0.3, fract(g.x)) * step(0.4, fract(g.y));
        c = mix(c, ${rgb('#070c10')}, step(d.y, sky) * 0.85);
        return c + lit * ${rgb('#ffcf7a')} * 0.3;
      }`,
    earth: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        float a = atan(p.x, p.z), d = ${G.toFixed(3)} - p.y;
        float w = noise(vec3(a * 5.0, d * 6.0, 1.0));
        float grit = noise(p * 85.0);
        vec3 turf = mix(${rgb('#2f9a4c')}, ${rgb('#14572b')}, smoothstep(0.0, 0.026, d + grit * 0.012));
        vec3 soil = mix(${rgb('#5b3a2a')}, ${rgb('#34201c')}, w * 0.6 + grit * 0.4);
        vec3 sand = mix(${rgb('#b48d57')}, ${rgb('#8f6c45')}, grit);
        vec2 q = vec2(a * 17.0, d * 17.0 + hash(vec3(floor(a * 17.0), 0.0, 0.0)));
        float peb = length(fract(q) - 0.5 + 0.2 * (hash(vec3(floor(q), 1.0)) - 0.5));
        vec3 stone = mix(${rgb('#2a3532')}, ${rgb('#7c8a84')}, smoothstep(0.48, 0.2, peb) * (0.5 + 0.5 * hash(vec3(floor(q), 8.0))));
        float root = smoothstep(0.55, 0.9, noise(vec3(a * 46.0, d * 9.0, 3.0))) * smoothstep(0.12, 0.03, d);
        vec3 c = mix(turf, soil, smoothstep(0.024, 0.03, d + (w - 0.5) * 0.012));
        c = mix(c, ${rgb('#a98a62')}, root * 0.35 * step(0.03, d));
        c = mix(c, sand, smoothstep(0.128, 0.134, d + (w - 0.5) * 0.03));
        c = mix(c, stone, smoothstep(0.178, 0.186, d + (w - 0.5) * 0.03));
        c = mix(c, ${rgb('#1d1518')} * (0.8 + 0.5 * w), smoothstep(0.33, 0.36, d + (w - 0.5) * 0.06));
        // Drains under the pitch: cut pipes, each with a trickle.
        float seg = a * 5.0;
        vec2 pipe = vec2((fract(seg) - 0.5) / 5.0 * 0.86, d - 0.235);
        float r = length(pipe);
        c = mix(c, ${rgb('#c94b3f')}, smoothstep(0.034, 0.031, r));
        c = mix(c, ${rgb('#0a0d0e')}, smoothstep(0.024, 0.021, r));
        c = mix(c, ${rgb('#69a9b8')}, smoothstep(0.022, 0.02, r) * step(0.008 + 0.002 * sin(uTime * 3.0 + a * 40.0), pipe.y));
        float lit = 0.55 + 0.5 * max(dot(n, normalize(vec3(-0.5, 0.7, 0.6))), 0.0);
        return c * lit;
      }`,
    path: [
      new Vector3(0, 0.5, 2.1),
      new Vector3(0.05, 0.13, 0.86),
      new Vector3(0.03, -0.16, 0.42),
      new Vector3(0, -0.29, 0.02),
    ],
    looks: [
      new Vector3(0, 0, 0),
      new Vector3(0, -0.2, -0.1),
      new Vector3(0, -0.3, -0.3),
      new Vector3(0, G + 0.03, -PZ - 0.03),
    ],
    portal: new Vector3(0, G + 0.03, -PZ - 0.03),
    portalRadius: 0.03,
  });
  const { orb, u } = m;

  const { frame, lamps, heads } = structure();
  const body = new Mesh(frame, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  body.castShadow = body.receiveShadow = true;
  orb.add(body);
  orb.add(new Mesh(lamps, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })));

  const w = 2 * PX + 0.07;
  const h = 2 * PZ + 0.07;
  const grass = new Mesh(
    new PlaneGeometry(w, h),
    new MeshLambertMaterial({
      map: canvasTexture(1024, Math.round((1024 * h) / w), pitch),
      emissive: '#1d7a3a',
      emissiveIntensity: 0.16,
    }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = G + 0.003;
  grass.receiveShadow = true;
  const R = Math.sqrt(INNER * INNER - G * G);
  const apron = new Mesh(new CircleGeometry(R, 72), new MeshLambertMaterial({ color: '#232b30' }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = G + 0.0005;
  orb.add(grass, apron);

  const net = new MeshBasicMaterial({ color: '#dff5ec', transparent: true, opacity: 0.5 });
  orb.add(new Mesh(nets(), net));

  const r = rng(6);
  const c = new Color();
  const cheer = { value: 0 };
  const crowd = new Mesh(
    fans(),
    new ShaderMaterial({
      uniforms: { ...u, uCheer: cheer },
      vertexShader: /* glsl */ `
        attribute vec4 at;
        attribute vec3 shirt;
        uniform float uTime, uCheer, uStir;
        varying vec3 vC;
        void main() {
          float id = fract(sin(dot(at.xz, vec2(127.1, 311.7))) * 43758.5);
          float wave = pow(0.5 + 0.5 * sin(at.w * 2.0 - uTime * 1.1), 14.0);
          float up = max(wave, max(uCheer, uStir) * (0.5 + 0.5 * sin(uTime * 13.0 + id * 20.0)));
          vec3 p = position;
          p.y *= 1.0 + 0.55 * up;
          float a = atan(at.x, at.z);
          p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
          p += at.xyz + vec3(0.0, 0.004 * up, 0.0);
          float head = step(0.01245, position.y);
          float lit = 0.3 + 0.36 * max(normal.y, 0.0) + 0.2 * up + 0.12 * id;
          lit *= 0.75 + 0.45 * smoothstep(-0.1, -0.33, at.y);
          vC = mix(shirt, mix(vec3(0.2, 0.09, 0.05), vec3(0.6, 0.36, 0.24), id), head) * lit;
          // Phones and flashes.
          vC += step(0.997, fract(id * 91.0 + floor(uTime * 5.0) * 0.137)) * 1.6;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC;
        uniform float uHaze;
        uniform vec3 uHazeColor;
        void main() {
          gl_FragColor = vec4(mix(vC, uHazeColor, uHaze), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  crowd.frustumCulled = false;
  orb.add(crowd);

  // Players: the reds are where the ball is going, the others are chasing.
  const man = new Parts()
    .add(new CapsuleGeometry(0.0062, 0.011, 4, 8), '#ffffff', { p: [0, 0.021, 0] })
    .add(new SphereGeometry(0.0055, 10, 8), '#6b4433', { p: [0, 0.0385, 0] })
    .add(new CapsuleGeometry(0.0027, 0.011, 3, 6), '#e8e8e8', { p: [0.0035, 0.008, 0] })
    .add(new CapsuleGeometry(0.0027, 0.011, 3, 6), '#e8e8e8', { p: [-0.0035, 0.008, 0] })
    .build();
  const N = 20;
  const players = new InstancedMesh(man, new MeshLambertMaterial({ vertexColors: true }), N);
  players.castShadow = true;
  players.frustumCulled = false;
  const squad = Array.from({ length: N }, (_, i) => {
    const mine = i < MOVE.length - 1;
    // Everyone else keeps to the sides: the way in runs down the middle.
    const wide = 0.08 + r() * 0.12;
    const red = mine || i < 10;
    players.setColorAt(i, c.set(i === 19 ? '#ffd23c' : red ? '#ff2f40' : '#e9f2ff'));
    return {
      x: mine ? MOVE[i][0] : i % 2 ? wide : -wide,
      z: mine ? MOVE[i][1] : i === 19 ? -PZ + 0.03 : -0.31 + r() * 0.6,
      p: r() * 9,
      mine,
      keeper: i === 19,
    };
  });
  const ball = new Mesh(
    new SphereGeometry(0.0062, 14, 10),
    new MeshBasicMaterial({ color: '#ffffff' }),
  );
  const trail = new Mesh(new PlaneGeometry(1, 1), glowMaterial('#fff8e0', 0.5));
  trail.scale.setScalar(0.07);
  orb.add(players, ball, trail);

  // Shafts of light from the masts, thickened by the night air.
  const cone = new ConeGeometry(0.3, 1, 40, 1, true);
  cone.translate(0, -0.5, 0);
  cone.rotateX(-Math.PI / 2);
  const shaft = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: u as unknown as Record<string, { value: unknown }>,
    vertexShader: /* glsl */ `
      varying vec3 vN, vV, vP;
      void main() {
        vP = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vV, vP;
      uniform float uTime, uHaze, uInside;
      ${NOISE}
      void main() {
        float k = abs(vP.z);
        float s = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
        float mist = 0.55 + 0.6 * noise(vec3(vP.xy * 7.0, vP.z * 5.0 - uTime * 0.5));
        float a = s * mist * pow(1.0 - clamp(k, 0.0, 1.0), 1.5) * smoothstep(0.0, 0.06, k);
        gl_FragColor = vec4(${rgb('#d4e9fa')} * a * 0.15 * (1.0 - uHaze) * (1.0 - 0.6 * uInside), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const aim = new Vector3();
  heads.forEach((p) => {
    const s = new Mesh(cone, shaft);
    s.position.copy(p);
    aim.set(p.x * 0.05, G, p.z * 0.1);
    s.up.set(0, 1, 0);
    s.lookAt(aim);
    s.scale.set(1, 1, p.distanceTo(aim) * 0.96);
    s.renderOrder = 5;
    const g = new Mesh(new PlaneGeometry(1, 1), glowMaterial('#e4f1ff', 0.85));
    g.position.copy(p).multiplyScalar(0.985);
    g.scale.setScalar(0.5);
    g.renderOrder = 7;
    orb.add(s, g);
  });

  const key = new DirectionalLight('#f4faff', 2.6);
  key.position.set(-0.9, 1.7, 0.9);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.3 });
  key.shadow.camera.far = 4;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.006;
  key.shadow.radius = 3;
  const back = new DirectionalLight('#bfe9ff', 1.1);
  back.position.set(0.8, 1.1, -1);
  orb.add(key, key.target, back, back.target, new HemisphereLight('#a9c2d6', '#14301f', 0.7));
  m.shadow = key;

  const M = new Matrix4();
  let stir = 0;
  const pos = new Vector3();
  m.update = (time, dt, spin) => {
    stir += (clamp(Math.abs(spin) * 0.16) - stir) * Math.min(1, dt * 1.8);
    u.uStir.value = stir;
    const t = time % LOOP;
    const i = Math.min(Math.floor(t / BEAT), MOVE.length - 1);
    const k = clamp(t / BEAT - i);
    const from = MOVE[i];
    const to = MOVE[Math.min(i + 1, MOVE.length - 1)];
    // Struck hard, arrives softer.
    const e = 1 - Math.pow(1 - k, 1.7);
    const scored = i >= MOVE.length - 1;
    pos.set(
      lerp(from[0], to[0], e),
      G + 0.0095 + Math.sin(e * Math.PI) * from[2] + (i === MOVE.length - 2 ? 0.02 * e : 0),
      lerp(from[1], to[1], e),
    );
    if (scored) pos.y = G + 0.0095 + 0.02 * Math.max(0, 1 - (t - i * BEAT) * 2.5);
    ball.position.copy(pos);
    trail.position.copy(pos);
    cheer.value += ((scored ? 1 : 0) - cheer.value) * Math.min(1, dt * (scored ? 7 : 1.2));
    squad.forEach((s, n) => {
      const run = s.mine ? smoothstep(-1.6, 0, t / BEAT - n) * 0.02 - 0.02 : 0;
      const jig = s.mine ? 0.004 : 0.018;
      let x = s.x + Math.sin(time * 0.6 + s.p) * jig;
      let z = s.z - run + Math.cos(time * 0.47 + s.p) * jig;
      if (s.keeper) {
        // At full stretch, and still nowhere near it.
        x = clamp(pos.x * 0.25, -0.03, 0.03) - 0.05 * u.uInside.value - (scored ? 0.02 : 0);
        z = s.z;
      }
      const hop = scored && s.mine ? Math.abs(Math.sin(time * 9 + n)) * 0.014 : 0;
      const lean = Math.sin(time * 8 + s.p) * 0.12;
      M.copy(
        matrix({ p: [x, G + 0.003 + hop, z], r: [lean, Math.atan2(pos.x - x, pos.z - z), 0] }),
      );
      players.setMatrixAt(n, M);
    });
    players.instanceMatrix.needsUpdate = true;
  };
  return m;
}
