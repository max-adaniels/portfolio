// Save Point: one warm room on a block of night, with a crystal humming over the rug.
import {
  BoxGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  SpotLight,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { canvasTexture, clamp, rng, smoothstep } from '../../kit';
import { box, once, Parts, rod, type Vec3 } from './build';
import { INNER, marble, type Marble } from './marble';
import { glowMaterial, rgb } from './shaders';

const G = -0.42;
/** Half the room, and the height of its walls. */
const R = 0.52;
const WALL = 0.66;
const Y = (h: number) => G + 0.03 + h;

function furniture() {
  const kit = new Parts();
  const r = rng(12);
  // Floor: a slab with planks laid on it.
  kit.add(box(2 * R + 0.05, 0.05, 2 * R + 0.05, 0.01), '#3a2418', { p: [0, G + 0.001, 0] });
  const planks = ['#a4663f', '#b87548', '#96593a', '#ad6c44'];
  for (let i = 0; i < 13; i++) {
    let z = -R;
    while (z < R - 0.01) {
      const len = Math.min(0.2 + r() * 0.35, R - z);
      kit.add(box(0.077, 0.01, len - 0.004, 0.002), planks[Math.floor(r() * 4)], {
        p: [-R + 0.04 + i * 0.08, G + 0.026, z + len / 2],
      });
      z += len;
    }
  }
  // Walls end in a pale cut edge, like a doll's house.
  kit.add(box(0.03, WALL + 0.02, 0.03, 0.004), '#b4683c', {
    p: [-R - 0.012, G + WALL / 2 + 0.02, R + 0.012],
  });
  kit.add(box(0.03, WALL + 0.02, 0.03, 0.004), '#b4683c', {
    p: [R + 0.012, G + WALL / 2 + 0.02, -R - 0.012],
  });
  kit.add(box(0.03, 0.022, 2 * R + 0.05, 0.004), '#b4683c', {
    p: [-R - 0.012, G + WALL + 0.03, 0],
  });
  kit.add(box(2 * R + 0.05, 0.022, 0.03, 0.004), '#b4683c', {
    p: [0, G + WALL + 0.03, -R - 0.012],
  });
  // Skirting.
  kit.add(box(0.012, 0.04, 2 * R, 0.003), '#26382e', { p: [-R + 0.006, Y(0.02), 0] });
  kit.add(box(2 * R, 0.04, 0.012, 0.003), '#26382e', { p: [0, Y(0.02), -R + 0.006] });

  // Bed along the back wall.
  const bx = 0.21;
  const bz = -0.335;
  kit.add(box(0.56, 0.06, 0.32, 0.01), '#7c4630', { p: [bx, Y(0.06), bz] });
  kit.add(box(0.03, 0.2, 0.33, 0.012), '#8f5338', { p: [bx + 0.285, Y(0.12), bz] });
  kit.add(box(0.026, 0.13, 0.33, 0.012), '#8f5338', { p: [bx - 0.285, Y(0.085), bz] });
  kit.add(box(0.53, 0.06, 0.3, 0.025), '#fbf4e4', { p: [bx, Y(0.115), bz] });
  kit.add(box(0.37, 0.05, 0.325, 0.024), '#f1e6cf', { p: [bx - 0.075, Y(0.142), bz + 0.004] });
  for (let i = 0; i < 4; i++)
    kit.add(box(0.012, 0.0505, 0.326, 0.005), i % 2 ? '#e9b23f' : '#2f7a50', {
      p: [bx - 0.21 + i * 0.045, Y(0.1435), bz + 0.004],
    });
  kit.add(box(0.05, 0.055, 0.327, 0.024), '#3e6b55', { p: [bx + 0.115, Y(0.146), bz + 0.004] });
  kit.add(box(0.11, 0.05, 0.2, 0.024), '#fffaf0', {
    p: [bx + 0.205, Y(0.165), bz],
    r: [0, 0.1, 0.25],
  });
  // The cat, asleep on the covers.
  const cat = '#2a211c';
  kit.add(new SphereGeometry(1, 18, 12), cat, {
    p: [bx - 0.1, Y(0.186), bz + 0.03],
    s: [0.055, 0.032, 0.045],
  });
  kit.add(new SphereGeometry(0.023, 14, 10), cat, { p: [bx - 0.052, Y(0.193), bz + 0.062] });
  for (const d of [-0.011, 0.011])
    kit.add(new ConeGeometry(0.008, 0.016, 4), cat, { p: [bx - 0.052 + d, Y(0.217), bz + 0.062] });
  kit.add(new TorusGeometry(0.04, 0.009, 8, 20, 3.6), cat, {
    p: [bx - 0.1, Y(0.176), bz + 0.045],
    r: [Math.PI / 2, 0, 0.6],
  });

  // Desk under the window.
  const dx = -0.375;
  const dz = -0.02;
  kit.add(box(0.27, 0.022, 0.52, 0.006), '#c98956', { p: [dx, Y(0.23), dz] });
  for (const [a, b] of [
    [-0.115, -0.24],
    [-0.115, 0.24],
    [0.115, 0.24],
    [0.115, -0.24],
  ])
    kit.add(rod(0.011, 0.22, 10, 0.014), '#8f5338', { p: [dx + a, Y(0.11), dz + b] });
  kit.add(box(0.2, 0.13, 0.12, 0.008), '#a86a45', { p: [dx - 0.01, Y(0.152), dz + 0.17] });
  for (const y of [0.12, 0.183])
    kit.add(rod(0.005, 0.012, 10), '#ffd9a0', {
      p: [dx + 0.094, Y(y), dz + 0.17],
      r: [0, 0, 1.57],
    });
  // A chunky old television, its console and two pads.
  kit.add(box(0.13, 0.16, 0.2, 0.018), '#8c3f26', { p: [dx - 0.02, Y(0.33), dz - 0.02] });
  kit.add(box(0.09, 0.12, 0.15, 0.03), '#6d2f1d', { p: [dx - 0.08, Y(0.325), dz - 0.02] });
  kit.add(box(0.012, 0.145, 0.19, 0.012), '#d9cdb4', { p: [dx + 0.045, Y(0.332), dz - 0.02] });
  for (const z of [-0.07, -0.05])
    kit.add(rod(0.0055, 0.01, 10), '#ffb454', {
      p: [dx + 0.053, Y(0.267), dz + z],
      r: [0, 0, 1.57],
    });
  for (const s of [-1, 1])
    kit.add(rod(0.0016, 0.12, 5), '#c79a62', {
      p: [dx - 0.03, Y(0.465), dz - 0.02 + s * 0.035],
      r: [s * 0.6, 0, 0],
    });
  kit.add(box(0.075, 0.024, 0.1, 0.006), '#efe4d0', {
    p: [dx + 0.07, Y(0.253), dz - 0.16],
    r: [0, 0.2, 0],
  });
  kit.add(box(0.05, 0.006, 0.03, 0.002), '#3e6b55', {
    p: [dx + 0.066, Y(0.268), dz - 0.16],
    r: [0, 0.2, 0],
  });
  // Mug, books.
  kit.add(rod(0.015, 0.034, 16, 0.017), '#e0692f', { p: [dx + 0.075, Y(0.258), dz + 0.11] });
  kit.add(new TorusGeometry(0.01, 0.003, 6, 14), '#e0692f', {
    p: [dx + 0.092, Y(0.258), dz + 0.11],
  });
  // Chair.
  kit.add(box(0.13, 0.022, 0.13, 0.01), '#e0692f', { p: [-0.13, Y(0.14), 0.05], r: [0, 0.5, 0] });
  kit.add(box(0.018, 0.15, 0.12, 0.009), '#e0692f', {
    p: [-0.075, Y(0.23), 0.02],
    r: [0, 0.5, -0.12],
  });
  for (const [a, b] of [
    [-0.05, 0],
    [0.05, 0.03],
    [-0.01, 0.05],
    [0.0, -0.05],
  ])
    kit.add(rod(0.006, 0.13, 8), '#6b3c2a', { p: [-0.13 + a, Y(0.065), 0.05 + b] });

  // Shelves over the bed.
  const spines = ['#ffb454', '#e0692f', '#5aa7a0', '#3e6b55', '#fbf4e4', '#5aa77a', '#b23a2c'];
  for (const [sy, x0, x1] of [
    [0.44, 0.02, 0.45],
    [0.56, 0.12, 0.45],
  ]) {
    kit.add(box(x1 - x0 + 0.03, 0.012, 0.085, 0.003), '#c98956', {
      p: [(x0 + x1) / 2, Y(sy - 0.006), -R + 0.045],
    });
    let x = x0;
    while (x < x1 - 0.02) {
      const w = 0.011 + r() * 0.012;
      const h = 0.045 + r() * 0.03;
      if (r() > 0.2)
        kit.add(box(w, h, 0.055, 0.002), spines[Math.floor(r() * 7)], {
          p: [x + w / 2, Y(sy + h / 2), -R + 0.045],
          r: [0, 0, r() > 0.88 ? -0.2 : 0],
        });
      else x += 0.02;
      x += w + 0.002;
    }
  }
  // Rug: rings, like ripples from the crystal.
  ['#8c2b20', '#e9c27a', '#2f6b4a', '#c9502f', '#1d2a24'].forEach((c, i) =>
    kit.add(rod(0.215 - i * 0.034, 0.006, 56), c, { p: [0.13, Y(0.003 + i * 0.0012), 0.2] }),
  );
  // Floor lamp in the front corner of the desk wall.
  kit.add(rod(0.05, 0.014, 28, 0.045), '#d9cdb4', { p: [-0.4, Y(0.007), 0.4] });
  kit.add(rod(0.006, 0.44, 10), '#c79a62', { p: [-0.4, Y(0.23), 0.4] });
  // Plant.
  kit.add(
    new LatheGeometry(
      [
        [0, 0],
        [0.034, 0],
        [0.046, 0.07],
        [0.05, 0.074],
        [0.044, 0.08],
        [0, 0.072],
      ].map(([a, b]) => new Vector2(a, b)),
      24,
    ),
    '#e8785a',
    { p: [-0.42, Y(0), -0.42] },
  );
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const h = 0.11 + (i % 4) * 0.035;
    const reach = 0.05 + (i % 3) * 0.022;
    const curve = new CatmullRomCurve3([
      new Vector3(0, 0, 0),
      new Vector3(Math.cos(a) * reach * 0.4, h * 0.7, Math.sin(a) * reach * 0.4),
      new Vector3(Math.cos(a) * reach, h, Math.sin(a) * reach),
    ]);
    kit.add(new TubeGeometry(curve, 8, 0.0022, 5), '#3f7a5a', { p: [-0.42, Y(0.07), -0.42] });
    kit.add(new SphereGeometry(1, 10, 6), i % 2 ? '#5aa77a' : '#3f8f68', {
      p: [-0.42 + Math.cos(a) * reach * 1.15, Y(0.07 + h), -0.42 + Math.sin(a) * reach * 1.15],
      r: [0, -a, -0.5],
      s: [0.032, 0.004, 0.017],
    });
  }
  // Trainers kicked off, a ball, a stack of games.
  for (const [x, z, a] of [
    [0.36, 0.02, 0.4],
    [0.41, 0.06, 1.1],
  ]) {
    kit.add(new CapsuleGeometry(0.013, 0.036, 4, 10), '#fbf4e4', {
      p: [x, Y(0.013), z],
      r: [Math.PI / 2, 0, a],
    });
    kit.add(new SphereGeometry(0.0155, 12, 8), '#e0692f', {
      p: [x + Math.sin(a) * 0.016, Y(0.022), z - Math.cos(a) * 0.016],
    });
  }
  kit.add(
    new SphereGeometry(0.038, 20, 14),
    (p) => new Color(Math.sin(p.x * 95) * Math.sin(p.z * 95) > 0.2 ? '#2a211c' : '#fffaf0'),
    {
      p: [0.42, Y(0.038), 0.36],
    },
  );
  ['#5aa7a0', '#ffb454', '#b23a2c', '#3e6b55'].forEach((c, i) =>
    kit.add(box(0.07, 0.013, 0.05, 0.002), c, {
      p: [-0.1, Y(0.007 + i * 0.0135), 0.42],
      r: [0, 0.3 + i * 0.22, 0],
    }),
  );
  return kit.build((p) => {
    // Corners and undersides sit in shadow.
    const inCorner = smoothstep(-R, -R + 0.22, p.x) * 0.5 + smoothstep(-R, -R + 0.22, p.z) * 0.5;
    return (0.72 + 0.28 * inCorner) * (0.7 + 0.3 * smoothstep(0, 0.18, p.y - G));
  });
}

