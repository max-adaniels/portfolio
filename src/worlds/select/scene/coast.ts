// First Light: a point of land with a lighthouse, and someone already out running round it.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { clamp, lerp, rng, smoothstep } from '../../kit';
import { box, once, Parts, rod, strut } from './build';
import { INNER, marble, type Marble } from './marble';
import { glowMaterial, NOISE, rgb } from './shaders';

const SEA = -0.32;
/** Where the sun sits on the horizon. */
const SUN = new Vector3(-0.42, -0.06, -0.86).setLength(INNER);

/** Distance from the middle to the water's edge at angle `a`; the sea shader has the same sum. */
const shore = (a: number) =>
  0.56 +
  0.055 * Math.sin(2 * a + 0.6) +
  0.03 * Math.sin(5 * a + 1.3) +
  0.014 * Math.sin(11 * a + 4);
const SHORE_GLSL = /* glsl */ `
  float shore(float a) {
    return 0.56 + 0.055 * sin(2.0 * a + 0.6) + 0.03 * sin(5.0 * a + 1.3) + 0.014 * sin(11.0 * a + 4.0);
  }`;

const wobble = (x: number, z: number) =>
  Math.sin(x * 23 + Math.sin(z * 17) * 1.4) * Math.cos(z * 19 + x * 7) * 0.6 +
  Math.sin(x * 51 + z * 37) * 0.25;

/** t runs from 0 at the water's edge to 1 in the middle. */
function height(t: number, x: number, z: number): number {
  let h = SEA - 0.035 + 0.05 * smoothstep(-0.12, 0.14, t);
  const cliff = 0.135 + 0.03 * wobble(x * 0.6, z * 0.6);
  h += 0.055 * smoothstep(cliff, cliff + 0.055, t);
  h += 0.12 * smoothstep(0.44, 0.8, t);
  const path = Math.exp(-Math.pow((t - 0.33) / 0.06, 2));
  h +=
    wobble(x, z) * 0.009 * smoothstep(0.1, 0.25, t) * (1 - path) * (1 - smoothstep(0.75, 0.9, t));
  return h;
}

