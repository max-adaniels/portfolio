// Save Point: a developer's room late at night, built small enough to keep on a shelf.
// The hero looks at the whole model; every station after that flies in close and picks one thing up.
import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Raycaster,
  Scene,
  SpotLight,
  Vector2,
  Vector3,
} from 'three';
import {
  aimAt,
  bakedReflections,
  breathe,
  clamp,
  damp,
  disposeTree,
  holdLights,
  lerp,
  smoothstep,
} from '../kit';
import type { Frame, Slug, World, WorldContext, WorldModule } from '../types';
import { bag } from './bag';
import { beauty } from './beauty';
import { box, Build, Spring, surface, type Shared } from './build';
import { crystal, CRYSTAL } from './crystal';
import { GAME_H, GAME_W, ScopeCreek } from './game';
import { hydro } from './hydro';
import { odyssey } from './odyssey';
import { screen } from './pixel';
import { Post } from './post';
import { buildRoom, LAMP, MONITOR } from './room';
import { shelf } from './shelf';
import { stride } from './stride';
import { Turntable, type Bench, type Toy } from './toy';
import { wish } from './wish';

const FOV = 26;
const HALF = Math.tan((FOV * Math.PI) / 360);

/** Where a camera looks, from which side, and which part of the screen it has to fill. */
interface Shot {
  target: Vector3;
  view: Vector3;
  size: number;
  /** Stage centre and size: centre in device coordinates, size as a share of the screen. */
  x: number;
  y: number;
  w: number;
  h: number;
  aperture: number;
}

