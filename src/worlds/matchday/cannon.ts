// You, as a cannon: the gun at the bottom of the picture, the footballs it fires, and the target
// hanging in front of each project. Our own field gun in the kit colours, not a club's badge.
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type PerspectiveCamera,
} from 'three';
import { clamp, damp, lerp, rng } from '../kit';
import { BALL_R } from './ball';
import { FINISH, merge, shader, Spring, type Shared } from './common';

const PIVOT = new Vector3(0, 1.02, -0.05);
const MUZZLE = 1.72;
const WHEEL_R = 0.66;
const GRAVITY = 15;

export interface Target {
  at: Vector3;
  /** Metres from the middle that still count as a hit. */
  r: number;
}

function barrelParts() {
  const turn = (points: [number, number][], segments = 40) =>
    new LatheGeometry(
      points.map(([r, y]) => new Vector2(r, y)),
      segments,
    ).rotateX(-Math.PI / 2);
  const iron = turn([
    [0, -0.86],
    [0.075, -0.84],
    [0.1, -0.77],
    [0.07, -0.69],
    [0.06, -0.65],
    [0.2, -0.61],
    [0.31, -0.54],
    [0.345, -0.44],
    [0.33, 0.1],
    [0.285, 0.5],
    [0.255, 1.36],
    [0.265, 1.5],
    [0.315, 1.6],
    [0.32, 1.68],
    [0.29, MUZZLE],
    [0.215, MUZZLE],
    [0.2, 1.6],
    [0.2, 0.6],
    [0, 0.6],
  ]);
  const ring = (r: number, y: number, tube = 0.026) =>
    new TorusGeometry(r, tube, 10, 44).translate(0, 0, -y);
  const gold = merge([
    ring(0.345, -0.46, 0.032),
    ring(0.335, 0.06),
    ring(0.29, 0.46),
    ring(0.265, 1.32),
    ring(0.32, 1.63, 0.03),
  ]);
  const band = (r0: number, r1: number, y0: number, y1: number) =>
    new CylinderGeometry(r1, r0, y1 - y0, 44, 1, true)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, -(y0 + y1) / 2);
  return {
    iron,
    gold,
    kit: merge([band(0.336, 0.292, 0.1, 0.44), band(0.267, 0.263, 1.08, 1.29)]),
    white: band(0.281, 0.27, 0.72, 1.04),
  };
}

function wheel(): { rim: BufferGeometry; spokes: BufferGeometry } {
  const spokes: BufferGeometry[] = [
    new CylinderGeometry(0.13, 0.13, 0.17, 24).rotateZ(Math.PI / 2),
  ];
  for (let i = 0; i < 12; i++)
    spokes.push(
      new CylinderGeometry(0.026, 0.036, WHEEL_R - 0.1, 8)
        .translate(0, (WHEEL_R - 0.1) / 2 + 0.05, 0)
        .rotateX((i / 12) * Math.PI * 2),
    );
  spokes.push(new TorusGeometry(WHEEL_R - 0.055, 0.045, 10, 56).rotateY(Math.PI / 2));
  return {
    rim: merge([
      new TorusGeometry(WHEEL_R, 0.03, 8, 56).rotateY(Math.PI / 2).scale(2, 1, 1),
      new CylinderGeometry(0.055, 0.055, 0.24, 16).rotateZ(Math.PI / 2),
    ]),
    spokes: merge(spokes),
  };
}

function carriage(): { kit: BufferGeometry; iron: BufferGeometry } {
  const cheek = (x: number) =>
    merge([
      new BoxGeometry(0.1, 0.34, 1.05).translate(x, 0.83, 0.12),
      new BoxGeometry(0.1, 0.24, 1.5).rotateX(0.42).translate(x * 0.8, 0.47, 1.1),
    ]);
  return {
    kit: merge([cheek(-0.42), cheek(0.42), new BoxGeometry(0.78, 0.1, 0.5).translate(0, 0.6, 0.3)]),
    iron: merge([
      new CylinderGeometry(0.055, 0.055, 1.62, 14).rotateZ(Math.PI / 2).translate(0, WHEEL_R, 0),
      new CylinderGeometry(0.075, 0.075, 0.98, 16)
        .rotateZ(Math.PI / 2)
        .translate(0, PIVOT.y, PIVOT.z),
      new BoxGeometry(0.8, 0.13, 0.13).translate(0, 0.2, 1.76),
      new TorusGeometry(0.1, 0.028, 8, 20).translate(0, 0.2, 1.88),
    ]),
  };
}