function land(): BufferGeometry {
  const RINGS = 64;
  const SEGS = 200;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const sand = new Color('#f3cfa0');
  const wet = new Color('#a9765f');
  const rock = new Color('#8f5a55');
  const rockLit = new Color('#c98a6b');
  const grass = new Color('#6d7a4e');
  const grassLit = new Color('#a3a05c');
  const track = new Color('#f6d9b4');
  const c = new Color();
  for (let i = 0; i <= RINGS; i++)
    for (let j = 0; j <= SEGS; j++) {
      const a = (j / SEGS) * Math.PI * 2;
      const k = Math.pow(i / RINGS, 0.85) * 1.14;
      const d = k * shore(a);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const t = 1 - k;
      const h = height(t, x, z);
      pos.push(x, h, z);
      const n = wobble(x * 1.7, z * 1.7) * 0.5 + 0.5;
      c.copy(wet).lerp(sand, smoothstep(0.0, 0.07, t));
      const slope = Math.abs(height(t + 0.012, x, z) - height(t - 0.012, x, z)) / 0.024;
      if (t > 0.1)
        c.lerp(rock.clone().lerp(rockLit, n), smoothstep(0.18, 0.5, slope) * (t < 0.42 ? 1 : 0.55));
      if (t > 0.17)
        c.lerp(
          grass.clone().lerp(grassLit, n),
          smoothstep(0.17, 0.22, t) * (1 - smoothstep(0.2, 0.6, slope) * 0.8),
        );
      c.lerp(track, Math.exp(-Math.pow((t - 0.33) / 0.034, 4)));
      col.push(c.r, c.g, c.b);
      if (i < RINGS && j < SEGS) {
        const q = i * (SEGS + 1) + j;
        idx.push(q, q + SEGS + 1, q + 1, q + 1, q + SEGS + 1, q + SEGS + 2);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  // Wound so the top faces up.
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const spot = (a: number, t: number): [number, number, number] => {
  const d = (1 - t) * shore(a);
  const x = Math.cos(a) * d;
  const z = Math.sin(a) * d;
  return [x, height(t, x, z), z];
};

function scenery() {
  const kit = new Parts();
  const r = rng(8);
  const top = height(1, 0, 0);

  // Lighthouse.
  const tower = new LatheGeometry(
    [
      [0.074, 0],
      [0.07, 0.02],
      [0.058, 0.03],
      ...[0.105, 0.1051, 0.165, 0.1651, 0.228, 0.2281, 0.288, 0.2881, 0.34].map((y) => [
        0.058 - (y - 0.03) * 0.055,
        y,
      ]),
      [0.062, 0.352],
      [0.062, 0.364],
      [0, 0.364],
    ].map(([x, y]) => new Vector2(x, y)),
    32,
  );
  kit.add(
    tower,
    (p) => {
      const y = p.y - top;
      const dark = (y > 0.099 && y < 0.159) || (y > 0.222 && y < 0.282) || y > 0.337;
      return new Color(dark ? '#b0304a' : '#fff6ea');
    },
    { p: [0, top - 0.006, 0] },
  );
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    kit.add(rod(0.0016, 0.032, 5), '#4a2b3c', {
      p: [Math.cos(a) * 0.058, top + 0.374, Math.sin(a) * 0.058],
    });
  }
  kit.add(new CylinderGeometry(0.06, 0.06, 0.003, 28, 1, true), '#4a2b3c', {
    p: [0, top + 0.391, 0],
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.add(rod(0.002, 0.062, 5), '#4a2b3c', {
      p: [Math.cos(a) * 0.032, top + 0.388, Math.sin(a) * 0.032],
    });
  }
  kit.add(
    new LatheGeometry(
      [
        [0.041, 0],
        [0.04, 0.006],
        [0.03, 0.026],
        [0.01, 0.042],
        [0.004, 0.05],
        [0.003, 0.075],
        [0, 0.076],
      ].map(([x, y]) => new Vector2(x, y)),
      24,
    ),
    '#8e2440',
    { p: [0, top + 0.418, 0] },
  );
  kit.add(box(0.022, 0.044, 0.02, 0.004), '#5a2338', { p: [0, top + 0.03, 0.06] });
  for (const y of [0.195, 0.31])
    kit.add(box(0.012, 0.02, 0.01, 0.002), '#5a2338', { p: [0, top + y, 0.045] });

  // Keeper's cottage with a tin roof.
  const cx = 0.105;
  const cz = 0.07;
  const cy = height(0.76, cx, cz) + 0.004;
  kit.add(box(0.1, 0.05, 0.062, 0.003), '#fff1df', { p: [cx, cy + 0.02, cz], r: [0, -0.5, 0] });
  kit.add(new CylinderGeometry(0.043, 0.043, 0.112, 3), '#b0304a', {
    p: [cx, cy + 0.063, cz],
    r: [Math.PI / 2, 0, Math.PI / 2 - 0.5 + Math.PI / 2],
    s: [1, 1, 0.62],
  });
  kit.add(box(0.014, 0.034, 0.014, 0.002), '#d9b8a0', { p: [cx - 0.02, cy + 0.085, cz - 0.01] });

  // Rocks: a skirt of them at the waterline, a few strays above.
  const stone = new DodecahedronGeometry(1, 0);
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2;
    const t = i < 66 ? -0.06 + r() * 0.12 : 0.1 + r() * 0.07;
    const [x, y, z] = spot(a, t);
    const s = 0.01 + r() * r() * 0.032;
    kit.add(stone, ['#7d4d52', '#9a6258', '#5f3d4c', '#b57c66'][i % 4], {
      p: [x, y + s * 0.25, z],
      r: [r() * 6, r() * 6, r() * 6],
      s: [s * 1.3, s * 0.8, s],
    });
  }
  // Fynbos scrub.
  const bush = new IcosahedronGeometry(1, 1);
  for (let i = 0; i < 110; i++) {
    const a = r() * Math.PI * 2;
    const t = r() > 0.5 ? 0.19 + r() * 0.06 : 0.43 + r() * 0.3;
    const [x, y, z] = spot(a, t);
    const s = 0.008 + r() * 0.015;
    kit.add(bush, ['#5c6b47', '#7c8551', '#49583f', '#93905a'][i % 4], {
      p: [x, y + s * 0.35, z],
      r: [0, r() * 6, 0],
      s: [s * 1.25, s * 0.85, s * 1.1],
    });
  }
  // Aloes in flower.
  const leaf = new ConeGeometry(0.0055, 0.05, 4);
  leaf.translate(0, 0.025, 0);
  for (const [a, t, s] of [
    [1.25, 0.22, 1.25],
    [2.05, 0.2, 1],
    [0.45, 0.21, 1.1],
    [1.75, 0.47, 1],
    [3.6, 0.22, 1.2],
    [5.1, 0.21, 1.1],
    [2.7, 0.48, 0.9],
  ]) {
    const [x, y, z] = spot(a, t);
    for (let i = 0; i < 13; i++) {
      const g = leaf.clone();
      g.rotateZ(-0.5 - (i % 3) * 0.3);
      g.rotateY((i / 13) * Math.PI * 4.1);
      kit.add(g, i % 2 ? '#6f8f77' : '#54775f', { p: [x, y, z], s });
    }
    for (const [dx, h] of [
      [0, 0.085],
      [0.012, 0.066],
    ]) {
      kit.add(strut([x, y, z], [x + dx * s, y + h * s, z], 0.0016, 5), '#7a5a4a');
      kit.add(new ConeGeometry(0.0065 * s, 0.04 * s, 7), '#ff5a36', {
        p: [x + dx * s, y + (h + 0.012) * s, z],
      });
    }
  }
  return kit.build((p) => 0.82 + 0.18 * smoothstep(SEA, SEA + 0.12, p.y));
}

/** Small enough to be charming, big enough to see the stride. */
function makeRunner(skin: string, vest: string, shorts: string) {
  const mat = new MeshLambertMaterial({ vertexColors: true });
  const root = new Group();
  const hips = new Group();
  root.add(hips);
  const add = (parent: Object3D, kit: Parts, at: [number, number, number]) => {
    const m = new Mesh(kit.build(), mat);
    m.castShadow = true;
    const j = new Group();
    j.position.set(...at);
    j.add(m);
    parent.add(j);
    return j;
  };
  add(
    hips,
    new Parts()
      .add(new CapsuleGeometry(0.0105, 0.02, 4, 10), vest, { p: [0, 0.024, 0], s: [1, 1, 1.15] })
      .add(new CapsuleGeometry(0.0102, 0.006, 4, 10), shorts, { p: [0, 0.002, 0], s: [1, 1, 1.15] })
      .add(new SphereGeometry(0.0102, 14, 10), skin, { p: [0.004, 0.056, 0] })
      .add(new SphereGeometry(0.0106, 12, 8, 0, 7, 0, 1.75), '#2a1a2e', {
        p: [0.002, 0.0575, 0],
        r: [0, 0, 0.4],
      }),
    [0, 0, 0],
  );
  const limb = (
    side: number,
    at: number,
    upper: string,
    lower: string,
    len: number,
    r: number,
    foot = false,
  ) => {
    const a = add(
      hips,
      new Parts().add(new CapsuleGeometry(r, len, 3, 8), upper, { p: [0, -len / 2, 0] }),
      [0, at, side],
    );
    const low = new Parts().add(new CapsuleGeometry(r * 0.8, len, 3, 8), lower, {
      p: [0, -len / 2, 0],
    });
    if (foot)
      low.add(new CapsuleGeometry(0.0036, 0.008, 3, 6), '#ffffff', {
        p: [0.004, -len - 0.003, 0],
        r: [0, 0, 1.57],
      });
    return [a, add(a, low, [0, -len - 0.002, 0])];
  };
  const legs = [0.0055, -0.0055].map((s) => limb(s, -0.002, shorts, skin, 0.024, 0.005, true));
  const arms = [0.0145, -0.0145].map((s) => limb(s, 0.037, skin, skin, 0.015, 0.0033));
  return {
    root,
    stride(phase: number) {
      legs.forEach(([up, low], i) => {
        const p = phase + i * Math.PI;
        up.rotation.z = 0.2 + Math.sin(p) * 0.85;
        low.rotation.z = -0.35 - Math.max(0, Math.cos(p)) * 1.35;
      });
      arms.forEach(([up, low], i) => {
        up.rotation.z = -Math.sin(phase + i * Math.PI) * 0.8;
        low.rotation.z = 1.5;
      });
      hips.position.y = 0.054 + Math.abs(Math.cos(phase)) * 0.008;
      hips.rotation.z = -0.16;
    },
  };
}

function gull(): BufferGeometry {
  // x is along the wing: the shader bends it.
  const g = new PlaneGeometry(0.085, 0.017, 8, 1);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)) / 0.0425;
    p.setY(i, p.getY(i) * (1 - x * 0.85) - x * x * 0.012);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}

