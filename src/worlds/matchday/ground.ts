// The ground itself: terraces, roofs, pylons, advertising boards and everyone in them.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  Vector3,
  type ShaderMaterial,
} from 'three';
import { breathe, canvasTexture, rng } from '../kit';
import { FINISH, FONT, LAMPS, shader, type Shared, merge } from './common';

const Y = new Vector3(0, 1, 0);

// ---- Plan shape: a rounded rectangle that grows outwards row by row ----
const IN_X = 27;
const IN_Z = 46.5;
const R0 = 14;

/** Point on the bowl at offset `d` behind the front row, `s` in 0..1 round the ground. */
function ringPoint(d: number, s: number): { x: number; z: number; nx: number; nz: number } {
  const r = R0 + d;
  const arc = (Math.PI / 2) * r;
  const len = 4 * (IN_X + IN_Z) + 4 * arc;
  let t = (((s % 1) + 1) % 1) * len;
  // Clockwise from the middle of the right-hand stand.
  const parts: [number, (u: number) => [number, number, number, number]][] = [
    [IN_Z, (u) => [IN_X + r, -u, 1, 0]],
    [arc, (u) => corner(IN_X, -IN_Z, r, u / r)],
    [2 * IN_X, (u) => [IN_X - u, -IN_Z - r, 0, -1]],
    [arc, (u) => corner(-IN_X, -IN_Z, r, Math.PI / 2 + u / r)],
    [2 * IN_Z, (u) => [-IN_X - r, -IN_Z + u, -1, 0]],
    [arc, (u) => corner(-IN_X, IN_Z, r, Math.PI + u / r)],
    [2 * IN_X, (u) => [-IN_X + u, IN_Z + r, 0, 1]],
    [arc, (u) => corner(IN_X, IN_Z, r, 1.5 * Math.PI + u / r)],
    [IN_Z, (u) => [IN_X + r, IN_Z - u, 1, 0]],
  ];
  for (const [l, f] of parts) {
    if (t <= l) {
      const [x, z, nx, nz] = f(t);
      return { x, z, nx, nz };
    }
    t -= l;
  }
  return { x: IN_X + r, z: 0, nx: 1, nz: 0 };
}
function corner(cx: number, cz: number, r: number, a: number): [number, number, number, number] {
  const c = Math.cos(a);
  const s = -Math.sin(a);
  return [cx + c * r, cz + s * r, c, s];
}
const ringLength = (d: number) => 4 * (IN_X + IN_Z) + 2 * Math.PI * (R0 + d);

export const LOWER = { rows: 20, d0: 0.8, depth: 0.95, y0: 1.5, rise: 0.5 };
export const UPPER = { rows: 22, d0: 17, depth: 1, y0: 16, rise: 0.78 };
const SIDE_HALF = 49;
const END_HALF = 30;

