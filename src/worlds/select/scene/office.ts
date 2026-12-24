// The Drawing Office: a planting tower that grows up off its own plan, on a desk of loose sheets.
import {
  BackSide,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Path,
  Plane,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { canvasTexture, clamp, rng, smoothstep } from '../../kit';
import { box, matrix, once, Parts, rod, strut } from './build';
import { INNER, marble, type Marble } from './marble';
import { rgb } from './shaders';

const G = -0.3;
const NAVY = '#16233f';
const COBALT = '#2442c9';
const PAPER = '#f7f9fc';
const TOWER = new Vector3(0.06, G, -0.06);

/** The sheet everything stands on: the tower's plan, drawn where the tower rises. */
function sheet(g: CanvasRenderingContext2D, w: number) {
  const at = (x: number, z: number): [number, number] => [
    (x / (2 * INNER) + 0.5) * w,
    (z / (2 * INNER) + 0.5) * w,
  ];
  const u = w / (2 * INNER);
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, w);
  g.strokeStyle = 'rgba(36,66,201,0.24)';
  for (let i = -20; i <= 20; i++) {
    g.lineWidth = i % 5 ? 1 : 2.4;
    const [p] = at(i * 0.05, 0);
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, w);
    g.moveTo(0, p);
    g.lineTo(w, p);
    g.stroke();
  }
  const [cx, cy] = at(TOWER.x, TOWER.z);
  const ring = (r: number, width: number, dash: number[] = [], colour = NAVY) => {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.beginPath();
    g.arc(cx, cy, r * u, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  };
  const line = (a: [number, number], b: [number, number], width = 2, dash: number[] = []) => {
    g.lineWidth = width * 1.8;
    g.setLineDash(dash);
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
    g.setLineDash([]);
  };
  ring(0.225, 7);
  ring(0.15, 4, [16, 8]);
  ring(0.33, 5, [30, 12, 7, 12], COBALT);
  ring(0.36, 3);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.lineWidth = 2.5;
    g.strokeStyle = NAVY;
    g.beginPath();
    g.arc(cx + Math.cos(a) * 0.15 * u, cy + Math.sin(a) * 0.15 * u, 0.045 * u, 0, 7);
    g.stroke();
  }
  g.strokeStyle = COBALT;
  line([cx - 0.42 * u, cy], [cx + 0.42 * u, cy], 2, [30, 8, 6, 8]);
  line([cx, cy - 0.42 * u], [cx, cy + 0.42 * u], 2, [30, 8, 6, 8]);
  // A dimension across the front, and a side elevation sketched on the left.
  g.strokeStyle = NAVY;
  const y = cy + 0.4 * u;
  line([cx - 0.225 * u, cy + 0.1 * u], [cx - 0.225 * u, y + 12], 1.5);
  line([cx + 0.225 * u, cy + 0.1 * u], [cx + 0.225 * u, y + 12], 1.5);
  line([cx - 0.225 * u, y], [cx + 0.225 * u, y], 2);
  g.fillStyle = NAVY;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + s * 0.225 * u, y);
    g.lineTo(cx + s * 0.19 * u, y - 7);
    g.lineTo(cx + s * 0.19 * u, y + 7);
    g.fill();
  }
  const [ex, ey] = at(-0.62, 0.12);
  g.lineWidth = 3;
  g.strokeRect(ex, ey, 0.22 * u, 0.07 * u);
  g.strokeRect(ex + 0.09 * u, ey - 0.36 * u, 0.04 * u, 0.36 * u);
  for (let i = 0; i < 4; i++) {
    const yy = ey - (0.06 + i * 0.085) * u;
    line([ex + 0.09 * u, yy], [ex + 0.03 * u, yy - 0.035 * u], 3);
    line([ex + 0.13 * u, yy], [ex + 0.19 * u, yy - 0.035 * u], 3);
  }
}