/** A cloud of small cards: soft smoke at the muzzle, or kit-coloured scraps where a ball lands. */
function buildPuff(shared: Shared, count: number, seed: number, scraps: boolean) {
  const g = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  const r = rng(seed);
  g.setAttribute(
    'aSeed',
    new InstancedBufferAttribute(
      new Float32Array(count * 4).map(() => r()),
      4,
    ),
  );
  g.instanceCount = count;
  const u = {
    uAge: { value: 9 },
    uAt: { value: new Vector3() },
    uDir: { value: new Vector3(0, 1, 0) },
    uSize: { value: 1 },
  };
  const mesh = new Mesh(
    g,
    shader(
      shared,
      u,
      /* glsl */ `attribute vec4 aSeed; uniform float uAge, uSize; uniform vec3 uAt, uDir;
      varying vec2 vUv; varying vec4 vC;
      void main(){
        vec3 way = normalize(aSeed.xyz - .5);
        float t = uAge, slow = (1. - exp(-t * 3.4)) / 3.4;
        ${
          scraps
            ? `vec3 v = uDir * (2. + 5. * aSeed.w) + way * 6.;
        vec3 p = uAt + uSize * (v * slow + vec3(0., -1.6 * t * t, 0.));
        float a = t * (5. + 7. * aSeed.w) + aSeed.x * 6.;
        vec2 q = position.xy * vec2(.11, .11 * cos(a)) * uSize * step(t, 1.5) * (1. - smoothstep(.8, 1.5, t));
        q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
        vC = vec4((aSeed.y < .55 ? uKitA * 1.7 : uKitB) * (.35 + .75 * lampSum()), 1.);`
            : `vec3 v = uDir * (1. + 9. * aSeed.w * aSeed.w) + way * 1.1;
        vec3 p = uAt + v * slow + vec3(0., .22 * t, 0.);
        float grow = .1 + .5 * smoothstep(0., .9, t);
        vec2 q = position.xy * grow * (.6 + .8 * aSeed.z);
        vC = vec4(mix(vec3(1.6, .8, .3), vec3(.5, .54, .57), smoothstep(0., .1, t)) * (.3 + .7 * lampSum()), .32 * (1. - smoothstep(.15, 1.3, t)));`
        }
        vUv = position.xy;
        vec4 c = viewMatrix * vec4(p, 1.); c.xy += q;
        gl_Position = projectionMatrix * c;
      }`,
      /* glsl */ `varying vec2 vUv; varying vec4 vC;
      void main(){ gl_FragColor = vec4(vC.rgb, vC.a${scraps ? '' : ' * smoothstep(1., .1, length(vUv))'}); ${FINISH} }`,
      { transparent: true, depthWrite: false, side: DoubleSide },
    ),
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 10;
  return {
    mesh,
    at: u.uAt.value,
    fire(at: Vector3, dir: Vector3, size = 1) {
      u.uAt.value.copy(at);
      u.uDir.value.copy(dir);
      u.uSize.value = size;
      u.uAge.value = 0;
      mesh.visible = true;
    },
    step(dt: number) {
      u.uAge.value += dt;
      if (u.uAge.value > 1.6) mesh.visible = false;
    },
  };
}

interface Round {
  mesh: Mesh;
  from: Vector3;
  to: Vector3;
  vel: Vector3;
  spin: Vector3;
  t: number;
  time: number;
  state: 'idle' | 'flying' | 'loose';
  onLand: (() => void) | null;
}

export function buildCannon(shared: Shared, high: boolean, football: Mesh, reduced: boolean) {
  const group = new Group();
  const gun = new Group();
  const turret = new Group();
  const barrel = new Group();
  barrel.position.copy(PIVOT);
  turret.add(barrel);
  gun.add(turret);
  group.add(gun);

  const kit = new MeshStandardMaterial({ roughness: 0.32, metalness: 0.1 });
  const white = new MeshStandardMaterial({ color: '#f1efe9', roughness: 0.42 });
  const iron = new MeshStandardMaterial({ color: '#2b3036', roughness: 0.36, metalness: 0.85 });
  const gold = new MeshStandardMaterial({ color: '#d9a441', roughness: 0.25, metalness: 1 });

  const b = barrelParts();
  const kick = new Group();
  kick.add(
    new Mesh(b.iron, iron),
    new Mesh(b.gold, gold),
    new Mesh(b.kit, kit),
    new Mesh(b.white, white),
  );
  barrel.add(kick);
  const c = carriage();
  turret.add(new Mesh(c.kit, kit), new Mesh(c.iron, iron));
  const w = wheel();
  const wheels = [-0.72, 0.72].map((x) => {
    const one = new Group();
    one.add(new Mesh(w.rim, iron), new Mesh(w.spokes, white));
    one.position.set(x, WHEEL_R, 0);
    turret.add(one);
    return one;
  });

  // A hanging deck for the shots taken from high above the pitch.
  const deck = new Group();
  const cable = (x: number, z: number) =>
    new CylinderGeometry(0.006, 0.006, 30, 6).translate(x, 15, z);
  deck.add(
    new Mesh(
      merge([
        new BoxGeometry(2.3, 0.1, 3.4).translate(0, -0.06, 0.5),
        cable(-1.1, -1.1),
        cable(1.1, -1.1),
        cable(-1.1, 2.1),
        cable(1.1, 2.1),
      ]),
      iron,
    ),
  );
  gun.add(deck);

  // ---- Footballs ----
  const rounds: Round[] = Array.from({ length: high ? 6 : 3 }, () => {
    const mesh = football.clone();
    mesh.visible = false;
    group.add(mesh);
    return {
      mesh,
      from: new Vector3(),
      to: new Vector3(),
      vel: new Vector3(),
      spin: new Vector3(1, 0, 0),
      t: 0,
      time: 1,
      state: 'idle',
      onLand: null,
    };
  });
  const smoke = buildPuff(shared, high ? 46 : 22, 5, false);
  const scraps = buildPuff(shared, high ? 110 : 50, 9, true);
  // A streak of small lights behind the last ball.
  const STREAK = 16;
  const streak = Array.from({ length: STREAK }, () => new Vector3());
  const uStreak = { value: streak };
  const uGlow = { value: 0 };
  const tailGeo = new InstancedBufferGeometry();
  const dot = new SphereGeometry(1, 8, 6);
  tailGeo.index = dot.index;
  tailGeo.setAttribute('position', dot.getAttribute('position'));
  tailGeo.instanceCount = STREAK;
  const tail = new Mesh(
    tailGeo,
    shader(
      shared,
      { uStreak, uGlow },
      /* glsl */ `uniform vec3 uStreak[${STREAK}]; varying float vK;
      void main(){
        vK = 1. - float(gl_InstanceID) / ${STREAK}.; vec3 o = uStreak[gl_InstanceID];
        float s = max(.07, distance(o, cameraPosition) * .0042) * vK;
        gl_Position = projectionMatrix * viewMatrix * vec4(o + position * s, 1.);
      }`,
      /* glsl */ `uniform float uGlow; varying float vK;
      void main(){ gl_FragColor = vec4(mix(uKitA * 1.8, vec3(1.), vK * .7), vK * .75 * uGlow); ${FINISH} }`,
      { transparent: true, depthWrite: false },
    ),
  );
  tail.frustumCulled = false;
  tail.renderOrder = 9;
  group.add(smoke.mesh, scraps.mesh, tail);

  // ---- The target ----
  const uShow = { value: 0 };
  const ring = new Mesh(
    new PlaneGeometry(2, 2),
    shader(
      shared,
      { uShow },
      /* glsl */ `varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uShow; varying vec2 vUv;
      float band(float d, float at, float wide, float aa){ return 1. - smoothstep(wide - aa, wide + aa, abs(d - at)); }
      void main(){
        float d = length(vUv), aa = fwidth(d);
        float beat = fract(uTime * .55);
        float white = max(band(d, .72, .035, aa), band(d, .1, .1, aa));
        float red = max(band(d, .62, .065, aa), band(d, .27, .045, aa));
        float ripple = band(d, .76 + beat * .2, .008, aa) * (1. - beat);
        float a = max(max(white, red), ripple);
        vec3 c = mix(uKitA * 2.1, vec3(1.), step(red, max(white, ripple)));
        gl_FragColor = vec4(c, a * .92 * uShow); ${FINISH}
      }`,
      { transparent: true, depthWrite: false, depthTest: false },
    ),
  );
  ring.renderOrder = 12;
  group.add(ring);

  const recoil = new Spring(0, 0, 150, 13);
  const aim = new Vector3(0, 2, -20);
  const local = new Vector3();
  const dir = new Vector3();
  const from = new Vector3();
  const side = new Vector3();
  const inverse = new Matrix4();
  const tint = new Color();
  let yaw = 0;
  let pitch = 0.1;
  let last: Round | null = null;
  let next = 0;

  const muzzle = (out: Vector3) => barrel.localToWorld(out.set(0, 0, -MUZZLE));
  function point(dt: number): void {
    gun.updateMatrixWorld();
    local.copy(aim).applyMatrix4(inverse.copy(gun.matrixWorld).invert()).sub(PIVOT);
    const wantYaw = clamp(Math.atan2(-local.x, -local.z), -1.1, 1.1);
    const wantPitch = clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.5, 1);
    yaw = dt ? damp(yaw, wantYaw, 9, dt) : wantYaw;
    pitch = dt ? damp(pitch, wantPitch, 9, dt) : wantPitch;
    wheels[0].rotation.x = -yaw * 0.9;
    wheels[1].rotation.x = yaw * 0.9;
    turret.rotation.y = yaw;
    barrel.rotation.x = pitch;
  }

  return {
    group,
    gun,
    deck,
    /** Where the barrel points, in the world. */
    aim,
    get busy() {
      return rounds.some((x) => x.state === 'flying');
    },
    /** The bang without the ball, for the free kick at the end. */
    bang(at: Vector3) {
      aim.copy(at);
      point(0);
      if (reduced) return;
      gun.updateMatrixWorld();
      muzzle(from);
      smoke.fire(from, dir.subVectors(at, from).normalize());
      recoil.v += 7;
    },
    /** Sends a ball at `to`. `onHit` runs when it lands on something worth hitting. */
    fire(to: Vector3, onHit: (() => void) | null) {
      this.bang(to);
      muzzle(from);
      const one = rounds[next];
      next = (next + 1) % rounds.length;
      // A ball still on its way when its turn comes round again counts as landed.
      if (one.state === 'flying') one.onLand?.();
      one.from.copy(from);
      one.to.copy(to);
      one.t = 0;
      one.time = reduced ? 0 : clamp(from.distanceTo(to) / 62, 0.32, 1.15);
      one.onLand = onHit;
      one.state = 'flying';
      one.mesh.visible = true;
      one.mesh.position.copy(from);
      one.spin.set(Math.random() - 0.2, Math.random() - 0.5, 0.2).normalize();
      streak.forEach((s) => s.copy(from));
      last = one;
    },
    step(dt: number, camera: PerspectiveCamera, target: Target | null, show: number) {
      kit.color.copy(tint.copy(shared.uKitA.value));
      point(dt);
      kick.position.z = Math.max(0, recoil.step(dt)) * 0.9;
      // The gun moves with the camera, so its smoke does too.
      smoke.at.copy(muzzle(from));
      smoke.step(dt);
      scraps.step(dt);

      uShow.value = damp(uShow.value, target ? show : 0, 8, dt);
      ring.visible = uShow.value > 0.01;
      if (target) {
        ring.position.copy(target.at);
        ring.scale.setScalar(target.r * lerp(1.5, 1, uShow.value));
      }
      ring.quaternion.copy(camera.quaternion);

      for (const x of rounds) {
        if (x.state === 'idle') continue;
        const p = x.mesh.position;
        x.t += dt;
        if (x.state === 'flying') {
          const k = x.time ? clamp(x.t / x.time) : 1;
          const lift = x.from.distanceTo(x.to) * 0.05;
          p.lerpVectors(x.from, x.to, k);
          p.y += 4 * k * (1 - k) * lift;
          if (k >= 1) {
            const away = camera.position.distanceTo(p);
            x.state = 'loose';
            x.t = 0;
            dir.subVectors(camera.position, p).normalize();
            if (x.onLand) {
              if (!reduced) scraps.fire(p, dir, clamp(away * 0.05, 0.6, 3.4));
              // Off the target and back towards you.
              side.set(-dir.z, 0, dir.x).multiplyScalar((Math.random() - 0.5) * 9);
              x.vel.copy(dir).multiplyScalar(7).add(side);
              x.vel.y += 5;
              x.onLand();
              x.onLand = null;
            } else {
              // Nothing there: it carries on.
              x.vel.subVectors(x.to, x.from).multiplyScalar(0.7 / Math.max(x.time, 0.3));
            }
          }
        } else {
          x.vel.y -= GRAVITY * dt;
          p.addScaledVector(x.vel, dt);
          if (p.y < BALL_R && x.vel.y < 0) {
            p.y = BALL_R;
            x.vel.y *= -0.55;
            x.vel.x *= 0.8;
            x.vel.z *= 0.8;
          }
          if (x.t > 2.6 || reduced) {
            x.state = 'idle';
            x.mesh.visible = false;
          }
        }
        // Drawn a little larger far away, so a shot can be followed all the way in.
        const far = camera.position.distanceTo(p);
        const fade = x.state === 'loose' ? clamp((2.6 - x.t) * 3) : 1;
        x.mesh.scale.setScalar(Math.max(BALL_R * 1.15, far * 0.0095) * Math.max(fade, 0.001));
        x.mesh.rotateOnWorldAxis(x.spin, dt * 11);
      }
      const flying = last?.state === 'flying';
      uGlow.value = reduced ? 0 : damp(uGlow.value, flying ? 1 : 0, flying ? 30 : 5, dt);
      tail.visible = uGlow.value > 0.02;
      if (last && flying) {
        for (let i = STREAK - 1; i > 0; i--) streak[i].lerp(streak[i - 1], 0.6);
        streak[0].copy(last.mesh.position);
      }
    },
  };
}