/** Sweeps a stepped profile round the bowl. */
function bowlGeometry(profile: [number, number][], segments: number): BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const cols = segments + 1;
  // Each step gets its own vertices, so the edges stay crisp.
  for (let i = 0; i < profile.length - 1; i++) {
    const base = pos.length / 3;
    for (const [d, y] of [profile[i], profile[i + 1]])
      for (let j = 0; j < cols; j++) {
        const p = ringPoint(d, j / segments);
        pos.push(p.x, y, p.z);
      }
    for (let j = 0; j < segments; j++) {
      const a = base + j;
      idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Extrudes a closed outline (distance out, height) along a straight stand. */
function straightGeometry(outline: [number, number][], half: number): BufferGeometry {
  const pos: number[] = [];
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const [d0, y0] = outline[i];
    const [d1, y1] = outline[(i + 1) % n];
    pos.push(d0, y0, -half, d0, y0, half, d1, y1, half, d0, y0, -half, d1, y1, half, d1, y1, -half);
  }
  // Cheek walls, as a fan from the back of the stand.
  const [bx, by] = outline[n - 1];
  for (let i = 0; i < n - 2; i++) {
    const [ax, ay] = outline[i];
    const [cx, cy] = outline[i + 1];
    pos.push(bx, by, half, ax, ay, half, cx, cy, half, bx, by, -half, cx, cy, -half, ax, ay, -half);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

interface Straight {
  half: number;
  place: Matrix4;
}
const FRONT_D = IN_X + R0;
const straights: Straight[] = [
  { half: SIDE_HALF, place: new Matrix4().makeTranslation(FRONT_D, 0, 0) },
  {
    half: SIDE_HALF,
    place: new Matrix4().makeRotationY(Math.PI).setPosition(-FRONT_D, 0, 0),
  },
  {
    half: END_HALF,
    place: new Matrix4().makeRotationY(-Math.PI / 2).setPosition(0, 0, IN_Z + R0),
  },
];

function bar(a: Vector3, b: Vector3, r: number, sides = 5): BufferGeometry {
  const len = a.distanceTo(b);
  const g = new CylinderGeometry(r, r, len, sides, 1);
  const q = new Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize());
  g.applyMatrix4(
    new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new Vector3(1, 1, 1)),
  );
  return g;
}

export interface Ground {
  group: Group;
  crowd: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  dispose(): void;
}

export async function buildGround(shared: Shared, high: boolean): Promise<Ground> {
  const group = new Group();
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

  // ---- Concrete ----
  const concrete = new MeshLambertMaterial({ color: '#1c2024', side: DoubleSide });
  const profile: [number, number][] = [
    [0, 0],
    [0, LOWER.y0 - 0.1],
  ];
  for (let i = 0; i < LOWER.rows; i++) {
    const y = LOWER.y0 + i * LOWER.rise;
    profile.push(
      [LOWER.d0 + i * LOWER.depth - 0.4, y],
      [LOWER.d0 + (i + 1) * LOWER.depth - 0.4, y],
    );
  }
  const back = LOWER.d0 + LOWER.rows * LOWER.depth;
  const topY = LOWER.y0 + LOWER.rows * LOWER.rise;
  profile.push([back, topY + 2.2], [back + 0.6, topY + 2.2], [back + 0.6, 0]);
  group.add(new Mesh(bowlGeometry(profile, high ? 112 : 56), concrete));
  await breathe();

  const parts: BufferGeometry[] = [];
  const upperOutline: [number, number][] = [
    [UPPER.d0 - 1.4, UPPER.y0 - 3.2],
    [UPPER.d0 - 1.4, UPPER.y0 + 0.5],
    [UPPER.d0 - 1, UPPER.y0 + 0.5],
  ];
  for (let i = 0; i < UPPER.rows; i++) {
    const y = UPPER.y0 + i * UPPER.rise;
    upperOutline.push([UPPER.d0 + i * UPPER.depth - 0.5, y]);
    upperOutline.push([UPPER.d0 + (i + 1) * UPPER.depth - 0.5, y]);
  }
  const uBack = UPPER.d0 + UPPER.rows * UPPER.depth;
  const uTop = UPPER.y0 + UPPER.rows * UPPER.rise;
  upperOutline.push([uBack, uTop + 3], [uBack + 1, uTop + 3], [uBack + 1, UPPER.y0 - 3.2]);
  const roofOutline: [number, number][] = [
    [uBack + 3, uTop + 8.6],
    [UPPER.d0 - 3.4, uTop + 4.9],
    [UPPER.d0 - 3.6, uTop + 4.1],
    [uBack + 3, uTop + 7.6],
  ];
  const steel: BufferGeometry[] = [];
  const lampRow: Matrix4[] = [];
  for (const { half, place } of straights) {
    parts.push(straightGeometry(upperOutline, half).applyMatrix4(place));
    parts.push(straightGeometry(roofOutline, half + 2).applyMatrix4(place));
    // Roof trusses: a rafter, a tie and zigzag webbing in each bay.
    const bays = Math.round(half / 5.2);
    for (let i = -bays; i <= bays; i++) {
      const z = (i / bays) * (half + 1);
      const at = (t: number, drop: number) => {
        const d = uBack + 2 + (UPPER.d0 - 3 - uBack - 2) * t;
        return v(d, uTop + 7.6 - 3.5 * t - drop, z);
      };
      steel.push(bar(at(0, 3.4), at(0.96, 0.5), 0.13).applyMatrix4(place));
      const webs = high ? 7 : 4;
      for (let w = 0; w < webs; w++) {
        const a = at((w / webs) * 0.94, 0.1);
        const b = at(((w + 1) / webs) * 0.94, 0.1);
        const mid = at(((w + 0.5) / webs) * 0.94, 3.3 * (1 - (w + 0.5) / webs) + 0.45);
        steel.push(
          bar(a, mid, 0.07, 4).applyMatrix4(place),
          bar(mid, b, 0.07, 4).applyMatrix4(place),
        );
      }
      steel.push(
        bar(v(uBack - 0.5, uTop + 2, z), v(uBack + 1.4, uTop + 7.4, z), 0.24).applyMatrix4(place),
      );
    }
    const n = Math.round(half * 0.9);
    for (let i = 0; i <= n; i++) {
      const m = new Matrix4()
        .makeRotationZ(1.05)
        .setPosition(UPPER.d0 - 3.7, uTop + 3.9, (i / n - 0.5) * 2 * half);
      lampRow.push(place.clone().multiply(m));
    }
  }
  await breathe();

  // ---- Pylons: four lattice masts, each with a rack of lamps tipped towards the centre ----
  const heads: Object3D[] = [];
  const lampAt: { m: Matrix4; pylon: number; seed: number }[] = [];
  const r = rng(5);
  const COLS = 9;
  const ROWS = 6;
  LAMPS.forEach((at, pi) => {
    const W = 2.9;
    const H = at.y - 5;
    const leg = (sx: number, sz: number, t: number) => {
      const w = W * (1 - 0.62 * t);
      return v(at.x + sx * w, H * t, at.z + sz * w);
    };
    const S: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    const bays = high ? 13 : 8;
    S.forEach(([sx, sz], i) => {
      steel.push(bar(leg(sx, sz, 0), leg(sx, sz, 1), 0.24));
      const [nx, nz] = S[(i + 1) % 4];
      for (let b = 0; b < bays; b++) {
        const t0 = b / bays;
        const t1 = (b + 1) / bays;
        const flip = b % 2 === 0;
        steel.push(
          bar(
            flip ? leg(sx, sz, t0) : leg(nx, nz, t0),
            flip ? leg(nx, nz, t1) : leg(sx, sz, t1),
            0.09,
            4,
          ),
          bar(leg(sx, sz, t1), leg(nx, nz, t1), 0.09, 4),
        );
      }
    });
    const head = new Object3D();
    head.position.copy(at);
    head.lookAt(at.x * -0.12, 0, at.z * -0.12);
    head.updateMatrix();
    heads.push(head);
    const rack: BufferGeometry[] = [];
    for (let i = 0; i <= ROWS; i++)
      rack.push(
        new BoxGeometry(COLS * 1.5 + 0.6, 0.14, 0.3).translate(0, (i - ROWS / 2) * 1.5, -0.35),
      );
    for (let i = 0; i <= COLS; i += 3)
      rack.push(
        new BoxGeometry(0.2, ROWS * 1.5 + 0.6, 0.34).translate((i - COLS / 2) * 1.5, 0, -0.5),
      );
    // A maintenance walkway under the lamps, with a rail.
    rack.push(
      new BoxGeometry(COLS * 1.5 + 2, 0.12, 1.4).translate(0, -ROWS * 0.75 - 0.7, 0.1),
      new BoxGeometry(COLS * 1.5 + 2, 0.06, 0.06).translate(0, -ROWS * 0.75 + 0.3, 0.8),
    );
    for (const g of rack) steel.push(g.applyMatrix4(head.matrix));
    for (let i = 0; i < COLS; i++)
      for (let j = 0; j < ROWS; j++) {
        const m = new Matrix4().makeTranslation(
          (i - (COLS - 1) / 2) * 1.5,
          (j - (ROWS - 1) / 2) * 1.5,
          0,
        );
        const s = 0.68;
        m.scale(new Vector3(s, s, s));
        lampAt.push({ m: head.matrix.clone().multiply(m), pylon: pi, seed: r() });
      }
  });
  const strip = (g: BufferGeometry) => {
    const plain = g.index ? g.toNonIndexed() : g;
    plain.deleteAttribute('uv');
    return plain;
  };
  const stands = merge(parts.map(strip));
  group.add(new Mesh(stands, concrete));
  await breathe();
  const steelMat = new MeshLambertMaterial({ color: '#5d666c', side: DoubleSide });
  const frame = new Mesh(merge(steel.map(strip)), steelMat);
  group.add(frame);
  await breathe();

  // ---- Lamps ----
  const lampGeo = new InstancedBufferGeometry();
  const disc = new CircleGeometry(1, high ? 20 : 12);
  lampGeo.index = disc.index;
  lampGeo.setAttribute('position', disc.getAttribute('position'));
  lampGeo.setAttribute('uv', disc.getAttribute('uv'));
  const lampTotal = lampAt.length + lampRow.length;
  const lampInfo = new Float32Array(lampTotal * 2);
  const lampMat = shader(
    shared,
    {},
    /* glsl */ `attribute vec2 aInfo; varying vec2 vUv; varying float vP;
    void main(){
      vUv = uv * 2. - 1.;
      float p = aInfo.x < 3.5 ? uLamp[int(aInfo.x + .5)] : lampSum() * .5;
      // Discharge lamps strike one at a time, stutter, then settle.
      float on = smoothstep(aInfo.y * .55, aInfo.y * .55 + .25, p);
      vP = on * p * (1. + uPulse * .8);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
    }`,
    /* glsl */ `varying vec2 vUv; varying float vP;
    void main(){
      float d = length(vUv);
      float bulb = exp(-d * d * 5.), dish = smoothstep(1., .82, d) * (.45 + .55 * smoothstep(.2, .9, d));
      vec3 c = vec3(.86, .95, 1.) * vP * (bulb * 9. + dish * 2.6) + vec3(.03, .035, .04);
      gl_FragColor = vec4(c, 1.); ${FINISH}
    }`,
    { side: DoubleSide },
  );
  const lamps = new InstancedMesh(lampGeo, lampMat, lampTotal);
  lampAt.forEach((l, i) => {
    lamps.setMatrixAt(i, l.m);
    lampInfo.set([l.pylon, l.seed], i * 2);
  });
  lampRow.forEach((m, i) => {
    const s = 0.3;
    lamps.setMatrixAt(
      lampAt.length + i,
      m
        .clone()
        .multiply(new Matrix4().makeRotationY(-Math.PI / 2))
        .scale(new Vector3(s, s, s)),
    );
    lampInfo.set([4, r()], (lampAt.length + i) * 2);
  });
  lampGeo.setAttribute('aInfo', new InstancedBufferAttribute(lampInfo, 2));
  lamps.frustumCulled = false;
  group.add(lamps);

  // ---- Glare in front of each rack: a soft bloom with a long flat streak, as on a TV camera ----
  const glareGeo = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  glareGeo.index = quad.index;
  glareGeo.setAttribute('position', quad.getAttribute('position'));
  glareGeo.setAttribute('aId', new InstancedBufferAttribute(new Float32Array([0, 1, 2, 3]), 1));
  glareGeo.instanceCount = 4;
  const glare = new Mesh(
    glareGeo,
    shader(
      shared,
      {},
      /* glsl */ `attribute float aId; varying vec2 vUv; varying float vP;
      void main(){
        int i = int(aId + .5); vec3 L = uLampPos[i];
        vec3 V = cameraPosition - L; float d = length(V); V /= d;
        vec3 facing = normalize(vec3(-L.x, -L.y, -L.z) * vec3(1., 1., .9));
        vP = uLamp[i] * smoothstep(-.1, .55, dot(V, facing)) * (1. + uPulse);
        vUv = position.xy;
        vec4 c = viewMatrix * modelMatrix * vec4(L + V * 9., 1.);
        c.xy += position.xy * 46.;
        gl_Position = projectionMatrix * c;
      }`,
      /* glsl */ `varying vec2 vUv; varying float vP;
      void main(){
        float d = length(vUv); if (d > 1.) discard;
        float halo = pow(1. - d, 4.5) * .17 + pow(1. - d, 14.) * .8;
        float streak = exp(-abs(vUv.y) * 60.) * pow(1. - abs(vUv.x), 3.) * .35;
        float a = atan(vUv.y, vUv.x);
        float star = pow(abs(cos(a * 3. + .5)), 50.) * pow(1. - d, 4.) * .3;
        gl_FragColor = vec4(vec3(.74, .88, 1.) * (halo + streak + star) * vP, 1.); ${FINISH}
      }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false },
    ),
  );
  glare.frustumCulled = false;
  glare.renderOrder = 6;
  group.add(glare);

  // ---- Advertising boards and the ribbon along the upper tiers ----
  const phrases = [
    "COYG   +   IF IT NEEDS A MANUAL, I'M NOT DONE   +   QUESTION THE BRIEF   +   ",
    'GO BOKKE   +   SIMPLE IS THE HARD PART   +   QUESTION THE BRIEF   +   ',
  ];
  const words = canvasTexture(2048, 128, (g, w, h) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    phrases.forEach((p, i) => {
      g.font = `800 52px ${FONT}`;
      const m = g.measureText(p).width;
      g.save();
      g.translate(0, i * 64 + 34);
      g.scale(w / m, 1);
      g.fillText(p, 0, 0);
      g.restore();
    });
  });
  words.wrapS = RepeatWrapping;
  words.anisotropy = 8;
  const ledMat = shader(
    shared,
    { uWords: { value: words } },
    /* glsl */ `attribute float aRun; attribute float aV; varying vec2 vL; varying vec3 vW;
    void main(){ vL = vec2(aRun, aV); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    /* glsl */ `uniform sampler2D uWords; varying vec2 vL; varying vec3 vW;
    void main(){
      float code = step(length(vW.xz), uCodeR * 1.15);
      float glitch = (1. - uSignal) * step(.4, h21(vec2(floor(vL.x * .4), floor(uTime * 14.))));
      float u = vL.x / 46. - uTime * .018 + glitch * .3;
      vec2 t = vec2(u, (1. - code) * .5 + vL.y * .5);
      float ink = texture2D(uWords, t).r;
      float panel = step(.5, fract(floor(u * 2.) * .5));
      vec3 bg = mix(uKitA * .62, vec3(.012, .014, .016), panel);
      vec3 fg = mix(vec3(.9), uKitB, code);
      vec3 c = mix(bg, fg, ink);
      vec2 px = fract(vL * vec2(14., 16.));
      float near = smoothstep(26., 4., distance(cameraPosition, vW));
      c *= mix(1., smoothstep(.62, .3, length(px - .5)) * 1.7, near);
      c *= step(.02, fract(vL.x / 6.)) * .35 + .65;
      c *= mix(step(.86, h21(vec2(floor(vL.x * 3.), floor(uTime * 20.)))) * .12, 1., smoothstep(.0, .9, uSignal - glitch * .5));
      c *= (.12 + .68 * lampSum()) * (1. + uPulse * 1.6);
      gl_FragColor = vec4(air(c, distance(cameraPosition, vW)), 1.); ${FINISH}
    }`,
    { side: DoubleSide },
  );
  const boards = new Mesh(ledGeometry(), ledMat);
  group.add(boards);
  const casing = new Mesh(
    boardCasing(),
    new MeshStandardMaterial({ color: '#0c0e10', roughness: 0.5 }),
  );
  group.add(casing);
  await breathe();

  const crowd = await buildCrowd(shared, high);
  group.add(crowd);

  // ---- Sky: a clear night, with the ground's own light hanging low over the stands ----
  const sky = new Mesh(
    new SphereGeometry(420, 32, 20),
    shader(
      shared,
      {},
      /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * mat4(mat3(modelMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
      /* glsl */ `varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.);
        float glow = exp(-h * 3.6);
        vec3 col = mix(vec3(.004, .009, .021), vec3(.0012, .0028, .009), smoothstep(0., .7, h));
        col += vec3(.024, .038, .054) * lampSum() * glow;
        col += uKitA * glow * .014 * (1. + uPulse * 6.);
        vec2 s = d.xz / (h + .35) * 46., cell = floor(s);
        float pick = h21(cell), wide = max(fwidth(s.x) + fwidth(s.y), .05);
        vec2 at = vec2(h21(cell + 7.), h21(cell + 13.)) * .6 + .2;
        float star = (1. - smoothstep(wide * .4, wide * 1.1, length(fract(s) - at))) * step(.9, pick);
        col += vec3(.75, .85, 1.) * star * (pick - .9) * 5. * smoothstep(.1, .45, h) * (.8 + .2 * sin(uTime * 2. + pick * 900.));
        gl_FragColor = vec4(col, 1.); ${FINISH}
      }`,
      { side: 1, depthWrite: false },
    ),
  );
  sky.renderOrder = -5;
  sky.frustumCulled = false;
  group.add(sky);

  return { group, crowd, dispose: () => words.dispose() };
}

function ledGeometry(): BufferGeometry {
  const pos: number[] = [];
  const run: number[] = [];
  const up: number[] = [];
  let along = 0;
  const face = (a: Vector3, b: Vector3, h: number, tilt: number, n: Vector3) => {
    const len = a.distanceTo(b);
    const top = n.clone().multiplyScalar(-tilt).setY(h);
    const p = [a, b, b.clone().add(top), a.clone().add(top)];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(p[i].x, p[i].y, p[i].z);
      run.push(along + (i === 1 || i === 2 ? len : 0));
      up.push(i >= 2 ? 1 : 0);
    }
    along += len;
  };
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const bx = 38.8;
  const bz = 57.8;
  // Facing the pitch, reading left to right from the grass.
  face(v(-bx + 2, 0.1, -bz), v(bx - 2, 0.1, -bz), 1, 0.12, v(0, 0, 1));
  face(v(bx, 0.1, -bz + 2), v(bx, 0.1, bz - 2), 1, 0.12, v(-1, 0, 0));
  face(v(bx - 2, 0.1, bz), v(-bx + 2, 0.1, bz), 1, 0.12, v(0, 0, -1));
  face(v(-bx, 0.1, bz - 2), v(-bx, 0.1, -bz + 2), 1, 0.12, v(1, 0, 0));
  const fd = FRONT_D + UPPER.d0 - 1.5;
  const y = UPPER.y0 - 2.4;
  face(v(fd, y, -SIDE_HALF), v(fd, y, SIDE_HALF), 1.9, 0, v(-1, 0, 0));
  face(v(-fd, y, SIDE_HALF), v(-fd, y, -SIDE_HALF), 1.9, 0, v(1, 0, 0));
  const fz = IN_Z + R0 + UPPER.d0 - 1.5;
  face(v(END_HALF, y, fz), v(-END_HALF, y, fz), 1.9, 0, v(0, 0, -1));
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('aRun', new Float32BufferAttribute(run, 1));
  g.setAttribute('aV', new Float32BufferAttribute(up, 1));
  return g;
}

function boardCasing(): BufferGeometry {
  const bx = 39.05;
  const bz = 58.05;
  const long = (x: number) => new BoxGeometry(0.26, 1.16, 2 * bz - 4).translate(x, 0.58, 0);
  const wide = (z: number) => new BoxGeometry(2 * bx - 4, 1.16, 0.26).translate(0, 0.58, z);
  return merge([long(bx + 0.02), long(-bx - 0.02), wide(bz + 0.02), wide(-bz - 0.02)]);
}

// ---- The crowd: one quad each, drawn as a person in the fragment shader ----
async function buildCrowd(shared: Shared, high: boolean) {
  const r = rng(1886);
  const spots: number[] = [];
  const info: number[] = [];
  const pitch = high ? 0.62 : 1.15;
  const skipRow = high ? 1 : 2;
  const put = (x: number, y: number, z: number, nx: number, nz: number, ring: number) => {
    if (r() < 0.045) return;
    spots.push(x + (r() - 0.5) * 0.16, y, z + (r() - 0.5) * 0.16);
    info.push(ring, r(), r(), Math.atan2(-nx, -nz));
  };
  for (let i = 0; i < LOWER.rows; i += skipRow) {
    const d = LOWER.d0 + i * LOWER.depth;
    const n = Math.round(ringLength(d) / pitch);
    for (let j = 0; j < n; j++) {
      const p = ringPoint(d, j / n);
      // Stairways every 11 metres or so.
      if (Math.abs(((j / n) * 44) % 1) < 0.075) continue;
      put(p.x, LOWER.y0 + i * LOWER.rise, p.z, p.nx, p.nz, j / n);
    }
  }
  await breathe();
  const at = new Vector3();
  const nrm = new Vector3();
  for (const { half, place } of straights)
    for (let i = 0; i < UPPER.rows; i += skipRow) {
      const n = Math.round((half * 2) / pitch);
      for (let j = 0; j < n; j++) {
        const z = (j / n - 0.5) * 2 * half;
        if (Math.abs((((z + half) / 12.2) % 1) - 0.5) < 0.05) continue;
        at.set(UPPER.d0 + i * UPPER.depth, UPPER.y0 + i * UPPER.rise, z).applyMatrix4(place);
        nrm.set(1, 0, 0).transformDirection(place);
        const ring = (Math.atan2(-at.z / 1.4, at.x) / (Math.PI * 2) + 1) % 1;
        put(at.x, at.y, at.z, nrm.x, nrm.z, ring);
      }
    }
  await breathe();
  const geo = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('aSpot', new InstancedBufferAttribute(new Float32Array(spots), 3));
  geo.setAttribute('aInfo', new InstancedBufferAttribute(new Float32Array(info), 4));
  geo.instanceCount = spots.length / 3;
  const mat = shader(
    shared,
    { uBig: { value: high ? 1 : 1.55 }, uGlow: { value: new Color('#bfe0ff') } },
    /* glsl */ `
    attribute vec3 aSpot; attribute vec4 aInfo; uniform float uBig;
    varying vec2 vUv; varying vec3 vCoat, vScarf; varying float vUp, vSeed, vPhone, vD; varying vec3 vL;
    void main(){
      float s = aInfo.y, s2 = aInfo.z;
      float wd = aInfo.x - uWave.x; wd -= floor(wd + .5);
      float wave = exp(-wd * wd * 900.) * uWave.y;
      float beat = uTime * (3.4 + s * 1.1) + s2 * 6.28;
      float jump = pow(abs(sin(beat)), 1.6) * (.06 + .5 * uHype) * step(s2, .25 + uHype);
      jump = max(jump, wave * .55);
      vUp = clamp(max(wave * 1.2, smoothstep(.75 - uHype * .9, 1. - uHype * .55, s) * (.35 + uHype)), 0., 1.);
      vec3 p = aSpot; p.y += jump;
      // Fans under the cards duck, so nobody's head pokes through the picture.
      p.y -= uTifo * uBig * step(34.0, p.x) * step(abs(p.z - (-18.0)), 33.0);
      vec3 V = cameraPosition - p; vD = length(V);
      vec2 f = normalize(V.xz);
      vec2 size = vec2(1.12, 1.95) * uBig * (.92 + .16 * s2);
      p.xz += vec2(f.y, -f.x) * (position.x + sin(beat * .5) * .05 * position.y * (1. + uHype)) * size.x;
      p.y += position.y * size.y - .5;
      vUv = vec2(position.x * 2., position.y);
      vSeed = s * 17.3 + s2;
      float k = fract(vSeed * 7.7), code = step(length(aSpot.xz) * 1.02, uCodeR * 1.5);
      vec3 dark = mix(vec3(.012, .016, .022), vec3(.075, .08, .09), fract(vSeed * 3.1));
      vCoat = k < .44 ? uKitA * (.42 + .4 * s) : k < .60 ? uKitB * (.4 + .3 * s) : dark;
      vScarf = fract(vSeed * 5.3) < .55 ? uKitA : uKitB;
      vPhone = step(.965 - .05 * uHype, fract(vSeed * 11.9)) * step(.35, fract(vSeed * 2.3 + uTime * .013));
      float l = 0.;
      for (int i = 0; i < 4; i++) { vec3 d = uLampPos[i] - p; l += uLamp[i] * max(dot(normalize(d.xz), vec2(sin(aInfo.w), cos(aInfo.w))) * .6 + .45, .08) * 5200. / (3600. + dot(d, d)); }
      vL = vec3(.92, 1., 1.03) * l * .62 * mix(1., .38, smoothstep(2., 30., aSpot.y)) + vec3(.012, .02, .03);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`,
    /* glsl */ `
    uniform vec3 uGlow;
    varying vec2 vUv; varying vec3 vCoat, vScarf; varying float vUp, vSeed, vPhone, vD; varying vec3 vL;
    float seg(vec2 p, vec2 a, vec2 b, float r){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
    void main(){
      // Local space: x -0.55..0.55, y 0..1.95, feet hidden by the row in front.
      vec2 p = vUv * vec2(.56, 1.95);
      float aa = max(fwidth(p.y), .012);
      float up = vUp;
      float head = length((p - vec2(0., 1.36)) * vec2(1.15, 1.)) - .125;
      float body = max(length(vec2(max(abs(p.x) - .1, 0.), max(p.y - .98, 0.))) - .17, .0 - p.y);
      vec2 q = vec2(abs(p.x), p.y);
      vec2 hand = mix(vec2(.3, .62), vec2(.36, 1.74), up), elbow = mix(vec2(.3, .84), vec2(.38, 1.34), up);
      float arm = min(seg(q, vec2(.2, 1.06), elbow, .06), seg(q, elbow, hand, .052));
      float d = min(min(head, body), arm);
      // Every third fan holds a scarf overhead when things get loud.
      float holds = step(.62, fract(vSeed * 9.1)) * smoothstep(.55, .9, up);
      float sc = max(abs(p.x) - .42, abs(p.y - 1.74 - .04 * sin(p.x * 9. + uTime * 6.)) - .085);
      sc = mix(1., sc, holds);
      d = min(d, sc);
      float a = 1. - smoothstep(-aa * .5, aa * .7, d);
      if (a < .4) discard;
      vec3 skin = mix(vec3(.42, .235, .15), vec3(.10, .045, .025), fract(vSeed * 13.7));
      vec3 hat = fract(vSeed * 4.9) < .4 ? vScarf : skin * .22;
      vec3 c = vCoat * (.62 + .5 * smoothstep(.2, 1.1, p.y));
      if (head < .0 || (arm < 0. && length(q - hand) < .085)) c = skin;
      if (head < .0 && p.y > 1.40) c = hat;
      if (body < .02 && abs(p.y - 1.13) < .062 && fract(vSeed * 2.9) < .6) c = vScarf * (.55 + .45 * step(.5, fract(p.x * 7.)));
      if (sc < .0) c = mix(uKitA, uKitB, step(.5, fract(p.x * 4.8 + .25)));
      c *= vL * (.72 + .4 * smoothstep(-.3, .3, p.x * sin(vSeed * 6.)));
      float ph = smoothstep(.09, .03, length(p - vec2(.26, 1.02 + up * .3)));
      c += uGlow * ph * vPhone * 4.5;
      // Camera flashes when it goes off.
      float fl = step(.9986 - uHype * .004, h21(vec2(floor(vSeed * 971.), floor(uTime * 9.))));
      c += vec3(1., 1.05, 1.1) * fl * smoothstep(.16, .0, length(p - vec2(0., 1.2))) * 16. * step(.3, lampSum());
      gl_FragColor = vec4(air(c, vD), 1.); ${FINISH}
    }`,
    { side: DoubleSide },
  );
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh as unknown as Mesh<InstancedBufferGeometry, ShaderMaterial>;
}
