// Company along the way: gulls, dolphins, a raft of penguins, footprints, dropped kit and stones.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { clamp, lerp, rng, smoothstep } from '../kit';
import { Bench, P, along, ball, box, cyl, lathe, loft, matrix, tube, type V3 } from './build';
import { FINISH, LEG, PIN, WALL_START, at, footing, ground, px } from './coast';
import { U, ink } from './ink';
import type { Runner } from './runner';

const tmp = new Object3D();

// ---- Gulls ----
function gull(): BufferGeometry {
  const b = new Bench();
  b.add(
    along(
      loft(
        [
          { y: -0.36, rx: 0.02, rz: 0.012 },
          { y: -0.2, rx: 0.06, rz: 0.045 },
          { y: 0.02, rx: 0.085, rz: 0.078, z: 0.01 },
          { y: 0.2, rx: 0.055, rz: 0.055 },
          { y: 0.3, rx: 0.045, rz: 0.045, z: -0.02 },
          { y: 0.36, rx: 0.02, rz: 0.02, z: -0.015 },
        ],
        10,
      ),
    ),
    '#fff8ec',
  );
  b.add(
    along(
      loft(
        [
          { y: 0.35, rx: 0.014 },
          { y: 0.44, rx: 0.004 },
        ],
        6,
      ),
    ),
    '#ff8a3c',
    { p: [0, 0.012, 0] },
  );
  b.add(box(0.13, 0.01, 0.16, 0.004), '#fff8ec', { p: [0, 0.005, -0.4] });
  // Wings: broad at the shoulder, dark at the tips.
  for (const s of [-1, 1]) {
    const pts: V3[] = [
      [0.05, 0.03, 0.12],
      [0.05, 0.03, -0.1],
      [0.45, 0.04, 0.2],
      [0.45, 0.04, -0.06],
      [0.85, 0.03, 0.08],
      [0.85, 0.03, -0.12],
      [1.12, 0.02, -0.14],
    ];
    const quad = (a: number[], colour: string) => {
      const g = new BufferGeometry();
      g.setAttribute(
        'position',
        new BufferAttribute(
          new Float32Array(a.flatMap((i) => [pts[i][0] * s, pts[i][1], pts[i][2]])),
          3,
        ),
      );
      g.setAttribute(
        'normal',
        new BufferAttribute(new Float32Array(a.flatMap(() => [0, 1, 0])), 3),
      );
      b.add(g, colour);
    };
    quad([0, 2, 1, 1, 2, 3], '#dcd3e2');
    quad([2, 4, 3, 3, 4, 5], '#c3b7d3');
    quad([4, 6, 5], P.plum);
  }
  return b.geometry();
}