function wallpaper(g: CanvasRenderingContext2D, w: number, h: number) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#4f6048');
  grad.addColorStop(1, '#3f5040');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < 13; x++) {
      const px = (x + (y % 2) * 0.5 + 0.25) * (w / 13);
      const py = (y + 0.5) * (h / 9);
      g.fillStyle = 'rgba(255,236,190,0.13)';
      if ((x + y) % 3) g.fillRect(px - 3, py - 3, 6, 6);
      else {
        g.fillRect(px - 2, py - 9, 4, 18);
        g.fillRect(px - 9, py - 2, 18, 4);
      }
    }
}

function nightWindow(g: CanvasRenderingContext2D, w: number, h: number) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#16303a');
  grad.addColorStop(0.7, '#2f5a63');
  grad.addColorStop(1, '#8a9a80');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const r = rng(3);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
    const s = r() > 0.85 ? 4 : 2;
    g.fillRect(r() * w, r() * h * 0.7, s, s);
  }
  g.fillStyle = '#fff3d0';
  g.beginPath();
  g.arc(w * 0.68, h * 0.28, w * 0.1, 0, 7);
  g.fill();
  // Mesas, and one campfire.
  g.fillStyle = '#14231f';
  g.fillRect(0, h * 0.84, w, h);
  for (const [x, top, up] of [
    [0.12, 0.2, 0.36],
    [0.74, 0.12, 0.46],
  ]) {
    g.beginPath();
    g.moveTo((x - 0.13) * w, h * 0.85);
    g.lineTo(x * w, h * (0.84 - up));
    g.lineTo((x + top) * w, h * (0.84 - up));
    g.lineTo((x + top + 0.13) * w, h * 0.85);
    g.fill();
  }
  g.fillStyle = '#ffb054';
  g.fillRect(w * 0.53, h * 0.84, 9, 12);
}