async function create(ctx: WorldContext): Promise<World> {
  const { renderer } = ctx;
  const high = ctx.quality === 'high';
  const shared: Shared = { lamp: { value: 1 }, time: { value: 0 } };
  const mat = surface(shared);
  const bench: Bench = { ctx, mat, shared };

  const scene = new Scene();
  const ink = new Color('#0a1213');
  scene.background = ink;
  scene.fog = new Fog(ink, 10, 30);
  const env = await bakedReflections('save-point');
  scene.environment = env;

  const camera = new PerspectiveCamera(FOV, ctx.width / ctx.height, 0.05, 80);

  // ---- Light ----
  const lamp = new SpotLight('#ffcd9c', 1, 0, 1.27, 0.35, 1.5);
  lamp.position.copy(LAMP).setY(LAMP.y - 0.01);
  lamp.target.position.set(LAMP.x, 0, LAMP.z);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(high ? 2048 : 1024);
  lamp.shadow.camera.near = 0.12;
  lamp.shadow.camera.far = 6;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.012;
  lamp.shadow.radius = 2.5;
  const bounce = new HemisphereLight('#ffd9ac', '#9a4f2c', 1);
  // A whisper of moonlight from the front keeps the cut edges readable.
  const moon = new DirectionalLight('#7fa9b4', 0.3);
  moon.position.set(5, 5, 8);
  const monitorLight = new PointLight('#ffb27a', 1, 2.6, 1.8);
  monitorLight.position.set(MONITOR.x, MONITOR.y, MONITOR.z + 0.35);
  const windowLight = new PointLight('#8fc0cc', 0.5, 2.8, 1.7);
  windowLight.position.set(1.05, 1.55, -1.68);
  const pick = new PointLight('#ffe3c0', 0, 2.4, 1.5);
  scene.add(lamp, lamp.target, bounce, moon, monitorLight, windowLight, pick);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const post = new Post(renderer, high);
  // Those three, one in the present and one in the lantern.
  const hold = holdLights(scene, 5);
  const prepare = () => {
    hold();
    ctx.prepare(() => post.render(scene, camera));
    return breathe();
  };

  // One tiny thing of each kind the room is made of, so its slowest shaders start before it does.
  const sample = new Group();
  const cube = new Build().add(box(0.01, 0.01, 0.01), { c: '#fff' }).geometry();
  const tinted = new InstancedMesh(cube, mat, 1);
  tinted.setColorAt(0, ink);
  sample.add(new Mesh(cube, mat), tinted);
  for (const m of sample.children) m.receiveShadow = true;
  scene.add(sample);
  await prepare();
  scene.remove(sample);
  cube.dispose();
  tinted.dispose();

  const room = await buildRoom(mat, shared, breathe);
  scene.add(room.group);
  await prepare();

  // ---- The pick-ups, in page order ----
  const toys: { slug: Slug; toy: Toy; held: Spring; turn: Turntable }[] = [];
  const makers: [Slug, (b: Bench) => Toy][] = [
    ['smart-hydro', hydro],
    ['odyssey', odyssey],
    ['beautiful-you', beauty],
    ['wishwreath', wish],
    ['stride', stride],
  ];
  for (const [slug, make] of makers) {
    const toy = make(bench);
    scene.add(toy.root);
    toys.push({ slug, toy, held: new Spring(0, 0, 75, 11.5), turn: new Turntable() });
    await prepare();
  }
  const pack = bag(bench);
  await breathe();
  const things = shelf(bench);
  await breathe();
  const lantern = crystal(bench);
  scene.add(pack.root, things.group, lantern.group);
  await prepare();

  // ---- Monitor and the game on it ----
  let seated = false;
  const game = new ScopeCreek((score, best) =>
    ctx.announce(`Scope crept. You jumped ${score}. Best ${best}.`),
  );
  const monitor = screen(new PlaneGeometry(0.672, 0.4125), GAME_W, GAME_H, 1.35, 0.4);
  monitor.mesh.position.set(MONITOR.x, MONITOR.y, MONITOR.z + 0.0042);
  scene.add(monitor.mesh);
  game.draw(monitor.g, false);
  monitor.push();

  // ---- Shots ----
  let wide = true;
  const shot = (
    target: Vector3,
    view: Vector3,
    size: number,
    aperture: number,
    x = 0,
    y = 0,
    w = 1,
    h = 1,
  ): Shot => ({ target, view: view.clone().normalize(), size, aperture, x, y, w, h });
  const shots: Shot[] = [
    shot(new Vector3(0.05, 0.86, 0), new Vector3(0.74, 0.46, 1), 3.3, 1.0),
    shot(pack.hand, new Vector3(0.3, 0.3, 1), pack.size, 2.2),
    ...toys.map(({ toy }) =>
      shot(toy.hand.clone().setY(toy.hand.y + toy.mid), toy.view, toy.size, 1.9),
    ),
    shot(new Vector3(-2.2, 0.98, 0.66), new Vector3(1, 0.2, 0.16), 1.0, 1.7),
    shot(new Vector3(CRYSTAL.x, 0.62, CRYSTAL.z), new Vector3(0.62, 0.3, 1), 0.42, 2.2),
  ];
  const seat = shot(new Vector3(MONITOR.x, 1.06, MONITOR.z), new Vector3(0.1, 0.1, 1), 0.36, 1.2);

  const place = (s: Shot, x: number, y: number, w: number, h: number) =>
    Object.assign(s, { x, y, w, h });
  function layout(): void {
    wide = ctx.width >= 768;
    if (wide) {
      place(shots[0], 0.37, 0.0, 0.6, 0.95);
      place(seat, 0.4, 0.06, 0.54, 0.74);
      place(shots[1], 0, 0.36, 0.9, 0.54);
      pack.spread = 0.82;
      place(shots[7], 0.36, 0.0, 0.62, 0.92);
      place(shots[8], 0.42, 0.14, 0.5, 0.74);
    } else {
      place(shots[0], 0, 0.5, 1.12, 0.46);
      place(seat, 0, 0.5, 0.94, 0.4);
      place(shots[1], 0, 0.5, 1, 0.38);
      pack.spread = 0.32;
      place(shots[7], 0, 0.42, 1.1, 0.5);
      place(shots[8], 0, 0.6, 1, 0.36);
    }
  }
  layout();

  const distance = (s: Shot) =>
    s.size / (HALF * Math.min(s.h * 0.92, s.w * (ctx.width / ctx.height) * 0.92));

  // ---- State ----
  let lightsOn = true;
  let sinceSwitch = 9;
  let sit = 0;
  let orbit = 0;
  let orbitTo = 0;
  let dissolve = 0;
  let shadowAge = 0;
  let toastFor = 0;
  let keyJump = false;
  const target = new Vector3();
  const view = new Vector3();
  const tmp = new Vector3();
  const ndc = new Vector2();
  const ray = new Raycaster();

  // The line that appears beside the lantern once progress is saved.
  const toast = document.createElement('p');
  toast.className = 'sp-toast';
  const first = document.createElement('span');
  first.textContent = 'Progress saved.';
  const second = document.createElement('span');
  second.textContent = 'Now say hello.';
  toast.append(first, second);
  ctx.overlay.append(toast);

  function setLights(on: boolean, tell = true): void {
    lightsOn = on;
    sinceSwitch = 0;
    ctx.syncControl('hero', 'lights', on);
    if (tell) ctx.announce(on ? 'Lamp on.' : 'Lamp off. The monitor and the lantern stay lit.');
  }
  function setSeat(on: boolean): void {
    if (seated === on) return;
    seated = on;
    if (!on) game.demo();
    ctx.syncControl('hero', 'sit', on);
  }
  function jump(): void {
    setSeat(true);
    game.jump();
  }
  // Space on the Jump button fires as it goes down, not as it comes up: a jump cannot wait.
  const onKey = (e: KeyboardEvent) => {
    const on = (document.activeElement as HTMLElement | null)?.dataset.control === 'jump';
    if (!on || e.repeat || e.code !== 'Space') return;
    keyJump = true;
    jump();
  };
  document.addEventListener('keydown', onKey);

  function save(): void {
    lantern.save();
    toastFor = 7.5;
    ctx.announce('Progress saved. Now say hello.');
  }

  const near = (p: Vector3, r: number) => ray.ray.distanceToPoint(p) < r;

  const world: World = {
    controls: {
      hero: [
        {
          kind: 'toggle',
          id: 'lights',
          label: 'Lights',
          value: true,
          onChange: (on) => setLights(on),
        },
        {
          kind: 'button',
          id: 'jump',
          label: 'Jump',
          onPress: () => {
            // The key press already jumped; the click that follows it is the same press.
            if (keyJump) keyJump = false;
            else jump();
          },
        },
        {
          kind: 'toggle',
          id: 'sit',
          label: 'Sit at the desk',
          value: false,
          onChange: (on) => setSeat(on),
        },
      ],
      principles: [
        {
          kind: 'toggle',
          id: 'overpack',
          label: 'Overpack it',
          value: false,
          onChange: pack.overpack,
        },
      ],
      about: [{ kind: 'button', id: 'kick', label: 'Kick the ball', onPress: things.kick }],
      contact: [{ kind: 'button', id: 'save', label: 'Save your progress', onPress: save }],
      ...Object.fromEntries(toys.map(({ slug, toy }) => [slug, toy.controls])),
    },
    hints: {
      hero: 'Press Jump to ride',
      ...Object.fromEntries(toys.map(({ slug, toy }) => [slug, toy.hint])),
    },

    pointer({ type, zone, x, y, dx, dy }) {
      ray.setFromCamera(ndc.set(x, y), camera);
      const entry = toys.find((t) => t.slug === zone);
      if (entry) {
        if (type === 'drag' && !entry.toy.drag?.(dx, dy)) entry.turn.drag(dx);
        if (type === 'tap') entry.toy.tap?.();
        return true;
      }
      if (zone === 'hero') {
        if (seated) {
          // A mouse jumps on the way down; a finger waits, in case it is a scroll.
          if (type === (ctx.isTouch ? 'tap' : 'down')) game.jump();
          return true;
        }
        if (type === 'drag') orbitTo = clamp(orbitTo - dx * 0.0032, -0.75, 0.55);
        if (type === 'up' || type === 'cancel') orbitTo = 0;
        const [onLamp, onMonitor] = [near(LAMP, 0.26), near(MONITOR, 0.32)];
        if (type === 'tap') {
          if (onLamp) setLights(!lightsOn);
          else if (onMonitor) setSeat(true);
        }
        return type === 'hover' ? x > -0.1 || onLamp || onMonitor : true;
      }
      if (zone === 'about') return type === 'tap' ? things.tap(ray) : false;
      if (zone === 'contact') {
        if (type === 'drag') lantern.drag(dx);
        else if (type === 'tap' && near(tmp.copy(CRYSTAL).setY(0.62), 0.24)) save();
        return x > 0;
      }
      return false;
    },

    update(f: Frame) {
      const { dt } = f;
      const { smooth } = f;
      const slow = ctx.reduced ? 1 : 0;
      shared.time.value = f.time;
      toys.forEach((t, i) => {
        const s = f.stations[i];
        // On phones the buttons sit under the object, so the object moves up out of their way.
        place(
          shots[2 + i],
          s.stageX,
          s.stageY + (wide ? 0.04 : 0.13),
          s.stageW,
          s.stageH * (wide ? 0.86 : 0.76),
        );
      });

      // ---- Camera ----
      const i = Math.min(7, Math.max(0, Math.floor(smooth)));
      const raw = clamp(smooth - i);
      const t = raw * raw * (3 - 2 * raw);
      const [a, b] = [shots[i], shots[i + 1]];
      const away = Math.sin(raw * Math.PI);
      if (seated && smooth > 0.3) setSeat(false);
      sit = ctx.reduced ? (seated ? 1 : 0) : damp(sit, seated ? 1 : 0, 4.2, dt);
      const from = i === 0 && sit > 0.001;
      const k = sit * sit * (3 - 2 * sit);
      const mix = (p: (s: Shot) => number) => {
        const base = from ? lerp(p(a), p(seat), k) : p(a);
        return lerp(base, p(b), t);
      };
      const mixV = (out: Vector3, p: (s: Shot) => Vector3) => {
        out.copy(p(a));
        if (from) out.lerp(p(seat), k);
        return out.lerp(p(b), t);
      };
      mixV(target, (s) => s.target);
      mixV(view, (s) => s.view);
      let dist = Math.exp(mix((s) => Math.log(distance(s))));
      dist *= 1 + away * (i === 0 ? 0.05 : 0.55);
      view.y += away * 0.22;
      orbit = damp(orbit, orbitTo, 5, dt);
      const hero = clamp(1 - smooth);
      const held = f.stations.reduce((m, s) => Math.max(m, s.focus), 0);
      const st = f.stations[clamp(Math.round(smooth) - 2, 0, 4)];
      const swing =
        orbit * hero * (1 - k) +
        f.pointerX * (hero * (1 - k) * 0.07 + 0.035) +
        (ctx.reduced ? 0 : (clamp(st.local) - 0.5) * -0.22 * st.focus) +
        (ctx.reduced ? 0 : Math.sin(f.time * 0.16) * 0.035 * hero * (1 - k));
      view.applyAxisAngle(up, swing);
      view.y = Math.max(0.02, view.y - f.pointerY * 0.03);
      view.normalize();
      dist *= 1 - (ctx.reduced ? 0 : 0.07 * smoothstep(0, 1, clamp(st.local)) * st.focus);
      camera.position.copy(target).addScaledVector(view, dist);
      camera.lookAt(target);
      aimAt(
        camera,
        ctx.width,
        ctx.height,
        mix((s) => s.x),
        mix((s) => s.y),
      );
      camera.updateMatrixWorld();
      const fog = scene.fog as Fog;
      fog.near = dist + 3.5;
      fog.far = dist + 11;

      // ---- Lamp: catches, stutters, then holds ----
      sinceSwitch += dt;
      const s = sinceSwitch;
      const glow = lightsOn
        ? slow
          ? 1
          : s < 0.07
            ? 0.7
            : s < 0.15
              ? 0.08
              : s < 0.22
                ? 0.5
                : s < 0.28
                  ? 0.2
                  : 1
        : 0;
      shared.lamp.value = damp(shared.lamp.value, glow, lightsOn ? 26 : 12, dt);
      const L = shared.lamp.value;
      const flash = lantern.flash();
      const dim = 1 - held * 0.5;
      lamp.intensity = 15 * L * dim;
      bounce.intensity = (0.14 + 1.25 * L) * (1 - held * 0.42) + flash * 0.9;
      bounce.color.setRGB(lerp(0.4, 1, L), lerp(0.62, 0.7, L), lerp(0.7, 0.42, L));
      scene.environmentIntensity = 0.1 + 0.38 * L + flash * 0.4;
      moon.intensity = 0.75 - 0.1 * L;
      windowLight.intensity = 0.55 - 0.15 * L;
      const flick = slow ? 0 : Math.sin(f.time * 7) * 0.04 + Math.sin(f.time * 17) * 0.03;
      monitorLight.intensity = (0.75 - 0.35 * L) * (1 + flick + game.jolt * 0.8);

      // ---- Pick-ups ----
      let moving = false;
      toys.forEach((e, n) => {
        const { toy, held: h, turn } = e;
        const focus = f.stations[n].focus;
        h.to = smoothstep(0.3, 0.9, focus);
        if (ctx.reduced) {
          h.x = h.to;
          h.v = 0;
        } else h.step(dt);
        const q = Math.max(0, h.x);
        if (q > 0.002 || Math.abs(h.v) > 0.01) moving = true;
        toy.root.position.lerpVectors(toy.home, toy.hand, q);
        toy.root.position.y += Math.sin(clamp(q) * Math.PI) * 0.09;
        if (!ctx.reduced) toy.root.position.y += Math.sin(f.time * 1.05 + n) * 0.005 * clamp(q);
        const local = clamp(f.stations[n].local);
        toy.body.rotation.y =
          lerp(toy.rest, toy.face, q) +
          turn.step(dt) * clamp(q) +
          (local - 0.5) * 0.3 * focus * (1 - slow);
        toy.update({ time: f.time, dt, held: q, local });
      });
      const lead = toys[clamp(Math.round(smooth) - 2, 0, 4)].toy;
      pick.intensity = 1.5 * held;
      pick.position
        .copy(lead.hand)
        .addScaledVector(lead.view, 0.75)
        .add(tmp.set(-0.45, 0.6, 0.1));

      // ---- The rest of the room ----
      pack.root.visible = smooth < 4;
      if (smooth < 2.2) pack.update(f.time, dt, clamp((smooth - 0.42) / 0.5));
      things.update(f.time, dt, smooth > 5.9 || smooth < 0.6 ? 1 : 0);
      const atEnd = smooth > 6.4;
      lantern.update(f.time, dt, 1);
      if (smooth < 1.6) {
        room.keys(f.time, seated ? 1 : 0.35);
        if (!ctx.reduced || seated) {
          game.step(dt);
          game.draw(monitor.g, seated);
          monitor.push();
        }
      }

      // ---- Lens ----
      post.lens.focus = dist;
      post.lens.aperture = mix((q) => q.aperture) * (1 - 0.5 * away);
      post.lens.exposure = 1 + flash * 0.55;
      const speed = clamp((Math.abs(f.velocity) - 0.25) / 1.6);
      const want = ctx.reduced ? 0 : speed * Math.pow(away, 0.8);
      dissolve = damp(dissolve, want, want > dissolve ? 12 : 5, dt);
      post.lens.dissolve = dissolve < 0.02 ? 0 : dissolve;

      // Shadows are redrawn only while something that casts one is on the move.
      shadowAge++;
      // The soft shadows hide a skipped frame, so slow movers redraw them less often.
      const busy = moving || (smooth > 0.3 && smooth < 1.9);
      const every = busy ? (high ? 1 : 2) : atEnd ? 4 : 0;
      if (shadowAge < 4 || (every && shadowAge % every === 0))
        renderer.shadowMap.needsUpdate = true;

      // ---- Words by the lantern ----
      toastFor -= dt;
      const showing = toastFor > 0 && toastFor < 6.7 && smooth > 7.3;
      toast.classList.toggle('is-on', showing);
      if (showing) {
        tmp.copy(CRYSTAL).setY(0.47).project(camera);
        toast.style.left = `${((tmp.x + 1) / 2) * 100}%`;
        toast.style.top = wide ? `${((1 - tmp.y) / 2) * 100}%` : '20px';
      }
    },

    render() {
      renderer.info.autoReset = false;
      renderer.info.reset();
      post.render(scene, camera);
    },

    resize(w, h) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      layout();
      post.resize(w, h);
    },

    dispose() {
      document.removeEventListener('keydown', onKey);
      disposeTree(scene);
      lamp.shadow.dispose();
      mat.dispose();
      env.dispose();
      post.dispose();
      renderer.info.autoReset = true;
      renderer.shadowMap.autoUpdate = true;
      renderer.setRenderTarget(null);
    },
  };
  return world;
}

const up = new Vector3(0, 1, 0);
const module: WorldModule = { create };
export default module;