export function buildGulls(): { mesh: Mesh; update(time: number, s: number): void } {
  const n = 11;
  const mat = ink({
    side: DoubleSide,
    vertPars: 'attribute float beat;',
    vert: `float wing=max(abs(position.x)-.06,0.);
      float rest=smoothstep(-.3,.5,sin(uTime*.37+beat*3.));
      float fl=sin(uTime*7.5+beat*9.-wing*1.4)*rest;
      transformed.y+=wing*(fl*.55+.12)-wing*wing*(.12+fl*.12);`,
    rim: 0.9,
  });
  const g = gull();
  const beat = new Float32Array(n);
  const r = rng(6);
  const orbit = Array.from({ length: n }, (_, i) => {
    beat[i] = r() * 5;
    return {
      ahead: 6 + r() * 60,
      side: 2 + r() * 34,
      y: 5 + r() * 9,
      R: 5 + r() * 9,
      w: (0.16 + r() * 0.12) * (i % 2 ? 1 : -1),
      a: r() * 6.28,
    };
  });
  const mesh = new InstancedMesh(g, mat, n);
  g.setAttribute('beat', new InstancedBufferAttribute(beat, 1));
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time, s) {
      orbit.forEach((o, i) => {
        // They drift along with you at their own pace rather than being pinned to the camera.
        const home = Math.round((s * 0.94 - o.ahead) / 70) * 70 + o.ahead + (i % 3) * 8;
        const a = o.a + time * o.w;
        tmp.position.set(
          px(home) + o.side + Math.cos(a) * o.R,
          o.y + Math.sin(a * 2.1) * 0.8,
          -home + Math.sin(a) * o.R,
        );
        const dir = Math.sign(o.w);
        tmp.rotation.set(0, Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir), 0.38 * dir, 'YXZ');
        tmp.scale.setScalar(1.15);
        tmp.updateMatrix();
        mesh.setMatrixAt(i, tmp.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- Dolphins ----
function dolphin(): BufferGeometry {
  const b = new Bench();
  const rings = [
    { y: -1.15, rx: 0.03, rz: 0.05 },
    { y: -0.8, rx: 0.08, rz: 0.13 },
    { y: -0.3, rx: 0.2, rz: 0.25 },
    { y: 0.2, rx: 0.24, rz: 0.28 },
    { y: 0.62, rx: 0.19, rz: 0.22 },
    { y: 0.88, rx: 0.12, rz: 0.13, z: 0.03 },
    { y: 0.96, rx: 0.055, rz: 0.05, z: 0.07 },
    { y: 1.16, rx: 0.03, rz: 0.025, z: 0.08 },
  ];
  b.add(along(loft(rings, 14)), '#5f6a9e');
  b.add(
    along(
      loft(
        rings.map((q) => ({ ...q, rx: q.rx * 0.86, rz: q.rz * 0.72, z: (q.z ?? 0) + q.rz * 0.32 })),
        14,
      ),
    ),
    '#e9cfd0',
  );
  b.add(
    loft(
      [
        { y: 0, rx: 0.025, rz: 0.17 },
        { y: 0.17, rx: 0.018, rz: 0.1, z: -0.1 },
        { y: 0.31, rx: 0.004, rz: 0.02, z: -0.2 },
      ],
      8,
    ),
    '#4d588e',
    { p: [0, 0.25, 0] },
  );
  for (const s of [-1, 1]) {
    b.add(
      loft(
        [
          { y: 0, rx: 0.1, rz: 0.02 },
          { y: 0.36, rx: 0.012, rz: 0.006, x: -0.12 },
        ],
        8,
      ),
      '#4d588e',
      { p: [s * 0.18, -0.12, 0.42], r: [Math.PI / 2 + 0.5, s * -0.2, s * -1.9] },
    );
    b.add(
      loft(
        [
          { y: 0, rx: 0.1, rz: 0.02 },
          { y: 0.36, rx: 0.01, rz: 0.005, x: -0.08 * s },
        ],
        8,
      ),
      '#4d588e',
      { p: [0, 0, -1.12], r: [0, 0, s * -1.35] },
    );
  }
  return b.geometry();
}

export function buildDolphins(mat: Material): {
  group: Group;
  update(time: number, still: boolean): void;
} {
  const group = new Group();
  const s = 7 * LEG + 5 * PIN;
  const pod = new InstancedMesh(dolphin(), mat, 4);
  pod.frustumCulled = false;
  const splash = new InstancedMesh(
    new RingGeometry(0.66, 1, 26).rotateX(-Math.PI / 2),
    ringMaterial(),
    8,
  );
  splash.frustumCulled = false;
  splash.renderOrder = 3;
  group.add(pod, splash);
  return {
    group,
    update(time, still) {
      for (let i = 0; i < 4; i++) {
        // Leap, glide under, leap again, all heading the same way as you.
        const t = still ? 0.42 : (time / 3.1 + i * 0.23) % 1;
        const lap = still ? 1 : Math.floor(time / 3.1 + i * 0.23);
        const q = clamp(t / 0.62);
        const start = -14 + ((lap * 9 + i * 7) % 46);
        const x = 27 + i * 3.2;
        const run = start + q * 6.5;
        const y = Math.sin(q * Math.PI) * 2.1 - 0.75;
        tmp.position.copy(at(s + run, x, y));
        tmp.rotation.set(-Math.cos(q * Math.PI) * 0.95, Math.PI, 0, 'YXZ');
        tmp.scale.setScalar(t > 0.62 ? 0.001 : 1.25);
        tmp.updateMatrix();
        pod.setMatrixAt(i, tmp.matrix);
        for (const k of [0, 1]) {
          const begin = k ? 0.52 : 0.07;
          const age = clamp((t - begin) / 0.4);
          tmp.position.copy(at(s + start + (k ? 5.6 : 0.9), x, 0.16));
          tmp.rotation.set(0, 0, 0);
          tmp.scale.setScalar(age > 0 && age < 1 ? 0.5 + age * 2.6 : 0.001);
          tmp.updateMatrix();
          splash.setMatrixAt(i * 2 + k, tmp.matrix);
          splash.setColorAt(i * 2 + k, fade.setScalar(1 - age));
        }
      }
      pod.instanceMatrix.needsUpdate = splash.instanceMatrix.needsUpdate = true;
      splash.instanceColor!.needsUpdate = true;
    },
  };
}
const fade = new Color();

/** Rings on water. The red channel of the instance colour is how strong the ring still is. */
function ringMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `varying float vS,vR;void main(){vS=instanceColor.r;vR=length(position.xz);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 uSun,uSeaDeep;varying float vS,vR;void main(){gl_FragColor=vec4(mix(uSun,uSeaDeep*1.1,step(.86,vR)),vS*.95);
      #include <colorspace_fragment>
    }`,
  });
}

