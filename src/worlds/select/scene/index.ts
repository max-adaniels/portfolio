// The space the marbles hang in: camera, browsing, and the fall through the glass.
//
// Everything about the journey is one number, `u`: 0 is the overview, 1 is hanging inside a world
// waiting for the page, 2 is through its portal with the page filling the screen. Opening the
// dialog plays it backwards from 2, so you find out the page was inside a marble all along.
import {
  Color,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  Sphere,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Fog,
} from 'three';
import { breathe, clamp, damp, disposeTree, lerp, smoothstep } from '../../kit';
import { WORLD_IDS, type WorldId } from '../../registry';
import { MOODS } from '../palette';
import { coast, coastShapes } from './coast';
import type { Marble } from './marble';
import { office, officeShapes } from './office';
import { page } from './page';
import { room, roomShapes } from './room';
import { backdropMaterial, holeMaterials } from './shaders';
import { stadium, stadiumShapes } from './stadium';

const BUILD = [office, coast, stadium, room, page];
const COUNT = WORLD_IDS.length;

/** Works out the models ahead of time, a piece at a time, while the visitor is still aiming. */
export async function prepare(): Promise<void> {
  for (const shape of [...officeShapes, ...coastShapes, ...stadiumShapes, ...roomShapes]) {
    shape();
    await breathe();
  }
}

const FOV = 32;
const FOV_IN = 64;
/** How wide the hole is when it has left the screen, in half screen heights. */
const WIDE = 3.4;

export interface Stage {
  focus(id: WorldId): void;
  /** Pulls back out of a world to the overview, from a hole `size` screen-heights across. */
  intro(id: WorldId, size: number): Promise<void>;
  /** Falls into a world and hangs there. Resolves once the camera is through the glass. */
  dive(id: WorldId): Promise<void>;
  /** Drops through the portal; the page shows through the hole. */
  release(): Promise<void>;
  /** Straight back into a world in one go. */
  plunge(id: WorldId): Promise<void>;
  dispose(): void;
}

export interface StageOptions {
  canvas: HTMLCanvasElement;
  world: WorldId;
  force: boolean;
  /** The visitor turned to another marble by dragging or tapping it. */
  onFocus(id: WorldId): void;
  /** The visitor tapped the marble in front. */
  onEnter(): void;
  onLost(): void;
  signal: AbortSignal;
}