function sheetFace(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = COBALT;
  g.lineWidth = 3;
  g.strokeRect(12, 12, w - 24, h - 24);
  g.strokeStyle = NAVY;
  g.beginPath();
  g.arc(w * 0.42, h * 0.4, w * 0.2, 0, 7);
  g.moveTo(w * 0.15, h * 0.4);
  g.lineTo(w * 0.7, h * 0.4);
  g.moveTo(w * 0.42, h * 0.16);
  g.lineTo(w * 0.42, h * 0.64);
  g.stroke();
  g.strokeRect(w * 0.52, h * 0.78, w * 0.38, h * 0.13);
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(w * 0.12, h * (0.76 + i * 0.045));
    g.lineTo(w * (0.34 + (i % 2) * 0.08), h * (0.76 + i * 0.045));
    g.stroke();
  }
}

/** Same shape, pushed out along its normals and drawn inside out: an ink outline. */
function inked(geometry: BufferGeometry, width: number, planes: Plane[] = []) {
  const m = new ShaderMaterial({
    side: BackSide,
    clipping: planes.length > 0,
    clippingPlanes: planes,
    uniforms: { uInk: { value: new Color(NAVY) }, uWidth: { value: width } },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      uniform float uWidth;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mvPosition.xyz += n * uWidth * clamp(-mvPosition.z * 0.22, 0.12, 1.3);
        #include <clipping_planes_vertex>
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform vec3 uInk;
      void main() {
        #include <clipping_planes_fragment>
        gl_FragColor = vec4(uInk, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(geometry, m);
}

const H = 0.92;
function towerParts() {
  const solid = new Parts();
  const edges = new Parts();
  const both = (g: BufferGeometry, c: string, ...m: Matrix4[]) => {
    solid.add(g, c, ...m);
    edges.add(g, c, ...m);
  };
  const tank = new LatheGeometry(
    [
      [0, 0],
      [0.2, 0],
      [0.222, 0.012],
      [0.225, 0.03],
      [0.225, 0.115],
      [0.215, 0.13],
      [0.17, 0.138],
      [0.165, 0.15],
      [0.06, 0.155],
      [0, 0.155],
    ].map(([x, y]) => new Vector2(x, y)),
    40,
  );
  both(tank, '#ffffff', matrix());
  const post = matrix({ p: [0, 0.15 + (H - 0.15) / 2, 0] });
  solid.add(rod(0.047, H - 0.15, 24), '#eef2f8', post);
  edges.add(rod(0.047, H - 0.15, 8), '#eef2f8', post);
  both(rod(0.062, 0.025, 24, 0.056), COBALT, matrix({ p: [0, H, 0] }));
  solid.add(new SphereGeometry(0.05, 20, 10, 0, 7, 0, 1.57), COBALT, { p: [0, H + 0.01, 0] });
  // Sight glass on the tank, and the pump's pipe.
  both(box(0.05, 0.07, 0.02), COBALT, matrix({ p: [0, 0.07, 0.222] }));
  const pipe = new CatmullRomCurve3([
    new Vector3(0.2, 0.05, 0.1),
    new Vector3(0.27, 0.06, 0.13),
    new Vector3(0.27, 0.18, 0.12),
    new Vector3(0.15, 0.22, 0.05),
    new Vector3(0.04, 0.24, 0.02),
  ]);
  solid.add(new TubeGeometry(pipe, 30, 0.011, 8), NAVY);

  const cup = new CylinderGeometry(0.043, 0.027, 0.1, 18, 1, true);
  // Fewer sides for the drawn version, so it has upright lines as well as rims.
  const cupLines = new CylinderGeometry(0.043, 0.027, 0.1, 9, 1, true);
  const lip = new TorusGeometry(0.043, 0.006, 6, 20);
  const soil = new CircleGeometry(0.04, 16);
  const leaf = new SphereGeometry(1, 10, 6);
  const r = rng(4);
  for (let tier = 0; tier < 5; tier++)
    for (let i = 0; i < 6; i++) {
      const a = ((i + (tier % 2) * 0.5) / 6) * Math.PI * 2;
      const at = new Matrix4()
        .makeRotationY(a)
        .multiply(matrix({ p: [0.083, 0.255 + tier * 0.135, 0], r: [0, 0, -0.72] }));
      const on = (m: Matrix4) => at.clone().multiply(m);
      solid.add(cup, '#ffffff', at);
      edges.add(cupLines, '#ffffff', at);
      solid.add(cup, '#cfd8e6', on(matrix({ s: [0.93, 0.99, 0.93] })));
      solid.add(lip, '#ffffff', on(matrix({ p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0] })));
      solid.add(soil, '#2b3850', on(matrix({ p: [0, 0.042, 0], r: [-Math.PI / 2, 0, 0] })));
      const n = 6;
      for (let k = 0; k < n; k++) {
        const t = (k / n) * Math.PI * 2 + r();
        const tilt = 0.35 + r() * 0.65;
        solid.add(
          leaf,
          r() > 0.5 ? '#3f8f5f' : '#2f7a50',
          on(
            new Matrix4().makeRotationY(t).multiply(
              matrix({
                p: [0.024, 0.075 + r() * 0.014, 0],
                r: [0, 0, -tilt],
                s: [0.0085, 0.034 + r() * 0.012, 0.019],
              }),
            ),
          ),
        );
      }
    }
  return {
    solid: solid.build((p) => 0.72 + 0.28 * smoothstep(0, 0.2, p.y)),
    wire: new LineSegmentsGeometry().fromEdgesGeometry(new EdgesGeometry(edges.build(), 24)),
  };
}

function deskParts() {
  const kit = new Parts();
  // Pencil.
  const pencil = new Matrix4().multiply(matrix({ p: [-0.42, G + 0.026, 0.52], r: [0, 0.5, 0] }));
  const along = (x: number) =>
    pencil.clone().multiply(matrix({ p: [x, 0, 0], r: [0, 0, Math.PI / 2] }));
  kit.add(rod(0.024, 0.46, 6), COBALT, along(0));
  kit.add(rod(0.0245, 0.03, 6), '#dfe6f2', along(-0.245));
  kit.add(rod(0.023, 0.035, 16), '#e08c7a', along(-0.277));
  kit.add(new CylinderGeometry(0.024, 0.008, 0.06, 6), '#e6c8a0', along(0.26));
  kit.add(new CylinderGeometry(0.008, 0.0006, 0.022, 6), NAVY, along(0.301));
  // Compass, standing mid-arc on the dash-dot circle.
  const cx = 0.5;
  const cz = 0.26;
  kit.add(strut([cx, G + 0.42, cz], [cx - 0.11, G + 0.01, cz + 0.02], 0.009, 8), '#8c98ad');
  kit.add(strut([cx, G + 0.42, cz], [cx + 0.11, G + 0.05, cz - 0.02], 0.009, 8), '#8c98ad');
  kit.add(
    strut([cx + 0.1, G + 0.09, cz - 0.018], [cx + 0.122, G + 0.004, cz - 0.022], 0.013, 6),
    COBALT,
  );
  kit.add(rod(0.026, 0.03, 16), '#8c98ad', { p: [cx, G + 0.42, cz], r: [Math.PI / 2, 0, 0] });
  kit.add(rod(0.01, 0.07, 10), NAVY, { p: [cx, G + 0.475, cz] });
  kit.add(strut([cx - 0.06, G + 0.2, cz + 0.01], [cx + 0.06, G + 0.2, cz - 0.01], 0.005, 6), NAVY);
  // Rolled drawings at the back.
  const roll = (x: number, z: number, y: number, a: number, c: string) => {
    kit.add(rod(0.042, 0.62, 20), PAPER, { p: [x, y, z], r: [Math.PI / 2, 0, a] });
    kit.add(rod(0.044, 0.03, 20), c, { p: [x, y, z], r: [Math.PI / 2, 0, a] });
  };
  roll(-0.52, -0.42, G + 0.043, -0.9, COBALT);
  roll(-0.45, -0.5, G + 0.043, -0.9, NAVY);
  roll(-0.49, -0.45, G + 0.115, -0.9, COBALT);
  // Eraser.
  kit.add(box(0.11, 0.045, 0.06, 0.012), '#ffffff', { p: [0.1, G + 0.023, 0.68], r: [0, -0.4, 0] });
  kit.add(box(0.06, 0.047, 0.062, 0.006), COBALT, { p: [0.122, G + 0.024, 0.69], r: [0, -0.4, 0] });
  return kit.build();
}

function setSquare(): BufferGeometry {
  const tri = new Shape([new Vector2(0, 0), new Vector2(0.4, 0), new Vector2(0, 0.52)]);
  tri.holes.push(
    new Path([new Vector2(0.07, 0.07), new Vector2(0.07, 0.31), new Vector2(0.255, 0.07)]),
  );
  return new ExtrudeGeometry(tri, {
    depth: 0.012,
    bevelEnabled: true,
    bevelSize: 0.005,
    bevelThickness: 0.004,
    bevelSegments: 2,
  });
}

/** A sheet of paper with a lazy curl in it. */
function curled(w: number, h: number, bend: number) {
  const g = new PlaneGeometry(w, h, 16, 6);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w;
    const y = p.getY(i) / h;
    p.setZ(i, bend * (x * x * 1.6 + Math.sin(y * 4 + x * 2) * 0.12));
  }
  g.computeVertexNormals();
  return g;
}

const towerShape = () => once('tower', towerParts);
const deskShape = () => once('desk', deskParts);
export const officeShapes = [towerShape, deskShape];

export function office(): Marble {
  const m = marble({
    light: ['#ffffff', '#dfe7f3', '#a9b8d4', '#e6ebf5', '#cfd8e8'],
    ground: G,
    ambient: 0.8,
    glassTint: '#5f78b8',
    glassStrength: 1.25,
    edge: 'paper',
    rush: { shape: 'sheet', colors: ['#fbfcfe', '#3a56d4'], count: 46 },
    sky: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        float h = p.y * 0.5 + 0.5;
        vec3 c = mix(${rgb('#7f95c4')}, ${rgb('#c9d6ec')}, smoothstep(0.3, 0.95, h));
        c = mix(c, ${rgb('#ffffff')}, 0.75 * smoothstep(0.75, 1.0, dot(p, normalize(vec3(-0.5, 0.8, 0.3)))));
        // The air itself is graph paper.
        vec2 g = vec2(atan(p.x, p.z) * 9.549, asin(clamp(p.y / ${INNER}, -1.0, 1.0)) * 9.549);
        vec2 w = fwidth(g) * 1.1;
        vec2 l = smoothstep(w, vec2(0.0), abs(fract(g - 0.5) - 0.5));
        float grid = max(l.x * step(0.5, 1.0 - abs(p.y)), l.y) * step(max(w.x, w.y), 0.5);
        return mix(c, ${rgb('#4c66cf')}, grid * 0.3);
      }`,
    earth: /* glsl */ `
      vec3 paint(vec3 p, vec3 n, vec3 v) {
        float a = atan(p.x, p.z), d = ${G.toFixed(3)} - p.y;
        vec3 c;
        float lit = 0.62 + 0.38 * dot(n, normalize(vec3(-0.5, 0.75, 0.5)));
        if (d < 0.16) {
          // A deep stack of drawings, no two cut quite the same.
          float id = floor(d * 118.0 + noise(vec3(a * 3.0, 1.0, d * 9.0)) * 1.2);
          float r = hash(vec3(id, 2.0, 7.0));
          c = mix(${rgb('#f4f7fb')}, ${rgb('#8b9bbd')}, r * r * 0.9);
          c = mix(c, ${rgb(COBALT)}, step(0.9, r) * 0.85);
          c = mix(c, ${rgb(NAVY)}, step(0.965, r) * 0.7);
        } else {
          // The drawing board: pale ash, end grain and all.
          float plank = floor(a * 3.2), run = a * 1.4 + plank * 3.7;
          float g = fbm(vec3(run, d * 7.0, plank));
          float rings = abs(fract((d * 3.4 + g * 0.9 + run * 0.12) * 7.0) - 0.5) * 2.0;
          c = mix(${rgb('#4d5d85')}, ${rgb('#8697bb')}, 0.25 + 0.6 * smoothstep(0.05, 0.9, rings));
          c *= 0.9 + 0.16 * noise(vec3(a * 90.0, d * 260.0, 1.0));
          c *= 1.0 - 0.45 * smoothstep(0.03, 0.0, abs(fract(a * 3.2) - 0.5) * 2.0 - 0.97 + 0.0);
          c = mix(c, ${rgb('#33425f')}, smoothstep(0.012, 0.0, abs(d - 0.165)));
          c *= 1.0 - 0.35 * smoothstep(0.2, 0.7, d);
        }
        return c * lit * 1.1;
      }`,
    path: [
      new Vector3(-0.35, 0.55, 2.1),
      new Vector3(-0.52, 0.28, 0.86),
      new Vector3(-0.42, 0.06, 0.28),
      new Vector3(-0.2, 0.08, -0.06),
    ],
    looks: [
      new Vector3(0, 0, 0),
      new Vector3(0.05, 0.05, -0.1),
      new Vector3(-0.02, 0.1, -0.4),
      new Vector3(-0.12, 0.12, -0.72),
    ],
    portal: new Vector3(-0.12, 0.12, -0.72),
    portalRadius: 0.1,
  });

  const { orb } = m;
  const ground = new Mesh(
    new CircleGeometry(Math.sqrt(INNER * INNER - G * G), 96),
    new MeshLambertMaterial({
      map: canvasTexture(1536, 1536, (g, w) => sheet(g, w)),
    }),
  );
  // Circle UVs run to the disc's own edge; the drawing is laid out against the full marble.
  const uv = ground.geometry.getAttribute('uv');
  const pos = ground.geometry.getAttribute('position');
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, pos.getX(i) / (2 * INNER) + 0.5, pos.getY(i) / (2 * INNER) + 0.5);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = G;
  ground.receiveShadow = true;
  orb.add(ground);

  const matte = new MeshLambertMaterial({ vertexColors: true });
  const desk = new Mesh(deskShape(), matte);
  desk.castShadow = desk.receiveShadow = true;
  orb.add(desk, inked(desk.geometry, 0.0042));

  const square = new Mesh(
    setSquare(),
    new MeshLambertMaterial({
      color: COBALT,
      transparent: true,
      opacity: 0.42,
      side: DoubleSide,
    }),
  );
  square.rotation.set(-Math.PI / 2, 0, -0.35);
  square.position.set(0.24, G + 0.008, 0.6);
  square.castShadow = true;
  orb.add(square);

  // The tower: real below the build line, a drawing above it.
  const below = new Plane();
  const above = new Plane();
  const tower = new Group();
  tower.position.copy(TOWER);
  const { solid, wire } = towerShape();
  const real = new Mesh(
    solid,
    new MeshLambertMaterial({
      vertexColors: true,
      side: DoubleSide,
      clippingPlanes: [below],
      clipShadows: true,
    }),
  );
  real.castShadow = real.receiveShadow = true;
  const drawn = new LineSegments2(
    wire,
    new LineMaterial({
      color: COBALT,
      linewidth: 1.25,
      transparent: true,
      opacity: 0.85,
      clippingPlanes: [above],
    }),
  );
  const band = new Mesh(
    new TorusGeometry(1, 0.012, 6, 72),
    new MeshBasicMaterial({ color: '#3d5cf0' }),
  );
  band.rotation.x = Math.PI / 2;
  const veil = new Mesh(
    new CircleGeometry(1, 48),
    new MeshBasicMaterial({
      color: '#5c78ff',
      transparent: true,
      opacity: 0.16,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  veil.rotation.x = -Math.PI / 2;
  tower.add(real, inked(solid, 0.0036, [below]), drawn, band, veil);
  orb.add(tower);

  // Upright sheet at the back: the way through to the page.
  const paper = new MeshLambertMaterial({
    map: canvasTexture(512, 384, sheetFace),
    side: DoubleSide,
  });
  const door = new Mesh(curled(0.52, 0.4, 0.05), paper);
  // The circle on the sheet is off its centre, and the circle is the way through.
  door.position.copy(m.portal).add(new Vector3(0.042, -0.04, 0));
  door.rotation.set(-0.06, 0.12, 0.03);
  door.castShadow = true;
  orb.add(door);

  // Loose sheets with nothing much holding them down.
  const COUNT = 13;
  const loose = new InstancedMesh(curled(0.15, 0.2, 0.05), paper, COUNT);
  loose.castShadow = true;
  loose.frustumCulled = false;
  const r = rng(21);
  const fly = Array.from({ length: COUNT }, (_, i) => ({
    a: (i / COUNT) * Math.PI * 2 + r() * 0.4,
    d: 0.5 + r() * 0.24,
    y: 0.06 + r() * 0.5,
    s: 0.05 + r() * 0.07,
    t: r() * 6,
  }));
  orb.add(loose);

  const sun = new DirectionalLight('#fff8ee', 2.15);
  sun.position.set(-1.3, 2.1, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 5 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.008;
  sun.shadow.radius = 5;
  const bounce = new DirectionalLight('#c9d6ff', 0.4);
  bounce.position.set(1.4, 0.5, 0.6);
  // The same set of lights as the coast and the stadium, so all three share their shaders.
  orb.add(sun, sun.target, bounce, bounce.target, new HemisphereLight('#ffffff', '#ffffff', 0.15));
  m.shadow = sun;

  const up = new Vector3();
  const at = new Vector3();
  const M = new Matrix4();
  let stir = 0;
  let turn = 0;
  m.update = (time, dt, spin) => {
    stir += (clamp(Math.abs(spin) * 0.16) - stir) * Math.min(1, dt * 2.2);
    turn += dt * (0.1 + stir * 1.6);
    // Up in a rush, a pause to admire it, then gently rubbed out again.
    const c = (time / 11 + 0.34) % 1;
    const y = c < 0.72 ? smoothstep(-0.12, 0.5, c) : 1 - smoothstep(0.86, 1, c) * 0.88;
    const top = 0.02 + y * (H + 0.06);
    const w = top < 0.14 ? 0.24 : 0.17 - 0.09 * smoothstep(H - 0.12, H + 0.04, top);
    band.position.y = veil.position.y = top;
    band.scale.set(w, w, 1);
    veil.scale.setScalar(w);
    band.visible = veil.visible = y < 0.985;
    orb.updateMatrixWorld();
    up.setFromMatrixColumn(orb.matrixWorld, 1).normalize();
    at.set(0, top, 0).applyMatrix4(tower.matrixWorld);
    above.setFromNormalAndCoplanarPoint(up, at);
    below.copy(above).negate();
    fly.forEach((f, i) => {
      const a = f.a + turn;
      const d = f.d + stir * 0.06;
      M.copy(
        matrix({
          p: [
            Math.cos(a) * d,
            G + f.y + stir * 0.25 + Math.sin(time * 0.7 + f.t) * 0.03,
            Math.sin(a) * d,
          ],
          r: [
            -1.1 + Math.sin(time * 0.5 + f.t) * 0.5 + stir * 2 * Math.sin(turn * 3 + f.t),
            -a + turn * f.s * 9,
            Math.cos(time * 0.43 + f.t) * 0.5,
          ],
        }),
      );
      // Out of the way of anyone flying past.
      at.setFromMatrixPosition(M);
      M.scale(up.setScalar(Math.max(0.001, smoothstep(0.14, 0.34, at.distanceTo(m.eye)))));
      loose.setMatrixAt(i, M);
    });
    loose.instanceMatrix.needsUpdate = true;
  };
  return m;
}