const landShape = () => once('land', land);
const sceneryShape = () => once('scenery', scenery);
export const coastShapes = [landShape, sceneryShape];

export function coast(): Marble {
  const sunDir = SUN.clone().normalize();
  const dir = `vec3(${sunDir.toArray().map((v) => v.toFixed(4))})`;
  const m = marble({
    light: ['#54417f', '#a2628f', '#ff9a70', '#5a6a96', '#a55c56'],
    ground: SEA,
    ambient: 1.05,
    glassTint: '#ffd3bd',
    glassStrength: 1,
    edge: 'foam',
    rush: { shape: 'spray', colors: ['#fff6e8', '#ffb38a'], count: 150 },
    sky: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        vec3 d = normalize(p);
        float s = max(dot(d, ${dir}), 0.0);
        float h = d.y + 0.33;
        vec3 c = mix(${rgb('#ff9a70')}, ${rgb('#f27a7a')}, smoothstep(0.02, 0.3, h));
        c = mix(c, ${rgb('#a2628f')}, smoothstep(0.25, 0.75, h));
        c = mix(c, ${rgb('#54417f')}, smoothstep(0.65, 1.3, h));
        c = mix(c, ${rgb('#ffd08a')}, pow(s, 5.0) * 0.85);
        c += ${rgb('#ffb060')} * (pow(s, 14.0) * 0.22 + pow(s, 60.0) * 0.55);
        // Long low cloud, lit from underneath.
        vec3 q = vec3(d.x * 2.4, d.y * 11.0, d.z * 2.4) + vec3(uTime * 0.02, 0.0, 0.0);
        float cloud = smoothstep(0.47, 0.72, fbm(q)) * smoothstep(-0.18, 0.05, d.y) * smoothstep(0.85, 0.35, d.y);
        vec3 under = mix(${rgb('#c65b78')}, ${rgb('#ffe2b0')}, smoothstep(0.1, 0.95, s));
        c = mix(c, under, cloud * 0.8);
        float disc = smoothstep(0.9945, 0.9958, s);
        return mix(c, ${rgb('#fffbe6')} * 1.15, disc);
      }`,
    earth: /* glsl */ `
      ${SHORE_GLSL}
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        float a = atan(p.z, p.x), d = ${SEA.toFixed(3)} - p.y;
        float bed = 0.17 + 0.05 * sin(a * 2.0 + 0.6) + 0.035 * sin(a * 5.0 + 1.0) + 0.02 * noise(vec3(a * 9.0, 0.0, 0.0));
        float facing = clamp(dot(n, v), 0.0, 1.0);
        vec3 water = mix(${rgb('#5cc0b4')}, ${rgb('#1c5f7d')}, smoothstep(0.0, 0.1, d));
        water = mix(water, ${rgb('#2c2f5e')}, smoothstep(0.08, 0.24, d));
        // Shafts of light, and the bright skin of the surface.
        float shaft = noise(vec3(a * 16.0 + d * 6.0, uTime * 0.25, 1.0));
        water += ${rgb('#ffb890')} * pow(shaft, 3.0) * 0.55 * smoothstep(0.2, 0.0, d);
        water = mix(water, ${rgb('#ffe9d0')}, smoothstep(0.011, 0.004, d + 0.004 * sin(a * 30.0 + uTime)));
        float bub = step(0.985, hash(floor(vec3(a * 60.0, (d + uTime * 0.012) * 90.0, 1.0))));
        water += bub * 0.25 * smoothstep(0.16, 0.02, d);
        float y = d - bed;
        float layer = fbm(vec3(a * 2.0, y * 20.0, 4.0));
        vec3 rock = mix(${rgb('#e9b183')}, ${rgb('#a55c56')}, smoothstep(0.02, 0.2, y + layer * 0.12));
        rock = mix(rock, ${rgb('#5d3350')}, smoothstep(0.18, 0.42, y + layer * 0.08));
        float line = abs(fract(y * 13.0 + layer * 1.5) - 0.5);
        rock *= 0.82 + 0.18 * smoothstep(0.04, 0.16, line);
        rock *= 0.9 + 0.2 * noise(p * 60.0);
        rock = mix(rock, ${rgb('#ffdcae')}, smoothstep(0.018, 0.0, y) * 0.8);
        vec3 c = mix(water, rock, smoothstep(-0.004, 0.004, y));
        float lit = 0.72 + 0.28 * dot(n, normalize(vec3(-0.8, 0.4, 0.3)));
        return c * lit * (0.75 + 0.35 * facing);
      }`,
    path: [
      new Vector3(-0.3, 0.45, 2.1),
      new Vector3(-0.62, -0.02, 0.82),
      new Vector3(-0.74, -0.2, 0.3),
      new Vector3(-0.66, -0.17, -0.12),
    ],
    looks: [
      new Vector3(0, 0, 0),
      new Vector3(-0.3, -0.1, -0.3),
      new Vector3(-0.42, -0.1, -0.7),
      SUN.clone(),
    ],
    portal: SUN.clone(),
    portalRadius: 0.1,
  });
  const { orb, u } = m;

  const ground = new Mesh(
    landShape(),
    new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  ground.receiveShadow = ground.castShadow = true;
  const things = new Mesh(
    sceneryShape(),
    new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  things.castShadow = things.receiveShadow = true;
  orb.add(ground, things);

  // The sea: a fine disc, tall waves outside, lapping at the shore.
  const water = new BufferGeometry();
  {
    const R = Math.sqrt(INNER * INNER - SEA * SEA);
    const RINGS = 60;
    const SEGS = 160;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= RINGS; i++)
      for (let j = 0; j <= SEGS; j++) {
        const a = (j / SEGS) * Math.PI * 2;
        const d = lerp(0.4, R, i / RINGS);
        pos.push(Math.cos(a) * d, 0, Math.sin(a) * d);
        if (i < RINGS && j < SEGS) {
          const q = i * (SEGS + 1) + j;
          idx.push(q, q + 1, q + SEGS + 1, q + 1, q + SEGS + 2, q + SEGS + 1);
        }
      }
    water.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    water.setIndex(idx);
  }
  const sea = new Mesh(
    water,
    new ShaderMaterial({
      uniforms: { ...u, uSun: { value: sunDir } },
      vertexShader: /* glsl */ `
        uniform float uTime, uStir;
        varying vec3 vP, vV, vS;
        varying mat3 vM;
        uniform vec3 uSun;
        ${SHORE_GLSL}
        float wave(vec2 q) {
          float r = length(q), a = atan(q.y, q.x), k = r - shore(a);
          float open = smoothstep(0.03, 0.2, k) * smoothstep(0.945, 0.86, r);
          float h = sin(dot(q, vec2(9.0, 14.0)) - uTime * 1.5) * 0.45
            + sin(dot(q, vec2(-17.0, 11.0)) - uTime * 1.9) * 0.3
            + sin(dot(q, vec2(25.0, 21.0)) + uTime * 2.6) * 0.16;
          float surf = pow(0.5 + 0.5 * sin(k * 42.0 + uTime * 1.25), 3.0) * smoothstep(0.0, 0.05, k) * smoothstep(0.24, 0.08, k);
          return h * open * (0.011 + 0.022 * uStir) + surf * 0.013;
        }
        void main() {
          vec3 p = position;
          p.y += wave(p.xz);
          vP = p;
          vec4 w = modelMatrix * vec4(p, 1.0);
          vV = cameraPosition - w.xyz;
          vM = mat3(modelMatrix);
          vS = vM * uSun;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uHaze, uStir;
        uniform vec3 uHazeColor;
        varying vec3 vP, vV, vS;
        varying mat3 vM;
        ${NOISE}
        ${SHORE_GLSL}
        void main() {
          vec3 v = normalize(vV);
          vec3 flatN = normalize(cross(dFdx(vP), dFdy(vP)));
          if (flatN.y < 0.0) flatN = -flatN;
          // Small ripples the mesh is too coarse to carry.
          vec3 q = vec3(vP.xz * 26.0, uTime * 0.7);
          float e = 0.12;
          float n0 = noise(q);
          vec3 rip = vec3(noise(q + vec3(e, 0, 0)) - n0, 0.0, noise(q + vec3(0, e, 0)) - n0) / e;
          vec3 n = normalize(vM * normalize(flatN * vec3(1.0, 1.0, 1.0) - rip * 0.085));
          float r = length(vP.xz), a = atan(vP.z, vP.x), k = r - shore(a);
          float f = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
          vec3 deep = mix(${rgb('#4fb8ae')}, ${rgb('#1c6a85')}, smoothstep(0.0, 0.16, k));
          deep = mix(deep, ${rgb('#2b3f74')}, smoothstep(0.14, 0.36, k));
          vec3 R = reflect(-v, n);
          float s = max(dot(R, normalize(vS)), 0.0);
          vec3 sky = mix(${rgb('#ff9a78')}, ${rgb('#8a5a94')}, smoothstep(0.05, 0.8, R.y));
          sky = mix(sky, ${rgb('#ffd79a')}, pow(s, 6.0));
          vec3 c = mix(deep, sky, clamp(f * 1.25 + 0.1, 0.0, 1.0));
          c += ${rgb('#ffdf9c')} * (pow(s, 90.0) * 2.4 + pow(s, 14.0) * 0.3);
          // Foam: one line breathing at the edge, others rolling in behind it.
          float lace = fbm(vec3(vP.xz * 30.0, uTime * 0.25));
          float edge = 0.012 + 0.011 * sin(uTime * 1.25 + 1.2) + lace * 0.022;
          float foam = smoothstep(edge, edge - 0.008, k);
          float roll = pow(0.5 + 0.5 * sin(k * 42.0 + uTime * 1.25), 9.0) * smoothstep(0.22, 0.06, k);
          foam = max(foam, roll * smoothstep(0.38, 0.56, lace));
          c = mix(c, ${rgb('#fff4e6')}, foam * 0.92);
          gl_FragColor = vec4(mix(c, uHazeColor, uHaze), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  sea.position.y = SEA;
  orb.add(sea);

  const runner = makeRunner('#8a5238', '#ff4f5e', '#2a1a2e');
  runner.root.scale.setScalar(1.45);
  orb.add(runner.root);

  // Lamp and its two beams.
  const top = height(1, 0, 0);
  const lamp = new Group();
  lamp.position.set(0, top + 0.388, 0);
  const bulb = new Mesh(
    new SphereGeometry(0.02, 16, 10),
    new MeshBasicMaterial({ color: '#fff3c4' }),
  );
  const halo = new Mesh(new PlaneGeometry(1, 1), glowMaterial('#ffcf8a', 0.75));
  halo.scale.setScalar(0.26);
  const beam = new CylinderGeometry(0.075, 0.012, 0.8, 24, 1, true);
  beam.translate(0, 0.4, 0);
  beam.rotateZ(Math.PI / 2);
  const beamMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `varying float vX; varying vec3 vN, vV;
      void main() { vX = -position.x / 0.8; vec4 w = modelMatrix * vec4(position, 1.0);
        vN = mat3(modelMatrix) * normal; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying float vX; varying vec3 vN, vV;
      void main() { float s = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        gl_FragColor = vec4(${rgb('#ffe2a8')} * s * pow(1.0 - clamp(vX, 0.0, 1.0), 2.4) * 0.36, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const beams = new Group();
  const b1 = new Mesh(beam, beamMat);
  const b2 = new Mesh(beam, beamMat);
  b2.rotation.y = Math.PI;
  beams.add(b1, b2);
  lamp.add(bulb, halo, beams);
  orb.add(lamp);

  const birdMat = new MeshLambertMaterial({ color: '#fff4ea', side: DoubleSide });
  const wings = { value: 0 };
  birdMat.onBeforeCompile = (s) => {
    s.uniforms.uWing = wings;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWing;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float reach = abs(position.x) / 0.0425;
         transformed.y += reach * reach * 0.02 * sin(uWing * 9.0 + modelMatrix[3].x * 20.0) + reach * 0.006;`,
      );
  };
  const birdShape = gull();
  const birds = Array.from({ length: 6 }, (_, i) => {
    const b = new Mesh(birdShape, birdMat);
    b.scale.setScalar(0.75 + (i % 3) * 0.18);
    orb.add(b);
    return b;
  });

  const light = new DirectionalLight('#ffb27a', 4.2);
  light.position.set(-1.7, 0.95, -0.25);
  light.castShadow = true;
  light.shadow.mapSize.set(1536, 1536);
  Object.assign(light.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.8, near: 0.3 });
  light.shadow.camera.far = 4;
  light.shadow.bias = -0.0008;
  light.shadow.normalBias = 0.006;
  light.shadow.radius = 4;
  const fill = new HemisphereLight('#ffc4b8', '#6b4a78', 0.9);
  const rim = new DirectionalLight('#c58ad0', 0.5);
  rim.position.set(1.2, 0.8, 1);
  orb.add(light, light.target, rim, rim.target, fill);
  m.shadow = light;

  let stir = 0;
  let run = 0;
  m.update = (time, dt, spin) => {
    stir += (clamp(Math.abs(spin) * 0.16) - stir) * Math.min(1, dt * 1.8);
    u.uStir.value = stir;
    run += dt * (1 + stir * 0.9);
    const a = 1.95 + run * 0.17;
    const [x, y, z] = spot(a, 0.33);
    runner.root.position.set(x, y, z);
    const [nx, , nz] = spot(a + 0.02, 0.33);
    runner.root.rotation.y = -Math.atan2(nz - z, nx - x);
    runner.stride(run * 9.5);
    beams.rotation.y = -time * 0.55;
    wings.value = time;
    birds.forEach((b, i) => {
      const q = time * (0.24 + i * 0.012) * (1 + stir) + i * 0.32 + (i > 3 ? 2.6 : 0);
      const d = 0.46 + (i % 3) * 0.07;
      b.position.set(
        Math.cos(q) * d,
        0.24 + (i % 4) * 0.055 + Math.sin(q * 2.3) * 0.03,
        Math.sin(q) * d,
      );
      b.rotation.set(0, -q, 0);
      b.rotateZ(0.35);
    });
  };
  return m;
}
