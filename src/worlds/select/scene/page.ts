// Simple: one printed page, standing in an empty white marble. Nothing moves, on purpose.
import {
  CircleGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import { canvasTexture } from '../../kit';
import { box } from './build';
import { INNER, marble, type Marble } from './marble';
import { rgb } from './shaders';

const G = -0.42;
const INK = '#141c2b';

/** The home page in miniature: a name, a few words, five projects. */
function print(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  const bar = (x: number, y: number, wide: number, high: number, colour: string) => {
    g.fillStyle = colour;
    g.fillRect(x, y, wide, high);
  };
  g.fillStyle = INK;
  g.font = `800 ${w * 0.115}px "Archivo Expanded", "Arial Black", sans-serif`;
  g.fillText('Max', w * 0.1, h * 0.155);
  g.fillText('Daniels', w * 0.1, h * 0.245);
  for (const [i, wide] of [0.76, 0.7, 0.44].entries())
    bar(w * 0.1, h * (0.305 + i * 0.036), w * wide, h * 0.013, '#7a8496');
  bar(w * 0.1, h * 0.43, w * 0.26, h * 0.048, '#2442c9');
  for (let i = 0; i < 5; i++) {
    const y = h * (0.545 + i * 0.082);
    bar(w * 0.1, y - h * 0.016, w * 0.8, h * 0.0025, '#c3cad5');
    bar(w * 0.1, y, w * 0.15, h * 0.05, ['#cfd8ee', '#f3d9c6', '#e9d3dc', '#d3e4d6', '#d5dae2'][i]);
    bar(w * 0.3, y + h * 0.006, w * [0.34, 0.24, 0.38, 0.3, 0.2][i], h * 0.016, INK);
    bar(w * 0.3, y + h * 0.032, w * 0.52, h * 0.01, '#9aa3b2');
  }
}

export function page(): Marble {
  const m = marble({
    light: ['#ffffff', '#ffffff', '#e9ecf1', '#dfe3ea', '#cdd3dd'],
    ground: G,
    ambient: 0.85,
    glassTint: '#8d97a8',
    glassStrength: 1.1,
    edge: 'paper',
    rush: { shape: 'sheet', colors: ['#ffffff', '#d5dae2'], count: 14 },
    sky: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        return mix(${rgb('#aeb8c8')}, ${rgb('#e3e7ee')}, smoothstep(-0.5, 0.75, p.y));
      }`,
    earth: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        float lit = 0.66 + 0.34 * dot(n, normalize(vec3(-0.5, 0.75, 0.5)));
        return mix(${rgb('#c3cad5')}, ${rgb('#f7f8fa')}, smoothstep(-0.95, ${G.toFixed(2)}, p.y)) * lit;
      }`,
    path: [
      new Vector3(-0.3, 0.4, 2.1),
      new Vector3(-0.16, 0.2, 0.95),
      new Vector3(-0.04, 0.12, 0.5),
      new Vector3(0, 0.08, 0.36),
    ],
    looks: [
      new Vector3(0, 0, 0),
      new Vector3(0, 0.02, -0.1),
      new Vector3(0, 0.03, -0.2),
      new Vector3(0, 0.03, -0.2),
    ],
    portal: new Vector3(0, 0.03, -0.12),
    portalRadius: 0.1,
  });
  const { orb } = m;

  const ground = new Mesh(
    new CircleGeometry(Math.sqrt(INNER * INNER - G * G), 96),
    new MeshLambertMaterial({ color: '#f1f3f6' }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = G;
  ground.receiveShadow = true;

  const wide = 0.68;
  const high = 0.92;
  const card = new Mesh(box(wide, high, 0.022), new MeshLambertMaterial({ color: '#ffffff' }));
  card.position.set(0, G + high / 2, -0.12);
  card.rotation.set(-0.05, 0.16, 0);
  card.castShadow = card.receiveShadow = true;
  const face = new Mesh(
    new PlaneGeometry(wide - 0.02, high - 0.02),
    new MeshLambertMaterial({ map: canvasTexture(768, 1045, print) }),
  );
  (face.material.map as { anisotropy: number }).anisotropy = 8;
  face.position.z = 0.0116;
  face.receiveShadow = true;
  card.add(face);
  orb.add(ground, card);

  const sun = new DirectionalLight('#ffffff', 1.9);
  sun.position.set(-1.3, 2.1, 1.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 5 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.008;
  sun.shadow.radius = 6;
  const bounce = new DirectionalLight('#dfe5f2', 0.3);
  bounce.position.set(1.4, 0.5, 0.6);
  // The same set of lights as the office, the coast and the stadium, so they share their shaders.
  orb.add(sun, sun.target, bounce, bounce.target, new HemisphereLight('#ffffff', '#ffffff', 0.1));
  m.shadow = sun;
  return m;
}
