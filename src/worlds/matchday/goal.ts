// Goals that grow into rugby posts, nets that take the weight of a ball, corner flags, and the
// free kick at the end of the page.
import {
  AdditiveBlending,
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  Shape,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, lerp } from '../kit';
import { BALL_R, SPOT, type Ball } from './ball';
import { FINISH, HALF_L, shader, Spring, type Shared, merge } from './common';

const PR = 0.065;
const DEEP = 2.1;
const LINE = -HALF_L;

export function buildGoals(shared: Shared, high: boolean) {
  const group = new Group();
  const paint = new MeshStandardMaterial({ color: '#f4f6f5', roughness: 0.2 });
  const pad = new MeshStandardMaterial({ color: '#c9ced0', roughness: 0.6 });
  const uHit = { value: new Vector3(0, 1, LINE - DEEP) };
  const uBulge = { value: 0 };
  const uRip = { value: 0 };
  const uSize = { value: new Vector3(7.32, 2.44, 1) };

  // Net panels share one mesh: back, two sides and the roof. aN is the outward direction.
  const nx = high ? 44 : 22;
  const panel = (
    w: number,
    h: number,
    sx: number,
    sy: number,
    m: Matrix4,
    n: [number, number, number],
  ) => {
    const g = new PlaneGeometry(w, h, sx, sy);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    g.applyMatrix4(m);
    const c = g.getAttribute('position').count;
    g.setAttribute('aN', new Float32BufferAttribute(Array.from({ length: c }, () => n).flat(), 3));
    g.deleteAttribute('normal');
    return g;
  };
  // Built one metre wide and high units, then stretched to the goal by uSize.
  const T = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
  const RY = new Matrix4().makeRotationY(Math.PI / 2);
  const RX = new Matrix4().makeRotationX(Math.PI / 2);
  const netGeo = merge([
    panel(7.32, 2.44, nx, 16, T(0, 1.22, -DEEP), [0, 0, -1]),
    panel(DEEP, 2.44, 12, 16, T(-3.66, 1.22, -DEEP / 2).multiply(RY), [-1, 0, 0]),
    panel(DEEP, 2.44, 12, 16, T(3.66, 1.22, -DEEP / 2).multiply(RY), [1, 0, 0]),
    panel(7.32, DEEP, nx, 12, T(0, 2.44, -DEEP / 2).multiply(RX), [0, 1, 0]),
  ]);
  const netMat = shader(
    shared,
    { uHit, uBulge, uRip },
    /* glsl */ `attribute vec3 aN; uniform vec3 uHit; uniform float uBulge, uRip; varying vec2 vUv; varying float vD, vPin;
    void main(){
      vUv = uv; vec3 p = position;
      vPin = smoothstep(0., .5, -p.z);
      // It hangs, so the middle of every panel sags a little and breathes in the wind.
      float sag = sin(clamp(p.y / 2.44, 0., 1.) * PI) * .5 + .5;
      vec3 w0 = (modelMatrix * vec4(p, 1.)).xyz; float d = distance(w0, uHit);
      p += aN * (sag * .06 + sin(uTime * 1.4 + p.x * 1.3 + p.y) * .025) * vPin;
      p.z -= uBulge * exp(-d * d * .75) * vPin;
      p.z -= uRip * cos(d * 5.2 - uTime * 16.) * exp(-d * .55) * .2 * vPin;
      p.x += uRip * sin(d * 4. - uTime * 13.) * exp(-d * .5) * .06 * vPin;
      p.y *= 1. - uCode * .97; p.y += uCode * .02;
      vec4 w = modelMatrix * vec4(p, 1.); vD = distance(cameraPosition, w.xyz);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
    /* glsl */ `varying vec2 vUv; varying float vD, vPin;
    void main(){
      vec2 q = vUv / .125; q = vec2(q.x + q.y, q.x - q.y) * .7071;
      vec2 f = abs(fract(q) - .5), fw = fwidth(q);
      vec2 l = 1. - smoothstep(vec2(.5) - .075 - fw, vec2(.5) - .075 + fw * .5, f);
      float thread = 1. - min(l.x, l.y); thread = clamp(1. - l.x * l.y, 0., 1.);
      float far = clamp(max(fw.x, fw.y) * 1.3, 0., 1.);
      float a = mix(thread, .30, far) * .8;
      a *= 1. - uCode;
      if (a < .01) discard;
      gl_FragColor = vec4(vec3(.82, .88, .9) * (lampSum() * .85 + .04), a); ${FINISH}
    }`,
    { transparent: true, depthWrite: false, side: DoubleSide },
  );

  const frames: { posts: Mesh[]; bar: Mesh; pads: Mesh; stays: Mesh }[] = [];
  const post = new CylinderGeometry(PR, PR, 1, 20).translate(0, 0.5, 0);
  const cross = new CylinderGeometry(PR, PR, 1, 20).rotateZ(Math.PI / 2);
  const stayGeo = merge([
    ...[-1, 1].flatMap((s) => [
      new CylinderGeometry(0.03, 0.03, DEEP, 8)
        .rotateX(Math.PI / 2)
        .translate(s * 3.66, 2.44, -DEEP / 2),
      new CylinderGeometry(0.03, 0.03, 2.44, 8).translate(s * 3.66, 1.22, -DEEP),
      new CylinderGeometry(0.03, 0.03, DEEP, 8)
        .rotateX(Math.PI / 2)
        .translate(s * 3.66, 0.03, -DEEP / 2),
    ]),
    new CylinderGeometry(0.03, 0.03, 7.32, 8).rotateZ(Math.PI / 2).translate(0, 2.44, -DEEP),
  ]);
  for (const end of [-1, 1]) {
    const goal = new Group();
    goal.position.z = end * HALF_L;
    if (end === 1) goal.rotation.y = Math.PI;
    const posts = [-1, 1].map(() => new Mesh(post, paint));
    const bar = new Mesh(cross, paint);
    const pads = new Mesh(
      merge(
        [-1, 1].map((s) =>
          new RoundedBoxGeometry(0.42, 1.9, 0.42, 4, 0.12).translate(s * 2.8, 0.95, 0),
        ),
      ),
      pad,
    );
    const stays = new Mesh(stayGeo, pad);
    const net = new Mesh(netGeo, netMat);
    net.renderOrder = 3;
    goal.add(...posts, bar, pads, stays, net);
    group.add(goal);
    frames.push({ posts, bar, pads, stays });
  }

  // ---- Corner flags ----
  const cloth = new PlaneGeometry(0.62, 0.42, 14, 8).translate(0.31, 1.29, 0);
  const stick = new CylinderGeometry(0.018, 0.022, 1.52, 8).translate(0, 0.76, 0);
  const uv = stick.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, -1);
  const flags = new InstancedMesh(
    merge([cloth, stick]),
    shader(
      shared,
      {},
      /* glsl */ `varying vec2 vUv; varying vec3 vN, vW;
      void main(){
        vUv = uv; vec3 p = position; float k = max(uv.x, 0.), t = uTime * 5. + instanceMatrix[3].x;
        p.z += sin(p.x * 11. - t * 1.7) * .075 * k; p.y -= k * k * .1 + sin(p.x * 7. - t) * .02 * k;
        float dx = cos(p.x * 11. - t * 1.7) * .8 * k;
        vec3 n = normalize(vec3(-dx, 0., 1.));
        p.x += p.y * p.y * .035 * sin(uTime * 1.3);
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vW = w.xyz;
        vN = mat3(modelMatrix) * mat3(instanceMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
      /* glsl */ `varying vec2 vUv; varying vec3 vN, vW;
      void main(){
        vec3 N = normalize(vN); float l = 0., thru = 0.; vec3 V = normalize(cameraPosition - vW);
        for (int i = 0; i < 4; i++) { vec3 L = normalize(uLampPos[i] - vW); float d = dot(N, L); l += uLamp[i] * max(d * sign(dot(N, V)), 0.); thru += uLamp[i] * max(-d * sign(dot(N, V)), 0.); }
        vec3 c = mix(uKitA, uKitB, step(vUv.x, vUv.y) * .92);
        vec3 col = vUv.x < 0. ? vec3(.5) * (l * .6 + .06) : c * (l * .55 + thru * .45 + .05);
        gl_FragColor = vec4(col, 1.); ${FINISH}
      }`,
      { side: DoubleSide },
    ),
    4,
  );
  const m = new Matrix4();
  [
    [34, -HALF_L, 0.5],
    [-34, -HALF_L, 0.9],
    [34, HALF_L, 2.6],
    [-34, HALF_L, 2.2],
  ].forEach(([x, z, a], i) => {
    m.makeRotationY(a).setPosition(x, 0, z);
    m.scale(new Vector3(1.15, 1.15, 1.15));
    flags.setMatrixAt(i, m);
  });
  flags.frustumCulled = false;
  group.add(flags);

  return {
    group,
    uHit,
    uBulge,
    uRip,
    uSize,
    half: 3.66,
    bar: 2.44,
    /** 0 a goal, 1 a set of rugby posts; may overshoot while it grows. */
    code(k: number) {
      this.half = lerp(3.66, 2.8, k);
      this.bar = lerp(2.44, 3, k);
      const tall = lerp(2.44, 15, k);
      for (const f of frames) {
        f.posts.forEach((p, i) => {
          p.position.x = (i ? 1 : -1) * this.half;
          p.scale.y = Math.max(0.1, tall);
        });
        f.bar.position.y = this.bar;
        f.bar.scale.x = this.half * 2;
        f.pads.scale.set(1, clamp(k, 0.001, 1.2), 1);
        f.pads.visible = k > 0.01;
        f.stays.visible = k < 0.35;
        f.stays.scale.y = Math.max(0.001, 1 - k * 2.8);
      }
    },
  };
}
export type Goals = ReturnType<typeof buildGoals>;

export type Outcome = 'goal' | 'post' | 'miss';
type Phase = 'ready' | 'flight' | 'after';

const WALL_Z = -42.2;

export function buildShot(
  shared: Shared,
  high: boolean,
  goals: Goals,
  ball: Ball,
  on: {
    outcome: (o: Outcome) => void;
    clang: () => void;
    kick: () => void;
    aim: (x: number) => void;
  },
) {
  const group = new Group();

  // ---- A wall of training dummies: the opposition is called Complicated ----
  const s = new Shape();
  s.moveTo(-0.24, 0);
  s.lineTo(-0.3, 0.75);
  s.bezierCurveTo(-0.36, 1.2, -0.36, 1.42, -0.2, 1.5);
  s.bezierCurveTo(-0.1, 1.54, -0.1, 1.56, -0.11, 1.62);
  s.bezierCurveTo(-0.2, 1.92, 0.2, 1.92, 0.11, 1.62);
  s.bezierCurveTo(0.1, 1.56, 0.1, 1.54, 0.2, 1.5);
  s.bezierCurveTo(0.36, 1.42, 0.36, 1.2, 0.3, 0.75);
  s.lineTo(0.24, 0);
  const body = new ExtrudeGeometry(s, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    bevelSegments: high ? 4 : 2,
    curveSegments: high ? 14 : 8,
  }).translate(0, 0.16, -0.035);
  const stand: BufferGeometry[] = [
    new BoxGeometry(0.7, 0.05, 0.34).translate(0, 0.03, 0),
    new CylinderGeometry(0.05, 0.05, 0.2, 12).translate(0, 0.12, 0),
  ];
  const COUNT = 4;
  const wallMat = new MeshStandardMaterial({ color: '#31465e', roughness: 0.25 });
  const wall = new InstancedMesh(body, wallMat, COUNT);
  const feet = new InstancedMesh(
    merge(stand),
    new MeshStandardMaterial({ color: '#0f1215', roughness: 0.6 }),
    COUNT,
  );
  const lean = Array.from({ length: COUNT }, () => new Spring(0, 0, 130, 4.2));
  wall.frustumCulled = feet.frustumCulled = false;
  group.add(wall, feet);

  // ---- Aim: a ring on the goal and the flight it predicts ----
  const ring = new Mesh(
    new RingGeometry(0.02, 0.62, 48, 1),
    shader(
      shared,
      { uShow: { value: 0 } },
      /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uShow; varying vec2 vP;
      void main(){
        float r = length(vP), a = atan(vP.y, vP.x) + uTime * .8;
        float o = smoothstep(.035, .0, abs(r - .5)) * step(.25, abs(fract(a / 1.5708) - .5) * 2.);
        o += smoothstep(.03, .0, abs(r - .24)) + smoothstep(.08, .04, r);
        gl_FragColor = vec4(mix(vec3(1.), uKitB, uCode) * o * uShow * 1.9, 1.); ${FINISH}
      }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false },
    ),
  );
  ring.renderOrder = 9;
  const DOTS = 26;
  const dots = new InstancedMesh(
    new SphereGeometry(0.045, 10, 8),
    shader(
      shared,
      { uShow: { value: 0 } },
      /* glsl */ `varying float vI; void main(){ vI = float(gl_InstanceID) / ${DOTS}.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uShow; varying float vI; void main(){ float p = exp(-abs(fract(uTime * .7) * 1.3 - vI) * 9.); gl_FragColor = vec4(mix(vec3(1.), uKitB, uCode) * (.35 + p * 1.4) * uShow, 1.); ${FINISH} }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false },
    ),
    DOTS,
  );
  dots.frustumCulled = false;
  dots.renderOrder = 9;
  group.add(ring, dots);

  const aim = { x: 2.7, y: 1.85 };
  let rugby = false;
  let phase: Phase = 'ready';
  let clock = 0;
  let queued = false;
  let slow = 1;
  let slowLeft = 0;
  let outcome: Outcome | null = null;
  let shots = 0;
  let inNet = false;
  let hitPost = false;
  const pos = SPOT.clone();
  const vel = new Vector3();
  const acc = new Vector3();
  const spinAxis = new Vector3(0, 1, 0);
  let spinRate = 0;
  const way = new Vector3();
  const m = new Matrix4();
  const p = new Vector3();

  const flight = () => (rugby ? 1.75 : 0.98);
  /** Constant spin and gravity make the launch solvable: pick the bend, then the kick that lands it. */
  function solve(tx: number, ty: number, bend: number, dip: number): number {
    const t = flight();
    acc.set(bend, -9.81 - dip, 0);
    vel.set(
      (tx - SPOT.x) / t - 0.5 * acc.x * t,
      (ty - SPOT.y) / t - 0.5 * acc.y * t,
      (LINE - SPOT.z) / t,
    );
    way.copy(vel);
    return t;
  }
  const bendFor = (x: number) => (rugby ? 2.2 : x > 0 ? -8.5 : 8.5);
  function preview(): void {
    const t = solve(aim.x, aim.y, bendFor(aim.x), rugby ? 0 : 5.5);
    for (let i = 0; i < DOTS; i++) {
      const q = ((i + 1.4) / (DOTS + 1)) * t;
      p.copy(SPOT)
        .addScaledVector(vel, q)
        .addScaledVector(acc, 0.5 * q * q);
      dots.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
    }
    dots.instanceMatrix.needsUpdate = true;
    ring.position.set(aim.x, aim.y, LINE + 0.05);
  }
  function reset(): void {
    phase = 'ready';
    outcome = null;
    clock = 0;
    inNet = hitPost = false;
    slow = 1;
    slowLeft = 0;
    pos.copy(SPOT);
    ball.mesh.quaternion.identity();
    spinRate = 0;
    preview();
  }
  function launch(): void {
    phase = 'flight';
    clock = 0;
    outcome = null;
    shots++;
    pos.copy(SPOT);
    // Nobody hits it quite where they meant to.
    const miss = 0.16;
    const tx = aim.x + (Math.random() - 0.5) * 2 * miss;
    const ty = aim.y + (Math.random() - 0.5) * 2 * miss;
    solve(
      tx,
      Math.max(0.35, ty),
      bendFor(aim.x) * (0.85 + Math.random() * 0.4),
      rugby ? 0 : 5 + Math.random() * 1.5,
    );
    if (rugby) {
      spinAxis.set(-1, 0, 0);
      spinRate = 17;
    } else {
      spinAxis.set(0.25, -Math.sign(acc.x), 0).normalize();
      spinRate = 34;
    }
    lean.forEach((l) => (l.v += 1.5 + Math.random() * 2.5));
    on.kick();
  }
  function decide(o: Outcome): void {
    if (outcome) return;
    outcome = o;
    on.outcome(o);
  }

  function collide(cx: number, cy: number, dx: number, dy: number, dz: number): void {
    const d = Math.hypot(dx, dy, dz);
    const r = PR + BALL_R;
    if (d >= r || d === 0) return;
    const n = p.set(dx / d, dy / d, dz / d);
    const vn = vel.dot(n);
    if (vn < 0) {
      vel.addScaledVector(n, -1.62 * vn);
      acc.x = 0;
      acc.y = -9.81;
      spinRate *= 0.5;
      if (!hitPost) on.clang();
      hitPost = true;
    }
    pos.set(cx + n.x * r * (dx ? 1 : 0), dy ? cy + n.y * r : pos.y, LINE + n.z * r);
  }

  function integrate(dt: number): void {
    const before = pos.z;
    vel.addScaledVector(acc, dt);
    pos.addScaledVector(vel, dt);
    const { half, bar } = goals;
    if (Math.abs(pos.z - LINE) < 0.5) {
      const top = rugby ? 15 : bar;
      for (const side of [-1, 1])
        if (pos.y < top + PR) collide(side * half, 0, pos.x - side * half, 0, pos.z - LINE);
      if (Math.abs(pos.x) < half) collide(pos.x, bar, 0, pos.y - bar, pos.z - LINE);
    }
    if (before > LINE && pos.z <= LINE) {
      const between = Math.abs(pos.x) < half;
      if (rugby ? between && pos.y > bar : between && pos.y < bar) {
        inNet = !rugby;
        slowLeft = 0.42;
        decide('goal');
      } else decide(hitPost ? 'post' : 'miss');
    }
    if (hitPost && !outcome && vel.z > 0) decide('post');
    if (inNet) {
      // The net pushes back harder the further it is stretched; its bulge is the ball's own depth.
      const pen = LINE - DEEP + BALL_R - pos.z;
      if (pen > 0) {
        if (goals.uBulge.value < 0.02) {
          goals.uHit.value.set(pos.x, pos.y, LINE - DEEP);
          goals.uRip.value = 1;
        }
        vel.z += (pen * 340 - vel.z * 7) * dt;
        vel.x *= 1 - 6 * dt;
        vel.y *= 1 - 5 * dt;
        acc.x = 0;
      }
      const lim = half - BALL_R - 0.05;
      if (Math.abs(pos.x) > lim) {
        pos.x = Math.sign(pos.x) * lim;
        vel.x *= -0.2;
      }
      if (pos.y > bar - BALL_R && pos.z < LINE - 0.2) {
        pos.y = bar - BALL_R;
        vel.y *= -0.2;
      }
    }
    if (pos.y < BALL_R) {
      pos.y = BALL_R;
      if (vel.y < 0) vel.y *= -0.48;
      vel.x *= 0.86;
      vel.z *= 0.86;
      if (Math.abs(vel.y) < 0.4) vel.y = 0;
    }
    // Boards behind the goal.
    if (!inNet && pos.z < -57.5 && pos.y < 1.4) {
      pos.z = -57.5;
      vel.z *= -0.4;
    }
    if (pos.z < -74) vel.multiplyScalar(0.9);
  }

  function setWall(dt: number, sink: number): void {
    for (let i = 0; i < COUNT; i++) {
      const x = -2.55 + i * 0.86;
      const l = lean[i];
      if (phase === 'flight' && Math.abs(pos.z - WALL_Z) < 0.4 && Math.abs(pos.x - x) < 0.7)
        l.v -= dt * 60;
      l.step(dt);
      m.makeRotationX(l.x * 0.09).setPosition(x, -sink * 2.3, WALL_Z + (i % 2) * 0.05);
      wall.setMatrixAt(i, m);
      feet.setMatrixAt(i, m.makeTranslation(x, -sink * 2.3, WALL_Z + (i % 2) * 0.05));
    }
    wall.instanceMatrix.needsUpdate = feet.instanceMatrix.needsUpdate = true;
    wall.visible = feet.visible = sink < 0.98;
  }
  preview();

  return {
    group,
    pos,
    aim,
    get phase() {
      return phase;
    },
    get shots() {
      return shots;
    },
    get slow() {
      return slow;
    },
    casters: (
      out: { set(x: number, y: number, z: number, w: number): void }[],
      near: number,
      sink: number,
    ) => {
      for (let i = 0; i < COUNT; i++)
        out[i]?.set(-2.55 + i * 0.86, WALL_Z, near > 0.02 ? 0.3 * (1 - sink) : 0, 1.95);
    },
    setCode(r: boolean) {
      if (r === rugby) return;
      rugby = r;
      aim.y = r ? 6 : 1.85;
      aim.x = clamp(aim.x, -4, 4);
      reset();
    },
    aimBy(dx: number, dy: number) {
      this.aimAt(aim.x + dx, aim.y + dy);
      on.aim(aim.x);
    },
    aimAt(x: number, y: number) {
      aim.x = clamp(x, -4.3, 4.3);
      aim.y = clamp(y, rugby ? 3.3 : 0.45, rugby ? 9 : 2.9);
      if (phase === 'ready') preview();
    },
    shoot() {
      if (phase === 'ready') launch();
      else if (outcome) queued = true;
    },
    reset,
    step(dt: number, near: number, code: number) {
      group.visible = near > 0.01;
      goals.uRip.value *= Math.exp(-dt * 2.1);
      const show = near * (phase === 'ready' ? 1 : 0);
      ring.material.uniforms.uShow.value = lerp(ring.material.uniforms.uShow.value, show, 0.18);
      (dots.material as typeof ring.material).uniforms.uShow.value =
        ring.material.uniforms.uShow.value;
      ring.scale.setScalar(1 + (1 - ring.material.uniforms.uShow.value) * 0.6);
      if (group.visible) setWall(dt, clamp(code));
      if (phase === 'ready') {
        goals.uBulge.value *= Math.exp(-dt * 6);
        return;
      }
      // Slow motion as it crosses the line, then let it go.
      const wantSlow = slowLeft > 0;
      if (wantSlow) slowLeft -= dt;
      slow = lerp(slow, wantSlow ? 0.22 : 1, 1 - Math.exp(-dt * (wantSlow ? 26 : 5)));
      const step = dt * slow;
      const n = Math.max(1, Math.ceil(step / 0.004));
      for (let i = 0; i < n; i++) integrate(step / n);
      if (inNet) {
        const pen = Math.max(0, LINE - DEEP + BALL_R - pos.z);
        goals.uBulge.value = Math.max(pen * 1.15, goals.uBulge.value * Math.exp(-dt * 5));
      }
      spinRate *= Math.exp(-step * (outcome ? 1.6 : 0.1));
      ball.spin(spinAxis, spinRate * step);
      ball.mesh.position.copy(pos);
      clock += dt;
      if (phase === 'flight' && !outcome && clock > 3.5) decide(hitPost ? 'post' : 'miss');
      if (outcome && phase === 'flight') {
        phase = 'after';
        clock = 0;
      }
      if (phase === 'after' && ((queued && clock > 0.7) || clock > 5.2)) {
        const again = queued;
        queued = false;
        reset();
        if (again) launch();
      }
    },
    /** The way the ball leaves the cannon. */
    way,
  };
}