const wrap = (v: number) => {
  const k = ((v % COUNT) + COUNT) % COUNT;
  return k > COUNT / 2 ? k - COUNT : k;
};
export async function createStage(o: StageOptions): Promise<Stage> {
  const { canvas } = o;
  // Asked for here, not by three, so a device that says no does so without console errors.
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: !o.force,
  });
  if (!context) throw new Error('WebGL is not available');
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const abort = new AbortController();
  const { signal } = abort;
  const marbles: Marble[] = [];
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  let ratio = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
  let raf = 0;
  let dead = false;

  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  // Asking for shader logs makes the browser stop and wait for the compiler.
  renderer.debug.checkShaderErrors = false;
  renderer.localClippingEnabled = true;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const flat = new PlaneGeometry(2, 2);
  const back = new Scene();
  const backdrop = backdropMaterial();
  const screenQuad = (m: Mesh) => {
    m.frustumCulled = false;
    return m;
  };
  back.add(screenQuad(new Mesh(flat, backdrop)));
  const front = new Scene();
  const hole = holeMaterials();
  front.add(screenQuad(new Mesh(flat, hole.rim)));
  front.add(screenQuad(new Mesh(flat, hole.cut)));
  front.children[1].renderOrder = 1;

  function dispose(): void {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    abort.abort();
    for (const m of marbles) {
      disposeTree(m.scene);
    }
    disposeTree(back);
    disposeTree(front);
    renderer.dispose();
    renderer.forceContextLoss();
  }
  // Closing while still loading must not leave a context behind.
  const check = () => {
    if (o.signal.aborted) {
      dispose();
      throw new DOMException('Closed', 'AbortError');
    }
  };

  const camera = new PerspectiveCamera(FOV, 1, 0.012, 40);
  /**
   * Firefox compiles shaders one after another and makes the page wait for the lot. There, asking
   * for them mesh by mesh splits one long freeze into many short ones.
   */
  const alongside = context.getExtension('KHR_parallel_shader_compile') !== null;
  const asked = new Set<unknown>();
  async function settle(): Promise<void> {
    for (const { program } of renderer.info.programs ?? []) {
      if (asked.has(program)) continue;
      asked.add(program);
      context!.getProgramParameter(program as WebGLProgram, WebGL2RenderingContext.LINK_STATUS);
      await breathe();
      check();
    }
  }
  async function compile(scene: Scene): Promise<void> {
    if (alongside) return void (await renderer.compileAsync(scene, camera));
    const meshes: Mesh[] = [];
    scene.traverse((q) => 'material' in q && meshes.push(q as Mesh));
    for (const mesh of meshes) {
      renderer.compile(mesh, camera, scene);
      await settle();
    }
  }
  try {
    // The current world first: the opening move starts inside it.
    const order = WORLD_IDS.map((_, i) => i).sort(
      (a, b) =>
        Math.abs(wrap(a - WORLD_IDS.indexOf(o.world))) -
        Math.abs(wrap(b - WORLD_IDS.indexOf(o.world))),
    );
    // Where it can, the browser compiles shaders while the next marble is being built.
    const compiling: Promise<void>[] = [];
    for (const q of [back, front]) {
      compiling.push(compile(q));
      if (!alongside) await compiling.at(-1);
    }
    for (const i of order) {
      marbles[i] = BUILD[i]();
      if (marbles[i].shadow) marbles[i].shadow!.shadow.autoUpdate = false;
      compiling.push(compile(marbles[i].scene));
      if (!alongside) await compiling.at(-1);
      await breathe();
      check();
    }
    await Promise.all(compiling);
    check();
    // Warm up one at a time: models, textures and shadow maps go to the graphics card now.
    for (const i of order) {
      const lamp = marbles[i].shadow;
      if (lamp) lamp.shadow.needsUpdate = true;
      renderer.render(marbles[i].scene, camera);
      if (!alongside) await settle();
      await breathe();
      check();
    }
  } catch (e) {
    dispose();
    throw e;
  }

  // ---- Layout ----
  let width = 1;
  let height = 1;
  let aspect = 1;
  let distance = 6;
  let sideX = 2.9;
  let lift = 0;
  let tall = false;
  const overview = new Vector3();
  function resize(): void {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    aspect = width / height;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const tan = Math.tan((FOV * Math.PI) / 360);
    tall = aspect < 0.8;
    const short = height < 560;
    distance = Math.max(1 / ((short ? 0.58 : 0.565) * tan), 1 / (0.84 * aspect * tan));
    lift = tall ? 0.2 : short ? 0.1 : 0.2;
    overview.set(0, distance * 0.225, distance * 0.974);
    const half = (distance + 2) * tan * aspect;
    sideX = clamp(half * 0.78, 1.75, 3.5);
    backdrop.uniforms.uAspect.value = hole.uniforms.uAspect.value = aspect;
    backdrop.uniforms.uSize.value = 1 / (distance * tan);
  }

  // ---- State ----
  let index = WORLD_IDS.indexOf(o.world);
  /** Position round the ring, unwrapped so it always turns the short way. */
  let ring = index;
  let ringTarget = index;
  let ringSpeed = 0;
  let u = 0;
  type Mode = 'browse' | 'intro' | 'dive' | 'hold' | 'release' | 'plunge';
  let mode: Mode = 'browse';
  let clock = 0;
  let from = 0;
  let done: (() => void) | null = null;
  let crossed: (() => void) | null = null;
  /** Something was asked for before the opening move finished. */
  let hurry = false;
  /** Where the opening move started; the picture is lifted there to line up with the rim. */
  let opensAt = 0;
  let ripple = 1;
  let wasInside = false;
  let time = 3;
  let travel = 0;
  let rush = 0;
  const yaw = Array<number>(COUNT).fill(0);
  const yawSpeed = Array<number>(COUNT).fill(0);
  const pointer = new Vector2();
  const look = new Vector2();

  const mood = {
    top: new Color(MOODS[o.world].top),
    bottom: new Color(MOODS[o.world].bottom),
    glow: new Color(MOODS[o.world].glow),
    stars: MOODS[o.world].stars,
    grid: MOODS[o.world].grid,
  };
  const target = new Color();

  function setIndex(i: number): void {
    index = i;
    ringTarget = ring + wrap(i - ring);
    hole.uniforms.uEdge.value = hole.edgeIndex(marbles[i].edge);
    hole.uniforms.uColor.value.set(MOODS[WORLD_IDS[i]].rim);
  }

  // ---- Camera path ----
  const P = new Vector3();
  const L = new Vector3();
  const origin = new Vector3();
  const tmp = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  function spline(pts: Vector3[], t: number, out: Vector3): Vector3 {
    const n = pts.length - 1;
    const i = Math.min(Math.floor(t * n), n - 1);
    const k = t * n - i;
    tmp[1].copy(pts[i]);
    tmp[2].copy(pts[i + 1]);
    tmp[0].copy(i > 0 ? pts[i - 1] : pts[0]);
    tmp[3].copy(i + 2 <= n ? pts[i + 2] : pts[n]);
    const k2 = k * k;
    const k3 = k2 * k;
    return out
      .copy(tmp[1])
      .multiplyScalar(2)
      .addScaledVector(tmp[2].clone().sub(tmp[0]), k)
      .addScaledVector(
        tmp[0]
          .clone()
          .multiplyScalar(2)
          .addScaledVector(tmp[1], -5)
          .addScaledVector(tmp[2], 4)
          .sub(tmp[3]),
        k2,
      )
      .addScaledVector(
        tmp[1].clone().multiplyScalar(3).sub(tmp[0]).addScaledVector(tmp[2], -3).add(tmp[3]),
        k3,
      )
      .multiplyScalar(0.5);
  }

  /** Puts the camera at `u` and returns how far the page's hole has opened. */
  function pose(): number {
    const m = marbles[index];
    const a = clamp(u);
    spline([overview, ...m.path], a, P);
    spline([origin, ...m.looks], a, L);
    camera.fov = lerp(FOV, FOV_IN, smoothstep(0.42, 0.95, a));
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    let r = 0;
    // Drifting while it waits: a slow figure of eight, never still.
    const sway = smoothstep(0.6, 1, a) * (1 - smoothstep(1, 1.5, u));
    P.x += Math.sin(time * 0.8) * 0.035 * sway;
    P.y += Math.sin(time * 1.6) * 0.012 * sway;
    if (u > 1) {
      const x = u - 1;
      const d0 = P.distanceTo(m.portal);
      const r0 = m.portalRadius / (d0 * tan);
      // The portal grows by the same factor every frame, so the fall feels like one speed.
      const seen = r0 * Math.pow(WIDE / r0, x);
      P.sub(m.portal)
        .multiplyScalar(r0 / seen)
        .add(m.portal);
      L.lerp(m.portal, smoothstep(0, 0.4, x));
      r = seen * smoothstep(0.0, 0.3, x);
    } else {
      const free = 1 - smoothstep(0, 0.4, a);
      P.x += look.x * 0.35 * free;
      P.y += look.y * 0.22 * free;
    }
    camera.position.copy(P);
    camera.up.set(Math.sin(time * 0.6) * 0.05 * sway, 1, 0);
    camera.lookAt(L);
    let off = lift * (1 - smoothstep(0.08, 0.6, a));
    if (mode === 'intro') off = Math.max(off, lift * smoothstep(1, opensAt, u));
    camera.aspect = aspect;
    camera.setViewOffset(width, height, 0, (off * height) / 2, width, height);
    camera.updateMatrixWorld();
    if (u > 1) {
      P.copy(m.portal).project(camera);
      hole.uniforms.uCentre.value.set(P.x, P.y);
    }
    return r;
  }

  const slot = new Vector3();
  function place(i: number, dt: number): void {
    const m = marbles[i];
    const k = wrap(i - ring);
    const a = (k / COUNT) * Math.PI * 2;
    const far = 1 - Math.cos(a);
    slot.set(Math.sin(a) * sideX, far * (tall ? 0.27 : -0.06), -far * 2.3);
    // Each one floats the way its world would. The simple one keeps still.
    const t = time + i * 1.7;
    const calm = i === index ? 1 - smoothstep(0, 0.3, u) : 1;
    if (i === 0) slot.y += Math.sin(t * 0.8) * 0.05 * calm;
    if (i === 1) slot.y += Math.sin(t * 1.1) * 0.035 * calm;
    if (i === 2) slot.y += Math.pow(Math.abs(Math.sin(t * 1.3)), 4) * 0.03 * calm;
    if (i === 3) slot.y += Math.sin(t * 0.45) * 0.07 * calm;
    // Step aside for the one you are falling into.
    if (i !== index) slot.multiplyScalar(1 + smoothstep(0, 0.5, u) * 0.9);
    m.orb.position.copy(slot);
    const size =
      i === index && u > 0.02 ? lerp(1 - 0.1 * far, 1, smoothstep(0, 0.3, u)) : 1 - 0.1 * far;
    m.orb.scale.setScalar(size);

    // Spin: yours first, then it eases back to its best side and sways there.
    const rest = Math.sin(t * 0.22) * 0.3 * calm - k * 0.5;
    if (!(drag?.spin && i === index)) {
      yaw[i] += yawSpeed[i] * dt;
      yawSpeed[i] = damp(yawSpeed[i], 0, 1.5, dt);
      const pull = i === index && u > 0.01 ? 7 : Math.abs(yawSpeed[i]) < 0.5 ? 0.7 : 0;
      yaw[i] = damp(yaw[i], Math.round(yaw[i] / (Math.PI * 2)) * Math.PI * 2, pull, dt);
    }
    m.orb.rotation.set(
      i === 1 ? Math.sin(t * 0.9) * 0.025 * calm : 0,
      yaw[i] + rest * (i === index ? calm : 1),
      i === 1 ? Math.sin(t * 1.1 + 1) * 0.035 * calm : 0,
    );
    m.orb.updateMatrixWorld(true);

    const haze = clamp(far * 0.3);
    m.u.uHaze.value = haze;
    m.u.uHazeColor.value.lerpColors(mood.top, mood.bottom, 0.4);
    const fog = m.scene.fog as Fog;
    fog.color.copy(m.u.uHazeColor.value);
    fog.near = distance + 0.6;
    fog.far = distance + 14;
    m.u.uTime.value = time;
    const v = yawSpeed[i] + (i === index ? ringSpeed * 1.4 : 0);
    m.eye.copy(camera.position);
    m.orb.worldToLocal(m.eye);
    m.update(time, dt, v);
  }

  // ---- Frame ----
  let last = 0;
  let slow = 0;
  let samples = 0;
  const order = WORLD_IDS.map((_, i) => i);
  function draw(dt: number): void {
    time += dt;
    if (mode !== 'browse' && mode !== 'hold') {
      clock += hurry && mode === 'intro' ? dt * 2.6 : dt;
      const span = { intro: 2.4, dive: 1.75, release: 0.95, plunge: 1.05 }[mode];
      let t = clamp(clock / span);
      // The last of the pull-back is a drift too slow to be worth waiting for.
      if (mode === 'intro' && t > 0.93) t = 1;
      if (mode === 'intro') u = from * Math.pow(1 - Math.pow(t, 1.6), 2.4);
      if (mode === 'dive') u = lerp(from, 1, t * t * (3 - 2 * t));
      if (mode === 'release') u = 1 + t * (0.35 + 0.65 * t);
      if (mode === 'plunge') u = lerp(from, 2, t * t * (1.6 - 0.6 * t));
      if (t >= 1) {
        mode = mode === 'dive' ? 'hold' : 'browse';
        const f = done;
        done = null;
        f?.();
        if (dead) return;
      }
    }

    const before = ring;
    ring = drag && !drag.spin ? ring : damp(ring, ringTarget, 5.2, dt);
    if (dt > 0) ringSpeed = damp(ringSpeed, (ring - before) / dt, 12, dt);
    look.x = damp(look.x, pointer.x, 3, dt);
    look.y = damp(look.y, pointer.y, 3, dt);

    const w = MOODS[WORLD_IDS[index]];
    const q = 1 - Math.exp(-3.6 * dt);
    mood.top.lerp(target.set(w.top), q);
    mood.bottom.lerp(target.set(w.bottom), q);
    mood.glow.lerp(target.set(w.glow), q);
    mood.stars = damp(mood.stars, w.stars, 3.6, dt);
    mood.grid = damp(mood.grid, w.grid, 3.6, dt);

    for (let i = 0; i < COUNT; i++) place(i, dt);
    const opened = pose();

    // Meeting the glass sends a ring across the screen.
    const inside = camera.position.distanceTo(marbles[index].orb.position) < 1.0;
    if (inside !== wasInside) {
      ripple = 0;
      if (inside) {
        crossed?.();
        crossed = null;
      }
    }
    wasInside = inside;
    ripple = Math.min(1, ripple + dt / 0.8);

    renderer.clear();
    if (!inside) {
      const c = backdrop.uniforms;
      c.uTop.value.copy(mood.top);
      c.uBottom.value.copy(mood.bottom);
      c.uGlow.value.copy(mood.glow);
      c.uStars.value = mood.stars;
      c.uGrid.value = mood.grid;
      c.uTime.value = time;
      P.copy(marbles[index].orb.position).project(camera);
      if (P.z < 1) c.uCentre.value.set(clamp(P.x, -2, 2), clamp(P.y, -2, 2));
      renderer.render(back, camera);
    }
    order.sort((a, b) => marbles[a].orb.position.z - marbles[b].orb.position.z);
    for (const i of order) {
      if (inside && i !== index) continue;
      const m = marbles[i];
      m.u.uInside.value = inside && i === index ? 1 : 0;
      if (m.shadow && (i === index || shadows > 0)) m.shadow.shadow.needsUpdate = true;
      const flying = i === index && (mode === 'intro' || u > 0.4);
      m.weather.visible = flying && inside;
      if (m.weather.visible) {
        const s = m.weather.material.uniforms;
        rush = damp(rush, mode === 'intro' ? -0.8 : mode === 'hold' ? 0.75 : 1.4, 4, dt);
        travel += rush * dt;
        s.uTravel.value = travel + 10;
        s.uAmount.value = smoothstep(0.62, 0.95, u) * (1 - smoothstep(1.3, 1.9, u));
        m.weather.matrix.copy(camera.matrixWorld);
        m.weather.matrixWorldNeedsUpdate = true;
      }
      renderer.render(m.scene, camera);
    }
    shadows = Math.max(0, shadows - 1);
    hole.uniforms.uRadius.value = opened;
    hole.uniforms.uTime.value = time;
    hole.uniforms.uRipple.value = ripple;
    hole.uniforms.uPx.value = 0.055;
    front.children[1].visible = opened > 0;
    front.visible = opened > 0 || ripple < 1;
    if (front.visible) renderer.render(front, camera);
  }
  /** Frames for which every marble refreshes its shadows, not only the one in front. */
  let shadows = 3;

  function tick(now: number): void {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    last = now;
    draw(Math.min(ms / 1000, 0.05));
    if (dead || o.force || ms > 250) return;
    samples++;
    if (ms > 24) slow++;
    if (samples < 60) return;
    if (slow > 28 && ratio > 0.8) {
      ratio = Math.max(0.8, ratio * 0.8);
      resize();
    }
    slow = samples = 0;
  }

  // ---- Hands ----
  interface Drag {
    id: number;
    x: number;
    y: number;
    startX: number;
    moved: number;
    spin: boolean;
    speed: number;
    at: number;
  }
  let drag: Drag | null = null;
  const caster = new Raycaster();
  const ball = new Sphere();
  function hit(e: PointerEvent): number {
    caster.setFromCamera(
      new Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2),
      camera,
    );
    let best = -1;
    let near = Infinity;
    marbles.forEach((m, i) => {
      ball.center.copy(m.orb.position);
      ball.radius = m.orb.scale.x;
      const d = m.orb.position.distanceTo(camera.position);
      if (caster.ray.intersectsSphere(ball) && d < near) {
        near = d;
        best = i;
      }
    });
    return best;
  }
  const free = () => mode === 'browse';

  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!free() || drag || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        moved: 0,
        // A mouse on the marble turns it; a finger, or empty space, turns the ring.
        spin: e.pointerType === 'mouse' && hit(e) === index,
        speed: 0,
        at: e.timeStamp,
      };
      canvas.style.cursor = 'grabbing';
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse')
        pointer.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2);
      if (!drag) {
        if (e.pointerType === 'mouse') canvas.style.cursor = hit(e) >= 0 ? 'pointer' : 'grab';
        return;
      }
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dt = Math.max(1, e.timeStamp - drag.at) / 1000;
      drag.moved += Math.abs(dx) + Math.abs(e.clientY - drag.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.at = e.timeStamp;
      if (drag.spin) {
        yaw[index] += dx * 0.009;
        drag.speed = lerp(drag.speed, (dx * 0.009) / dt, 0.4);
        yawSpeed[index] = clamp(drag.speed, -14, 14);
      } else {
        ring -= dx / Math.min(width * 0.62, 520);
        drag.speed = lerp(drag.speed, dx / dt, 0.4);
        // The marble rolls along with your finger.
        yaw[index] += dx * 0.006;
      }
    },
    { signal },
  );
  const release = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    canvas.style.cursor = '';
    if (!free()) return;
    if (d.moved < 8) {
      if (e.type !== 'pointerup') return;
      const i = hit(e);
      if (i === index) o.onEnter();
      else if (i >= 0) o.onFocus(WORLD_IDS[i]);
      return;
    }
    if (d.spin) {
      if (e.timeStamp - d.at > 80) yawSpeed[index] = 0;
      return;
    }
    const total = e.clientX - d.startX;
    const flick = Math.abs(d.speed) > 260 && e.timeStamp - d.at < 120;
    let step = Math.round(ring) - Math.round(ringTarget);
    if (step === 0 && (flick || Math.abs(total) > 70)) step = total < 0 ? 1 : -1;
    const next = (((Math.round(ringTarget) + step) % COUNT) + COUNT) % COUNT;
    if (next === index) ringTarget = Math.round(ringTarget);
    else o.onFocus(WORLD_IDS[next]);
  };
  canvas.addEventListener('pointerup', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  canvas.addEventListener('pointerleave', () => pointer.set(0, 0), { signal });
  let wheelAt = 0;
  canvas.addEventListener(
    'wheel',
    (e) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!free() || Math.abs(d) < 8 || e.timeStamp - wheelAt < 420) return;
      wheelAt = e.timeStamp;
      o.onFocus(WORLD_IDS[(index + (d > 0 ? 1 : COUNT - 1)) % COUNT]);
    },
    { signal, passive: true },
  );
  window.addEventListener(
    'resize',
    () => {
      resize();
      draw(0);
    },
    { signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      cancelAnimationFrame(raf);
      last = performance.now();
      if (!document.hidden) raf = requestAnimationFrame(tick);
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      if (!dead) o.onLost();
    },
    { signal },
  );

  function play(next: Mode): Promise<void> {
    done?.();
    mode = next;
    clock = 0;
    from = u;
    drag = null;
    return new Promise((r) => (done = r));
  }
  const point = (id: WorldId) => setIndex(WORLD_IDS.indexOf(id));

  resize();
  point(o.world);
  draw(0);
  await breathe();
  check();
  last = performance.now();
  raf = requestAnimationFrame(tick);

  /** The opening move has to leave its own marble before the camera can follow another. */
  let opening: Promise<void> | null = null;
  const settled = async () => {
    if (!opening) return;
    hurry = true;
    await opening;
  };
  let wanted: WorldId | null = null;
  let diving: Promise<void> | null = null;

  return {
    focus(id) {
      wanted = id;
      if (!opening) return point(id);
      void settled().then(() => {
        if (!dead && mode === 'browse' && wanted) point(wanted);
      });
    },
    intro(id, size) {
      point(id);
      ring = ringTarget;
      const m = marbles[index];
      const seen =
        m.portalRadius /
        (m.path[m.path.length - 1].distanceTo(m.portal) * Math.tan((FOV_IN * Math.PI) / 360));
      u = 1 + clamp(Math.log(size / seen) / Math.log(WIDE / seen), 0.3, 1);
      opensAt = u;
      wasInside = true;
      opening = play('intro').then(() => {
        opening = null;
      });
      draw(0);
      return opening;
    },
    async dive(id) {
      await settled();
      if (dead) return;
      point(id);
      const through = new Promise<void>((r) => (crossed = r));
      diving = play('dive');
      return through;
    },
    async release() {
      await diving;
      if (!dead) await play('release');
    },
    async plunge(id) {
      await settled();
      if (dead) return;
      point(id);
      return play('plunge');
    },
    dispose,
  };
}