// ---- Penguins ----
function penguin(): BufferGeometry {
  const b = new Bench();
  b.add(
    loft(
      [
        { y: 0.03, rx: 0.07, rz: 0.075 },
        { y: 0.1, rx: 0.115, rz: 0.115 },
        { y: 0.24, rx: 0.122, rz: 0.118 },
        { y: 0.38, rx: 0.086, rz: 0.084, z: 0.005 },
        { y: 0.45, rx: 0.062, rz: 0.066, z: 0.012 },
        { y: 0.51, rx: 0.064, rz: 0.072, z: 0.02 },
        { y: 0.565, rx: 0.036, rz: 0.044, z: 0.015 },
      ],
      16,
    ),
    '#2f1a40',
  );
  b.add(
    loft(
      [
        { y: 0.05, rx: 0.052, rz: 0.05, z: 0.032 },
        { y: 0.12, rx: 0.094, rz: 0.078, z: 0.043 },
        { y: 0.25, rx: 0.098, rz: 0.078, z: 0.045 },
        { y: 0.37, rx: 0.062, rz: 0.055, z: 0.038 },
      ],
      14,
    ),
    '#fff6ea',
  );
  // The single black band and the pink patch over the eye.
  b.add(
    tube(
      [
        [-0.098, 0.13, 0.055],
        [-0.082, 0.29, 0.085],
        [0, 0.345, 0.108],
        [0.082, 0.29, 0.085],
        [0.098, 0.13, 0.055],
      ],
      0.011,
      18,
      5,
    ),
    '#2f1a40',
  );
  b.add(
    loft(
      [
        { y: 0.47, rx: 0.036, rz: 0.018, z: 0.078 },
        { y: 0.51, rx: 0.028, rz: 0.012, z: 0.083 },
      ],
      10,
    ),
    '#fff6ea',
  );
  for (const s of [-1, 1]) {
    b.add(ball(0.014, 6), P.pink, { p: [s * 0.036, 0.527, 0.072] });
    b.add(
      loft(
        [
          { y: 0, rx: 0.012, rz: 0.042 },
          { y: -0.13, rx: 0.012, rz: 0.04, z: -0.01 },
          { y: -0.24, rx: 0.004, rz: 0.012, z: -0.02 },
        ],
        8,
      ),
      '#2f1a40',
      { p: [s * 0.105, 0.36, 0], r: [0.15, 0, s * 0.28] },
    );
    b.add(box(0.06, 0.022, 0.1, 0.01), '#54354f', { p: [s * 0.045, 0.012, 0.05] });
  }
  b.add(
    along(
      loft(
        [
          { y: 0, rx: 0.018, rz: 0.02 },
          { y: 0.065, rx: 0.006, rz: 0.008, z: 0.012 },
        ],
        7,
      ),
    ),
    '#2f1a40',
    { p: [0, 0.505, 0.083] },
  );
  return b.geometry();
}