/** The television shows the game: a rider, a cactus and the sun going down. */
function screen(g: CanvasRenderingContext2D) {
  const p = (c: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  ['#8a2f3f', '#c94f35', '#ec8338', '#ffbd5b'].forEach((c, i) => p(c, 0, i * 5, 40, 30));
  p('#fff0b8', 24, 9, 10, 12);
  p('#fff0b8', 23, 11, 12, 10);
  p('#a8443a', 2, 15, 11, 9);
  p('#a8443a', 0, 19, 17, 5);
  p('#4a2020', 0, 23, 40, 7);
  p('#e07a3a', 0, 23, 40, 1);
  p('#4f7a4a', 33, 15, 2, 8);
  p('#4f7a4a', 31, 17, 1, 3);
  p('#4f7a4a', 32, 19, 1, 1);
  p('#5a2a18', 12, 17, 10, 3);
  p('#5a2a18', 20, 14, 3, 4);
  p('#5a2a18', 12, 20, 2, 3);
  p('#5a2a18', 19, 20, 2, 3);
  p('#d8412c', 15, 13, 3, 4);
  p('#fff3d6', 14, 11, 5, 1);
  p('#fff3d6', 15, 10, 3, 1);
}

const furnitureShape = () => once('furniture', furniture);
export const roomShapes = [furnitureShape];

export function room(): Marble {
  const m = marble({
    light: ['#070d0e', '#17292a', '#4a5a4a', '#3a2418', '#1f1714'],
    ground: G,
    ambient: 0.55,
    glassTint: '#ffd9a0',
    glassStrength: 0.8,
    edge: 'pixel',
    rush: { shape: 'pixel', colors: ['#a8ffe0', '#ffb454'], count: 170 },
    sky: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        vec3 d = normalize(p);
        float h = d.y;
        vec3 c = mix(${rgb('#4a5a4a')}, ${rgb('#17292a')}, smoothstep(-0.4, 0.15, h));
        c = mix(c, ${rgb('#070d0e')}, smoothstep(0.05, 0.9, h));
        float band = fbm(d * 3.0 + vec3(0.0, uTime * 0.01, 2.0));
        c += ${rgb('#80602c')} * smoothstep(0.45, 0.8, band) * 0.4;
        for (int i = 0; i < 2; i++) {
          vec3 q = d * (22.0 + float(i) * 17.0);
          vec3 f = fract(q) - 0.5;
          float s = hash(floor(q));
          float tw = 0.55 + 0.45 * sin(uTime * (1.0 + s * 3.0) + s * 60.0);
          c += step(0.93, s) * smoothstep(0.2, 0.05, max(abs(f.x), max(abs(f.y), abs(f.z)))) * tw * 0.9;
        }
        return c;
      }`,
    earth: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        // Built from blocks, with a seam of something bright running through it.
        float a = atan(p.x, p.z);
        float COL = 64.0;
        vec2 g = vec2(a / 6.2832 * COL, (${G.toFixed(3)} - p.y) * 13.0);
        g.x = mod(g.x, COL);
        vec2 id = floor(g), f = fract(g);
        float r = hash(vec3(id, 4.0));
        float depth = id.y + step(0.55, hash(vec3(id.x, 1.0, 1.0)));
        vec3 c = mix(${rgb('#4f7050')}, ${rgb('#3c5a42')}, r);
        c = mix(c, mix(${rgb('#6b4630')}, ${rgb('#55361f')}, r), step(1.0, depth));
        c = mix(c, mix(${rgb('#40291c')}, ${rgb('#33211a')}, r), step(3.0, depth));
        c = mix(c, mix(${rgb('#1f1714')}, ${rgb('#161110')}, r), step(5.0, depth));
        vec2 e = min(f, 1.0 - f);
        float bevel = smoothstep(0.0, 0.09, min(e.x, e.y));
        c *= 0.62 + 0.38 * bevel;
        c *= 1.0 + 0.32 * (smoothstep(0.2, 0.0, f.y) - smoothstep(0.8, 1.0, f.y));
        // Ore: four little squares that breathe.
        float ore = step(0.86, hash(vec3(id, 9.0))) * step(2.0, depth);
        vec2 k = abs(abs(f - 0.5) - 0.18);
        float gem = ore * step(max(k.x, k.y), 0.1);
        float pulse = 0.65 + 0.35 * sin(uTime * 1.6 + r * 30.0);
        vec3 glow = mix(${rgb('#8ff5d0')}, ${rgb('#ffb454')}, step(0.6, r));
        c = mix(c, glow * (0.7 + 0.6 * pulse), gem);
        c += glow * ore * 0.12 * pulse;
        float lit = 0.6 + 0.45 * max(dot(n, normalize(vec3(-0.5, 0.6, 0.6))), 0.0);
        return c * lit;
      }`,
    path: [
      new Vector3(0.1, 0.62, 2.1),
      new Vector3(0.12, 0.24, 0.88),
      new Vector3(0.14, 0.02, 0.62),
      new Vector3(0.2, -0.13, 0.49),
    ],
    looks: [
      new Vector3(0, 0, 0),
      new Vector3(0.1, -0.15, 0),
      new Vector3(0.2, -0.2, 0.1),
      new Vector3(0.22, -0.21, 0.08),
    ],
    portal: new Vector3(0.22, -0.21, 0.08),
    portalRadius: 0.055,
  });
  const { orb, u } = m;

  // The room sits corner-on, so both walls face you.
  const house = new Group();
  house.rotation.y = -Math.PI / 4;
  orb.add(house);
  // Where the crystal floats, in the room's own axes: this lands on the portal above.
  const spot: Vec3 = [0.13, 0, 0.2];
  const c = Math.cos(-Math.PI / 4);
  const s = Math.sin(-Math.PI / 4);
  const world = new Vector3(spot[0] * c + spot[2] * s, -0.21, -spot[0] * s + spot[2] * c);
  const shift = world.clone().sub(m.portal);
  for (const list of [m.path.slice(1), m.looks.slice(1), [m.portal]])
    for (const p of list) p.add(new Vector3(shift.x, 0, shift.z));

  const stuff = new Mesh(furnitureShape(), new MeshLambertMaterial({ vertexColors: true }));
  stuff.castShadow = stuff.receiveShadow = true;
  house.add(stuff);

  // Walls only exist from the inside, so the room never blocks its own view.
  const wallMat = new MeshLambertMaterial({
    map: canvasTexture(832, 528, wallpaper),
  });
  const wall = new PlaneGeometry(2 * R, WALL);
  const left = new Mesh(wall, wallMat);
  left.position.set(-R, G + 0.03 + WALL / 2, 0);
  left.rotation.y = Math.PI / 2;
  const rear = new Mesh(wall, wallMat);
  rear.position.set(0, G + 0.03 + WALL / 2, -R);
  left.receiveShadow = rear.receiveShadow = true;
  house.add(left, rear);

  // Window over the desk.
  const frame = new Parts();
  const wz = -0.02;
  const wy = 0.475;
  for (const y of [-0.105, 0.105])
    frame.add(box(0.02, 0.016, 0.33, 0.003), '#e9dcc0', { p: [-R + 0.01, Y(wy + y), wz] });
  for (const z of [-0.158, 0, 0.158])
    frame.add(box(0.02, 0.21, 0.014, 0.003), '#e9dcc0', { p: [-R + 0.01, Y(wy), wz + z] });
  frame.add(box(0.045, 0.012, 0.36, 0.003), '#e9dcc0', { p: [-R + 0.022, Y(wy - 0.115), wz] });
  // Curtains, pleated.
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++)
      frame.add(new CapsuleGeometry(0.011, 0.26, 4, 8), i % 2 ? '#c4452c' : '#a93522', {
        p: [-R + 0.028, Y(wy - 0.005), wz + side * (0.165 + i * 0.013)],
      });
  frame.add(rod(0.005, 0.52, 8), '#ffd9a0', {
    p: [-R + 0.03, Y(wy + 0.142), wz],
    r: [Math.PI / 2, 0, 0],
  });
  const trim = new Mesh(frame.build(), new MeshLambertMaterial({ vertexColors: true }));
  trim.castShadow = true;
  house.add(trim);
  const view = new Mesh(
    new PlaneGeometry(0.31, 0.2),
    new MeshBasicMaterial({ map: canvasTexture(310, 200, nightWindow) }),
  );
  view.position.set(-R + 0.004, Y(wy), wz);
  view.rotation.y = Math.PI / 2;
  house.add(view);

  // Things that give off their own light.
  const lit = new Parts();
  lit.add(
    new CylinderGeometry(0.046, 0.075, 0.09, 28, 1, true),
    (p) => new Color('#ff9a3c').lerp(new Color('#fff0c0'), smoothstep(Y(0.41), Y(0.48), p.y)),
    {
      p: [-0.4, Y(0.455), 0.4],
    },
  );
  lit.add(new CircleGeometry(0.0455, 24), '#fff3cf', {
    p: [-0.4, Y(0.499), 0.4],
    r: [-Math.PI / 2, 0, 0],
  });
  const bulbs = ['#ffb454', '#ffd9a0', '#fff0c8', '#ffe08a'];
  const hang = (t: number, n: number) => 0.6 - 0.045 * Math.sin(((t * n) % 1) * Math.PI);
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    lit.add(new SphereGeometry(0.0085, 10, 8), bulbs[i % 4], {
      p: [-R + 0.02 + t * 0.98, Y(hang(t, 3)), -R + 0.022],
    });
    lit.add(new SphereGeometry(0.0085, 10, 8), bulbs[(i + 1) % 4], {
      p: [-R + 0.022, Y(hang(t, 3)), -R + 0.02 + t * 0.98],
    });
  }
  house.add(new Mesh(lit.build(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })));
  const picture = canvasTexture(40, 30, screen);
  picture.magFilter = 1003;
  const tv = new Mesh(
    new PlaneGeometry(0.155, 0.115, 8, 8),
    new MeshBasicMaterial({ map: picture }),
  );
  const tp = tv.geometry.getAttribute('position');
  for (let i = 0; i < tp.count; i++) tp.setZ(i, 0.008 - (tp.getX(i) ** 2 + tp.getY(i) ** 2) * 0.9);
  tv.position.set(-0.375 + 0.0525, Y(0.337), -0.04);
  tv.rotation.y = Math.PI / 2;
  house.add(tv);

  const glow = (color: string, power: number, size: number, p: Vec3) => {
    const g = new Mesh(new PlaneGeometry(1, 1), glowMaterial(color, power));
    g.position.set(...p);
    g.scale.setScalar(size);
    g.renderOrder = 4;
    house.add(g);
    return g;
  };
  glow('#ff9a3c', 0.5, 0.5, [-0.4, Y(0.45), 0.4]);
  glow('#5fc8e8', 0.22, 0.42, [-0.29, Y(0.337), -0.04]);

  // The save crystal.
  const gem = new Group();
  gem.position.set(spot[0], Y(0.18), spot[2]);
  const crystalMat = new ShaderMaterial({
    uniforms: u as unknown as Record<string, { value: unknown }>,
    vertexShader: /* glsl */ `
      varying vec3 vP, vV;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz; vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vV;
      uniform float uTime, uHaze;
      uniform vec3 uHazeColor;
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        vec3 v = normalize(vV);
        float f = 1.0 - abs(dot(n, v));
        vec3 r = reflect(-v, n);
        vec3 c = mix(${rgb('#2fbf94')}, ${rgb('#d4fff0')}, 0.5 + 0.5 * r.y);
        c = mix(c, ${rgb('#f5d08a')}, smoothstep(0.1, 0.9, r.x) * 0.55);
        c += ${rgb('#ffffff')} * (pow(max(r.y * 0.7 + r.z * 0.6, 0.0), 9.0) + f * f * 0.5);
        c *= 1.05 + 0.15 * sin(uTime * 2.0);
        gl_FragColor = vec4(mix(c, uHazeColor, uHaze), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const crystal = new Mesh(new OctahedronGeometry(0.052, 0), crystalMat);
  crystal.scale.set(1, 1.7, 1);
  gem.add(crystal);
  const chips = Array.from({ length: 4 }, () => {
    const k = new Mesh(new OctahedronGeometry(0.0105, 0), crystalMat);
    k.scale.y = 1.6;
    gem.add(k);
    return k;
  });
  house.add(gem);
  const aura = glow('#5fe0b4', 0.55, 0.55, [spot[0], Y(0.18), spot[2]]);
  const rings = [0.075, 0.115, 0.16].map((q, i) => {
    const ring = new Mesh(
      new RingGeometry(q, q + 0.006, 64),
      new MeshBasicMaterial({
        color: '#a8ffe0',
        transparent: true,
        opacity: 0.8 - i * 0.2,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(spot[0], Y(0.013 + i * 0.001), spot[2]);
    house.add(ring);
    return ring;
  });

  // Motes drift upwards here; nothing is in a hurry.
  const N = 130;
  const r = rng(31);
  const motes = new InstancedBufferGeometry();
  const quad = new BoxGeometry(1, 1, 1);
  motes.index = quad.index;
  motes.setAttribute('position', quad.getAttribute('position'));
  motes.setAttribute(
    'seed',
    new InstancedBufferAttribute(
      new Float32Array(N * 4).map(() => r()),
      4,
    ),
  );
  motes.instanceCount = N;
  const drift = { value: 0 };
  const dust = new Mesh(
    motes,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...u, uDrift: drift },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float uDrift, uTime;
        varying float vA, vS;
        void main() {
          float near = step(0.6, seed.w);
          float k = fract(seed.z + uDrift * (0.03 + 0.05 * seed.w));
          float a = seed.x * 6.2832 + uDrift * 0.15;
          float r = mix(0.2 + 0.68 * sqrt(seed.y), 0.13 * seed.y + 0.02, near);
          float y = mix(${G.toFixed(2)} + 0.05, 0.62, k);
          vec3 p = vec3(cos(a) * r, y, sin(a) * r);
          if (near > 0.5) { p.y = mix(${G.toFixed(2)} + 0.05, -0.02, k); p.xz += vec2(${(spot[0] * c + spot[2] * s).toFixed(4)}, ${(-spot[0] * s + spot[2] * c).toFixed(4)}); }
          p *= min(1.0, 0.95 / length(p));
          vS = seed.y;
          vA = sin(k * 3.1416) * (0.6 + 0.4 * sin(uTime * 2.0 + seed.x * 40.0));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + position * (0.0045 + 0.005 * seed.w), 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA, vS;
        uniform float uHaze;
        void main() {
          gl_FragColor = vec4(mix(${rgb('#b8ffe4')}, ${rgb('#ffd08a')}, step(0.55, vS)), vA * (1.0 - uHaze));
          #include <colorspace_fragment>
        }`,
    }),
  );
  dust.frustumCulled = false;
  dust.renderOrder = 6;
  orb.add(dust);

  const ground = new Mesh(
    new CircleGeometry(Math.sqrt(INNER * INNER - G * G), 80),
    new MeshLambertMaterial({ color: '#2c3a30' }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = G;
  ground.receiveShadow = true;
  orb.add(ground);
  // A few blocks and pixel tufts round the outside of the house.
  const yard = new Parts();
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const d = 0.72 + r() * 0.14;
    const k =
      Math.max(Math.abs(Math.cos(a + Math.PI / 4)), Math.abs(Math.sin(a + Math.PI / 4))) * d;
    if (k < R + 0.045) continue;
    const size = 0.012 + r() * 0.016;
    yard.add(
      new BoxGeometry(size, size * (1 + r() * 1.6), size),
      ['#4f8a72', '#6aa886', '#3d6e64'][i % 3],
      {
        p: [Math.cos(a) * d, G + size * 0.6, Math.sin(a) * d],
      },
    );
  }
  const tufts = new Mesh(yard.build(), stuff.material);
  tufts.castShadow = true;
  orb.add(tufts);

  const lamp = new SpotLight('#ffc27a', 5.5, 3, 1.05, 0.7, 1.2);
  lamp.position.set(-0.36, Y(0.9), 0.5);
  lamp.target.position.set(0.05, G, -0.08);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.2;
  lamp.shadow.camera.far = 2.5;
  lamp.shadow.bias = -0.001;
  lamp.shadow.normalBias = 0.006;
  lamp.shadow.radius = 5;
  const warm = new PointLight('#ff9a4a', 0.55, 1.1, 1.6);
  warm.position.set(-0.36, Y(0.42), 0.36);
  const cool = new PointLight('#6ff0c0', 0.4, 0.8, 1.5);
  cool.position.copy(gem.position);
  const tube = new PointLight('#7fd8f0', 0.16, 0.6, 1.5);
  tube.position.set(-0.22, Y(0.33), -0.04);
  house.add(lamp, lamp.target, warm, cool, tube);
  const moon = new DirectionalLight('#9fc4c8', 0.75);
  moon.position.set(0.6, 1, 0.9);
  orb.add(moon, moon.target);
  m.shadow = lamp;

  let stir = 0;
  let turn = 0;
  m.update = (time, dt, spin) => {
    stir += (clamp(Math.abs(spin) * 0.16) - stir) * Math.min(1, dt * 1.4);
    u.uStir.value = stir;
    drift.value += dt * (1 + stir * 9);
    turn += dt * (0.7 + stir * 6);
    gem.position.y = Y(0.185 + Math.sin(time * 1.4) * 0.012 + stir * 0.05);
    aura.position.y = gem.position.y;
    crystal.rotation.y = turn;
    chips.forEach((k, i) => {
      const a = turn * 1.6 + (i / 4) * Math.PI * 2;
      const d = 0.088 + stir * 0.05;
      k.position.set(Math.cos(a) * d, Math.sin(a * 2 + time) * 0.02, Math.sin(a) * d);
      k.rotation.y = a * 2;
    });
    const beat = 0.5 + 0.5 * Math.sin(time * 1.4);
    aura.scale.setScalar(0.5 + beat * 0.08 + stir * 0.2);
    cool.intensity = 0.36 + beat * 0.12 + stir * 0.5;
    rings.forEach((k, i) => {
      const w = (time * 0.35 + i / 3) % 1;
      k.scale.setScalar(0.6 + w * 0.9);
      (k.material as MeshBasicMaterial).opacity = (1 - w) * 0.85;
    });
  };
  return m;
}