export function buildPenguins(mat: Material): {
  mesh: InstancedMesh;
  update(time: number, near: number): void;
} {
  const spots: [number, number, number, number][] = [
    [7.4, 5.1, 0.5, 1],
    [8.1, 4.5, 0.9, 0.94],
    [8.5, 5.6, -0.2, 1.05],
    [9.6, 4.9, 0.4, 0.9],
    [10.8, 5.7, 1.8, 1],
    [6.7, 6.1, 1.2, 0.85],
  ];
  const mesh = new InstancedMesh(penguin(), mat, spots.length);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const s0 = 7 * LEG + 5 * PIN;
  return {
    mesh,
    update(time, near) {
      spots.forEach(([ds, d, yaw, size], i) => {
        // Waddle in short bursts, then stop to look important.
        const burst = smoothstep(0.1, 0.5, Math.sin(time * 0.55 + i * 1.7)) * near;
        const walk = Math.sin(time * 0.28 + i * 1.3) * 0.35;
        const s = s0 + ds + walk;
        tmp.position.set(
          px(s) + d,
          ground(s, d) + Math.abs(Math.sin(time * 7 + i)) * 0.018 * burst,
          -s,
        );
        tmp.rotation.set(
          0,
          yaw + Math.sin(time * 0.5 + i * 2.4) * 0.5,
          Math.sin(time * 7 + i) * 0.13 * burst,
          'YXZ',
        );
        tmp.scale.setScalar(size * 1.25);
        tmp.updateMatrix();
        mesh.setMatrixAt(i, tmp.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- Footprints ----
export class Footprints {
  readonly mesh: InstancedMesh;
  private next = 0;
  private n: number;
  constructor(n: number) {
    this.n = n;
    const g = new Bench()
      .add(
        loft(
          [
            { y: 0, rx: 0.036, rz: 0.05, z: -0.1 },
            { y: 0.001, rx: 0.036, rz: 0.05, z: -0.1 },
          ],
          12,
        ),
        '#ffffff',
      )
      .add(
        loft(
          [
            { y: 0, rx: 0.05, rz: 0.085, z: 0.06 },
            { y: 0.001, rx: 0.05, rz: 0.085, z: 0.06 },
          ],
          14,
        ),
        '#ffffff',
      )
      .geometry();
    const m = new ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      vertexShader: `varying float vA;void main(){vA=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 uShade;varying float vA;void main(){gl_FragColor=vec4(uShade*vec3(.62,.4,.38),vA*.62);
        #include <colorspace_fragment>
      }`,
    });
    this.mesh = new InstancedMesh(g, m, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, new Matrix4().makeScale(0, 0, 0));
      this.mesh.setColorAt(i, fade.setScalar(1));
    }
  }
  add(s: number, d: number, yaw: number, side: number): void {
    const x = px(s) + d + Math.cos(yaw) * side * 0.085;
    const z = -s - Math.sin(yaw) * side * 0.085;
    // Tilt with the sand, or half of every print would be buried.
    const e = 0.15;
    const slopeX = (ground(s, d + e) - ground(s, d - e)) / (2 * e);
    const slopeS = (ground(s + e, d) - ground(s - e, d)) / (2 * e);
    const up = new Vector3(-slopeX, 1, slopeS).normalize();
    tmp.position.set(x, ground(-z, x - px(-z)) + 0.02, z);
    tmp.quaternion
      .setFromUnitVectors(new Vector3(0, 1, 0), up)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw + side * 0.12));
    tmp.scale.setScalar(1.12);
    tmp.updateMatrix();
    this.mesh.setMatrixAt(this.next, tmp.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.next = (this.next + 1) % this.n;
  }
}

// ---- Kit that gets left at the roadside ----
interface Gear {
  mesh: Mesh;
  /** Where along the run it comes off. */
  off: number;
  anchor: Object3D;
  worn: Matrix4;
  rest: { p: Vector3; q: Quaternion };
}

export function buildGear(
  mat: Material,
  runner: Runner,
): { group: Group; update(s: number): void } {
  const group = new Group();
  const items: Gear[] = [];
  const add = (
    b: Bench,
    anchor: Object3D,
    worn: Matrix4,
    off: number,
    ds: number,
    d: number,
    r: V3,
    lift = 0,
  ) => {
    const mesh = b.mesh(mat);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    const s = off + ds;
    const p = at(s, d, footing(s, d) + lift);
    const q = new Quaternion().setFromRotationMatrix(matrix({ r }));
    items.push({ mesh, off, anchor, worn, rest: { p, q } });
  };

  // A backpack for every eventuality.
  const pack = new Bench()
    .add(
      loft(
        [
          { y: -0.02, rx: 0.13, rz: 0.075, sq: 0.7 },
          { y: 0.05, rx: 0.155, rz: 0.1, sq: 0.7 },
          { y: 0.28, rx: 0.145, rz: 0.095, sq: 0.7 },
          { y: 0.4, rx: 0.1, rz: 0.06, sq: 0.8 },
        ],
        20,
      ),
      P.teal,
    )
    .add(
      loft(
        [
          { y: 0.03, rx: 0.11, rz: 0.05, z: -0.075, sq: 0.6 },
          { y: 0.17, rx: 0.105, rz: 0.05, z: -0.075, sq: 0.6 },
        ],
        16,
      ),
      '#17686b',
    )
    .add(cyl(0.055, 0.055, 0.36, 14), P.sun, { p: [0, 0.44, -0.01], r: [0, 0, Math.PI / 2] })
    .add(cyl(0.056, 0.056, 0.03, 14), P.plum, { p: [0.1, 0.44, -0.01], r: [0, 0, Math.PI / 2] })
    .add(cyl(0.056, 0.056, 0.03, 14), P.plum, { p: [-0.1, 0.44, -0.01], r: [0, 0, Math.PI / 2] })
    .add(cyl(0.034, 0.034, 0.17, 10), P.pink, { p: [0.17, 0.12, 0] });
  for (const s of [-1, 1])
    pack.add(
      tube(
        [
          [s * 0.09, 0.36, 0.06],
          [s * 0.1, 0.4, 0.17],
          [s * 0.11, 0.2, 0.25],
          [s * 0.1, 0.04, 0.09],
        ],
        0.013,
        16,
        5,
      ),
      '#17686b',
    );
  add(pack, runner.chest, matrix({ p: [0, 0.02, -0.185] }), 30.4, 1.2, 1.15, [-1.2, 0.5, 0.1], 0.1);

  // Headphones.
  const cans = new Bench().add(new TorusGeometry(0.1, 0.011, 7, 24, Math.PI), P.white, {
    p: [0, 0, 0],
    s: [1, 1.25, 1],
  });
  for (const s of [-1, 1])
    cans.add(cyl(0.036, 0.036, 0.035, 16), P.coral, {
      p: [s * 0.1, -0.01, 0],
      r: [0, 0, Math.PI / 2],
    });
  add(cans, runner.head, matrix({ p: [0, 0.12, -0.005] }), 31.3, 1.2, 0.75, [-1.45, 0.4, 0], 0.03);

  // Two bottles on a belt.
  const belt = new Bench().add(new TorusGeometry(0.17, 0.016, 6, 34), P.plum, {
    r: [Math.PI / 2, 0, 0],
    s: [1, 0.78, 1],
  });
  for (const s of [-1, 1])
    belt.add(
      lathe(
        [
          [0.001, 0],
          [0.032, 0],
          [0.035, 0.09],
          [0.018, 0.11],
          [0.018, 0.135],
          [0.001, 0.14],
        ],
        14,
      ),
      s > 0 ? P.sun : '#8fd6dc',
      { p: [s * 0.13, -0.06, -0.125], r: [0, 0, s * 0.12] },
    );
  add(belt, runner.waist, matrix({ p: [0, 0.03, 0] }), 32.2, 1.2, 1.3, [0.05, 0.3, 0.12], 0.07);

  // A watch with far too much on it.
  const watch = new Bench()
    .add(new TorusGeometry(0.03, 0.009, 6, 20), P.indigo, { r: [Math.PI / 2, 0, 0] })
    .add(box(0.052, 0.05, 0.02, 0.008), P.plum, { p: [0, 0, -0.036] })
    .add(box(0.042, 0.04, 0.006, 0.003), P.mint, { p: [0, 0, -0.047], emit: 0.9 });
  add(watch, runner.wrist, matrix({}), 33.0, 1.2, 0.55, [1.5, 0.2, 0], 0.045);

  // The headlamp goes last: it's light enough now.
  const lampBand = new Bench()
    .add(
      loft(
        [
          { y: 0.148, rx: 0.0885, rz: 0.105, z: -0.007 },
          { y: 0.176, rx: 0.0885, rz: 0.106, z: -0.007 },
        ],
        22,
      ),
      P.sun,
    )
    .add(box(0.05, 0.036, 0.03, 0.01), P.plum, { p: [0, 0.162, 0.106] })
    .add(cyl(0.014, 0.014, 0.01, 12), '#fff3cc', {
      p: [0, 0.162, 0.123],
      r: [Math.PI / 2, 0, 0],
      emit: 1,
    });
  add(lampBand, runner.head, matrix({}), 33.8, 1.2, 1.0, [0.15, 1.2, 0], -0.13);

  const world = new Matrix4();
  const p = new Vector3();
  const q = new Quaternion();
  const sc = new Vector3();
  const spin = new Quaternion();
  const axis = new Vector3(0.7, 0.3, 0.6).normalize();
  return {
    group,
    update(s) {
      group.visible = s < 95;
      if (!group.visible) return;
      for (const it of items) {
        // Thrown off over the next couple of metres; running back picks it up again.
        const t = clamp((s - it.off) / 1.7);
        world.multiplyMatrices(it.anchor.matrixWorld, it.worn).decompose(p, q, sc);
        const e = t * t * (3 - 2 * t);
        p.lerp(it.rest.p, e).y += 4 * t * (1 - t) * 0.75;
        q.slerp(it.rest.q, e).multiply(spin.setFromAxisAngle(axis, Math.sin(t * Math.PI) * 2.6));
        sc.setScalar(lerp(1, 1.22, e));
        it.mesh.matrix.compose(p, q, sc);
        it.mesh.matrixWorldNeedsUpdate = true;
      }
    },
  };
}

// ---- Skimming stones ----
export class Stones {
  readonly group = new Group();
  private stone: Mesh;
  private rings: InstancedMesh;
  private hits: { p: Vector3; age: number; size: number }[] = [];
  private t = -1;
  private hop = 0;
  private hops: { from: Vector3; to: Vector3; h: number; time: number }[] = [];
  private r = rng(99);
  skips = 0;
  constructor(mat: Material) {
    this.stone = new Bench()
      .add(
        loft(
          [
            { y: -0.03, rx: 0.06, rz: 0.05 },
            { y: 0, rx: 0.12, rz: 0.1 },
            { y: 0.035, rx: 0.07, rz: 0.055 },
          ],
          12,
        ),
        '#7d5a80',
      )
      .mesh(mat);
    this.stone.visible = false;
    this.rings = new InstancedMesh(
      new RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2),
      ringMaterial(),
      36,
    );
    this.rings.frustumCulled = false;
    this.rings.renderOrder = 3;
    for (let i = 0; i < 36; i++) {
      this.rings.setMatrixAt(i, new Matrix4().makeScale(0, 0, 0));
      this.rings.setColorAt(i, fade.setScalar(0));
    }
    this.group.add(this.stone, this.rings);
  }
  throw(from: Vector3, towards: Vector3): number {
    const n = 5 + Math.floor(this.r() * 4);
    const dir = towards.clone().sub(from).setY(0);
    const reach = clamp(dir.length(), 16, 46);
    dir.normalize();
    this.hops = [];
    let a = from.clone();
    // Each skip is shorter, lower and quicker than the last.
    const first = Math.max(9, reach * 0.42);
    let left = reach - first;
    for (let i = 0; i <= n; i++) {
      const len = i === 0 ? first : i === n ? left : left * 0.36;
      if (i > 0) left -= len;
      const to = a.clone().addScaledVector(dir, len).setY(0.14);
      this.hops.push({
        from: a,
        to,
        h: i === 0 ? 0.25 : 1.15 * 0.68 ** i,
        time: Math.max(0.14, i === 0 ? len / 24 : 0.46 * 0.84 ** i),
      });
      a = to;
    }
    this.hop = 0;
    this.t = 0;
    this.skips = n;
    this.stone.visible = true;
    return n;
  }
  update(dt: number): void {
    if (this.t >= 0) {
      const h = this.hops[this.hop];
      this.t += dt / h.time;
      if (this.t >= 1) {
        this.hits.push({ p: h.to.clone(), age: 0, size: 2.3 * 0.9 ** this.hop + 0.5 });
        this.hits.push({ p: h.to.clone(), age: -0.22, size: 1.5 * 0.9 ** this.hop + 0.35 });
        this.hop++;
        this.t = this.hop >= this.hops.length ? -1 : 0;
        if (this.t < 0) this.stone.visible = false;
      } else {
        this.stone.position.lerpVectors(h.from, h.to, this.t).y += 4 * h.h * this.t * (1 - this.t);
        this.stone.rotation.set(0.12, this.stone.rotation.y + dt * 26, 0);
      }
    }
    if (!this.hits.length) return;
    this.hits = this.hits.filter((h) => (h.age += dt) < 2.6).slice(-36);
    for (let i = 0; i < 36; i++) {
      const h = this.hits[i];
      const k = h ? clamp(h.age / 2.6) : 1;
      tmp.position.copy(h?.p ?? tmp.position);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(h && h.age > 0 ? h.size * (0.2 + 1.9 * Math.sqrt(k)) : 0.0001);
      tmp.updateMatrix();
      this.rings.setMatrixAt(i, tmp.matrix);
      this.rings.setColorAt(i, fade.setScalar(h ? 1 - k : 0));
    }
    this.rings.instanceMatrix.needsUpdate = true;
    this.rings.instanceColor!.needsUpdate = true;
  }
}

// ---- Race-day feather flags ----
export function buildFlags(mat: Material, places: { s: number; d: number }[]): Mesh {
  const b = new Bench();
  for (const { s, d } of places) {
    const x = px(s) + d;
    const y = footing(s, d);
    const spine: V3[] = [
      [x, y - 0.1, -s],
      [x, y + 1.7, -s],
      [x + 0.06, y + 2.5, -s],
      [x + 0.3, y + 2.95, -s],
      [x + 0.62, y + 3.0, -s],
    ];
    b.add(tube(spine, 0.022, 24, 6), P.plum);
    b.add(cyl(0.2, 0.26, 0.14, 14), P.plum, { p: [x, y + 0.05, -s] });
    // The sail: strips from the pole outwards, rounded off at the top.
    const strips = 14;
    for (let i = 0; i < strips; i++) {
      const t = i / (strips - 1);
      const w = 0.3 + 0.36 * Math.sin(Math.PI * (0.18 + t * 0.62));
      b.add(box(w, 0.17, 0.02, 0.005), t > 0.36 && t < 0.62 ? P.sun : P.coral, {
        p: [x + 0.03 + w / 2 + 0.05 * smoothstep(0.7, 1, t), y + 0.72 + t * 2.08, -s],
      });
    }
  }
  return b.mesh(mat);
}

// ---- The sea wall at the end ----
export const SEAT_S = FINISH;
export function buildFinish(mat: Material): Mesh {
  const b = new Bench();
  const y = footing(SEAT_S, 0);
  for (let s = WALL_START + 2; s < FINISH + 40; s += 2.2) {
    const x = px(s) + 2.75;
    const yaw = -Math.atan(px(s + 0.5) - px(s - 0.5));
    b.add(box(0.75, 0.62, 2.23, 0.03), Math.round(s) % 2 ? '#eec3aa' : '#e7b7a2', {
      p: [x, y + 0.02, -s],
      r: [0, yaw, 0],
      fade: 0.25,
    });
    b.add(box(0.92, 0.12, 2.21, 0.04), '#fff0dc', { p: [x, y + 0.39, -s], r: [0, yaw, 0] });
    b.add(box(0.5, 2.2, 2.23, 0.05), '#c79a98', {
      p: [x + 0.2, y - 1.3, -s],
      r: [0, yaw, 0],
      fade: 0.4,
    });
  }
  // Two coffees. One is yours.
  const top = y + 0.45;
  const cup = (s: number, sleeve: string) => {
    const p: V3 = [px(s) + 2.72, top, -s];
    b.add(
      lathe(
        [
          [0.001, 0],
          [0.032, 0],
          [0.043, 0.115],
          [0.046, 0.12],
          [0.046, 0.128],
          [0.036, 0.137],
          [0.001, 0.137],
        ],
        18,
      ),
      P.white,
      { p, s: 1.35 },
    );
    b.add(cyl(0.0415, 0.0365, 0.05, 18), sleeve, { p: [p[0], p[1] + 0.085, p[2]], s: 1.36 });
  };
  cup(SEAT_S + 0.95, P.teal);
  cup(SEAT_S - 0.62, P.coral);
  // Shoes off the hook for the day: a towel over the wall.
  b.add(box(0.96, 0.02, 0.5, 0.008), P.sun, {
    p: [px(SEAT_S - 1.7) + 2.75, top + 0.008, -(SEAT_S - 1.7)],
  });
  b.add(box(0.02, 0.4, 0.5, 0.008), P.sun, {
    p: [px(SEAT_S - 1.7) + 2.27, top - 0.19, -(SEAT_S - 1.7)],
  });
  for (const k of [-0.14, 0, 0.14])
    b.add(box(0.975, 0.024, 0.045, 0.004), P.coral, {
      p: [px(SEAT_S - 1.7) + 2.75, top + 0.009, -(SEAT_S - 1.7) + k],
    });
  return b.mesh(mat);
}
