// First Light: a run along the bay from before sunrise to a golden morning. Scrolling is running.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
} from 'three';
import { aimAt, breathe, clamp, damp, disposeTree, lerp, smoothstep } from '../kit';
import type { Frame, PointerInput, Slug, WorldContext, WorldModule, Zone } from '../types';
import { FINISH, at, buildCoast, footing, ground, landmarkS, metres, px } from './coast';
import { clock, setHour } from './daylight';
import { buildHouse } from './house';
import { buildHydro } from './hydro';
import { U, glowMaterial, ink } from './ink';
import type { Landmark, Tick } from './landmark';
import {
  Footprints,
  SEAT_S,
  Stones,
  buildDolphins,
  buildFinish,
  buildGear,
  buildGulls,
  buildPenguins,
} from './life';
import { buildOdyssey } from './odyssey';
import { buildPicnic } from './picnic';
import { buildRoute } from './route';
import { Runner } from './runner';

const FOV = 38;
const SLUGS: Slug[] = ['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride'];
/** Where each landmark sits beside the path, and how the runner gets round it. */
const SITES = [
  { d: -8, lane: -9.4, ahead: 6.6 },
  { d: -1.5, lane: 5.2, ahead: 6.6 },
  { d: -11, lane: -5.2, ahead: 4.4 },
  { d: -4.5, lane: 4.4, ahead: 1 },
  { d: -6, lane: -0.6, ahead: 1.5 },
];
const STAND_D = 4.6;

interface Shot {
  pos: Vector3;
  aim: Vector3;
  /** Where the aim point lands on screen. */
  x: number;
  y: number;
}
const shot = (): Shot => ({ pos: new Vector3(), aim: new Vector3(), x: 0, y: 0 });

const bump = (s: number, centre: number, inner: number, outer: number) =>
  1 - smoothstep(inner, outer, Math.abs(s - centre));

/** Sideways position of the running line. */
function lane(s: number): number {
  let d = 0;
  SITES.forEach((site, i) => (d += site.lane * bump(s, landmarkS(i) + site.ahead, 4, 15)));
  d += STAND_D * bump(s, 7 * 36 + 25, 3, 13);
  d += 1.0 * smoothstep(FINISH - 14, FINISH - 4, s);
  return d;
}

const world: WorldModule = {
  async create(ctx: WorldContext) {
    const { renderer, overlay } = ctx;
    const low = ctx.quality === 'low';
    await document.fonts?.load('400 64px "Dela Gothic One"').catch(() => undefined);

    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, ctx.width / ctx.height, 0.15, 3000);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    // Pure white times pi: the ink shader wants a plain 0..1 amount of light.
    const light = new DirectionalLight('#ffffff', Math.PI);
    light.castShadow = true;
    light.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.035;
    const sc = light.shadow.camera;
    sc.left = sc.bottom = -13;
    sc.right = sc.top = 13;
    sc.near = 5;
    sc.far = 130;
    scene.add(light, light.target);

    const prepare = () => {
      ctx.prepare(() => renderer.render(scene, camera));
      return breathe();
    };

    const mat = ink();
    const runner = new Runner(mat);
    scene.add(runner.root);
    const gear = buildGear(mat, runner);
    const prints = new Footprints(low ? 60 : 140);
    const gulls = buildGulls();
    const dolphins = buildDolphins(mat);
    const penguins = buildPenguins(mat);
    const stones = new Stones(mat);
    const finish = buildFinish(mat);
    scene.add(
      gear.group,
      prints.mesh,
      gulls.mesh,
      dolphins.group,
      penguins.mesh,
      stones.group,
      finish,
    );
    await prepare();
    const coast = await buildCoast(low);
    scene.add(coast.group);
    await prepare();

    // The headlamp's throw, worn until the light no longer needs it.
    const torchPower = { value: 0.8 };
    const torch = new Mesh(torchGeometry(), glowMaterial(torchPower));
    torch.renderOrder = 4;
    runner.head.add(torch);

    const builders: ((y: number) => Landmark)[] = [
      () => buildHydro(mat),
      (y) => buildOdyssey(mat, -y),
      () => buildHouse(mat),
      () => buildPicnic(mat),
      () => buildRoute(mat),
    ];
    const marks: Landmark[] = [];
    for (let i = 0; i < builders.length; i++) {
      const s = landmarkS(i);
      const y = ground(s, SITES[i].d);
      const m = builders[i](y);
      at(s, SITES[i].d, y, m.group.position);
      m.group.rotation.y = -m.look;
      scene.add(m.group);
      marks.push(m);
      await prepare();
    }

    // A printer's caption: the time on the coast.
    const caption = document.createElement('p');
    caption.className = 'fl-clock';
    const captionTime = document.createElement('span');
    const captionSun = document.createElement('i');
    caption.append(captionSun, captionTime);
    overlay.append(caption);
    let shownTime = '';

    // ---- State that carries from frame to frame ----
    const pins = [0, 0, 0, 0, 0];
    let s = 0;
    let speed = 0;
    let fresh = true;
    let heading = Math.PI;
    let turned = 1;
    let sitting = 0;
    let throwT = -1;
    let released = false;
    let printedTo = 0;
    let foot: 1 | -1 = 1;
    const throwAt = new Vector3();
    const tick = { camera } as Tick;
    const here = new Vector3();
    const shots = Array.from({ length: 9 }, shot);
    const follow = shot();
    const mix = shot();
    const v0 = new Vector3();
    const look = new Vector3();
    const focus = new Vector3();

    const skim = (x = 0.1, y = 0) => {
      if (throwT >= 0) return;
      throwT = 0;
      released = false;
      // Follow the visitor's finger out to the water, or pick a good line for them.
      look.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
      const reach = look.y < -0.02 ? Math.min(60, camera.position.y / -look.y) : 60;
      throwAt.copy(camera.position).addScaledVector(look, reach);
      const minX = px(-throwAt.z) + 22;
      if (throwAt.x < minX) throwAt.x = minX;
    };

    function placeRunner(f: Frame, J: number): void {
      f.stations.forEach((st, i) => {
        const p = clamp(st.local);
        pins[i] = fresh || ctx.reduced ? p : damp(pins[i], p, 6, f.dt);
      });
      const before = s;
      s = metres(
        J,
        pins.reduce((a, b) => a + b, 0),
      );
      const v = fresh || f.dt <= 0 ? 0 : (s - before) / f.dt;
      speed = fresh ? 0 : damp(speed, v, 10, f.dt);
      const S = s + SITES.reduce((a, q, i) => a + q.ahead * bump(s, landmarkS(i), 3.5, 14), 0);
      const d = lane(S);
      sitting = smoothstep(7.8, 7.985, J);
      const x = px(S) + d;
      here.set(x, footing(S, d), -S);

      // Which way the feet point: along the line, or back along it.
      if (speed > 0.35) turned = 1;
      else if (speed < -0.35) turned = -1;
      const e = 0.4;
      const dx = px(S + e) + lane(S + e) - px(S - e) - lane(S - e);
      let want = Math.atan2(dx * turned, -2 * e * turned);
      const calm = 1 - smoothstep(0.1, 1.2, Math.abs(speed));
      // At rest near the end, everything turns to face the water.
      const seaward = Math.max(smoothstep(6.8, 6.95, J) * smoothstep(7.35, 7.1, J) * calm, sitting);
      want = angleLerp(want, Math.PI / 2 + 0.5, seaward);
      if (fresh || ctx.reduced) heading = want;
      else heading += wrap(want - heading) * (1 - Math.exp(-7 * f.dt));

      const seat = here.y + 0.46;
      here.x = lerp(here.x, px(SEAT_S) + 2.98, smoothstep(0.1, 1, sitting));
      here.y = lerp(here.y, seat, smoothstep(0, 0.7, sitting)) + Math.sin(sitting * Math.PI) * 0.1;
      runner.root.position.copy(here);
      runner.root.rotation.y = heading;
      runner.sit = sitting;

      if (throwT >= 0) {
        throwT += f.dt * 1.7;
        // Wind up, whip through, ease back.
        runner.throwing =
          throwT < 0.45
            ? Math.sin((throwT / 0.45) * Math.PI * 0.5)
            : lerp(1, -1, smoothstep(0.45, 0.62, throwT)) * (1 - smoothstep(0.75, 1.3, throwT));
        if (throwT > 0.55 && !released) {
          released = true;
          stones.throw(v0.copy(here).add(look.set(0.55, 0.75, 0.25)), throwAt);
        }
        if (throwT > 1.3) {
          throwT = -1;
          runner.throwing = 0;
        }
      }
      runner.update(f.dt, f.time, speed, ctx.reduced);
      // One print a pace, filling in the gap when a fast scroll covers several in a frame.
      if (Math.abs(S - printedTo) > 9) printedTo = S;
      while (Math.abs(S - printedTo) > 1.05) {
        printedTo += Math.sign(S - printedTo) * 1.05;
        foot = foot === 1 ? -1 : 1;
        const pd = lane(printedTo);
        if (printedTo > 48 && printedTo < FINISH - 17 && pd < 6)
          prints.add(printedTo, pd, heading, foot);
      }
      runner.root.updateMatrixWorld(true);
    }

    function frameShots(f: Frame, J: number): void {
      const aspect = camera.aspect;
      const portrait = aspect < 0.8;
      const tan = Math.tan((FOV * Math.PI) / 360);
      const sway = ctx.reduced ? 0 : 1;
      const px2 = f.pointerX * sway;
      const py2 = f.pointerY * sway;

      // Between stations: at the runner's shoulder.
      const back = portrait ? 7.4 : 6.2;
      follow.pos.set(here.x - 1.7 + px2 * 0.35, here.y + 1.75 + py2 * 0.2, here.z + back);
      follow.aim.set(here.x + 0.1, here.y + 1.05, here.z);
      follow.x = portrait ? 0.1 : 0.12;
      follow.y = portrait ? -0.1 : -0.28;

      const around = (
        o: Shot,
        bearing: number,
        rise: number,
        dist: number,
        lift: number,
        x: number,
        y: number,
      ) => {
        const a = bearing + px2 * 0.035;
        const e = rise - py2 * 0.02;
        o.aim.copy(here).y += lift;
        o.pos.set(
          o.aim.x - Math.sin(a) * Math.cos(e) * dist,
          o.aim.y + Math.sin(e) * dist,
          o.aim.z + Math.cos(a) * Math.cos(e) * dist,
        );
        o.x = x;
        o.y = y;
      };
      // Hero, principles, about and contact, composed round their words.
      around(
        shots[0],
        0.2,
        0.06,
        portrait ? 8 : 6.4,
        0.95,
        portrait ? 0.3 : 0.42,
        portrait ? -0.6 : -0.42,
      );
      around(
        shots[1],
        0.84,
        0.02,
        portrait ? 9.5 : 8.2,
        0.9,
        portrait ? 0.1 : 0.02,
        portrait ? -0.6 : -0.46,
      );
      around(
        shots[7],
        0.55,
        0.045,
        portrait ? 8.5 : 7.4,
        0.95,
        portrait ? -0.25 : 0.24,
        portrait ? -0.5 : -0.4,
      );
      around(
        shots[8],
        portrait ? 0.47 : 0.56,
        0.075,
        portrait ? 6.6 : 5.6,
        0.45,
        portrait ? 0.15 : 0.42,
        portrait ? -0.02 : -0.27,
      );

      marks.forEach((m, i) => {
        const st = f.stations[i];
        const o = shots[2 + i];
        const [cx, cy, cz] = m.frame.centre;
        const g = m.group;
        const yaw = g.rotation.y;
        o.aim.set(
          g.position.x + cx * Math.cos(yaw) + cz * Math.sin(yaw),
          g.position.y + cy,
          g.position.z - cx * Math.sin(yaw) + cz * Math.cos(yaw),
        );
        const dist = Math.max(
          m.frame.h / (2 * tan * st.stageH * (portrait ? 0.8 : 0.74)),
          m.frame.w / (2 * tan * aspect * st.stageW * 1.02),
        );
        const drift = (clamp(st.local) - 0.5) * 0.16;
        const a = m.look + (m.orbit?.() ?? 0) + drift + px2 * 0.05;
        const e = m.rise - py2 * 0.035;
        o.pos.set(
          o.aim.x - Math.sin(a) * Math.cos(e) * dist,
          o.aim.y + Math.sin(e) * dist,
          o.aim.z + Math.cos(a) * Math.cos(e) * dist,
        );
        o.x = st.stageX;
        o.y = st.stageY + (portrait ? 0.06 : 0.05);
      });

      mix.pos.copy(follow.pos);
      mix.aim.copy(follow.aim);
      mix.x = follow.x;
      mix.y = follow.y;
      const k = Math.round(clamp(J, 0, 8));
      const w = smoothstep(0.46, 0.06, Math.abs(J - k));
      const o = shots[k];
      mix.pos.lerp(o.pos, w);
      mix.aim.lerp(o.aim, w);
      mix.x = lerp(mix.x, o.x, w);
      mix.y = lerp(mix.y, o.y, w);
      const cs = -mix.pos.z;
      const floor = Math.max(ground(cs, mix.pos.x - px(cs)), 0) + 0.75;
      if (mix.pos.y < floor) mix.pos.y = floor;
      camera.position.copy(mix.pos);
      camera.lookAt(mix.aim);
      aimAt(camera, ctx.width, ctx.height, mix.x, mix.y);
      camera.updateMatrixWorld();
    }

    const hints: Partial<Record<Zone, string>> = { contact: 'Tap the water' };
    const controls: Partial<Record<Zone, ReturnType<Landmark['controls']>>> = {
      contact: [
        {
          kind: 'button',
          id: 'skim',
          label: 'Skim a stone',
          onPress: () => {
            skim(0.64, -0.05);
            ctx.announce('A stone skips out across the bay.');
          },
        },
      ],
    };
    marks.forEach((m, i) => {
      hints[SLUGS[i]] = m.hint;
      controls[SLUGS[i]] = m.controls(ctx);
    });

    const markFor = (z: Zone) => marks[SLUGS.indexOf(z as Slug)] as Landmark | undefined;

    const api = {
      update(f: Frame) {
        const J = f.smooth;
        U.uTime.value = f.time;
        U.uPix.value = renderer.getPixelRatio();
        placeRunner(f, J);
        frameShots(f, J);
        fresh = false;
        focus.copy(mix.aim).lerp(here, 0.35);
        setHour(J, light, focus);
        const lamps = 1 - smoothstep(0.65, 1.7, J);
        coast.setLamps(lamps);
        torch.visible = s < 33.8;
        torchPower.value = 0.85 * (1 - smoothstep(28, 33.8, s));
        coast.update(camera.position, -camera.position.z, f.time);
        gear.update(s);
        gulls.update(f.time, s);
        gulls.mesh.visible = J > 0.6;
        const near7 = 1 - smoothstep(0.4, 1.1, Math.abs(J - 7));
        dolphins.group.visible = penguins.mesh.visible = near7 > 0;
        if (near7 > 0) {
          dolphins.update(f.time, ctx.reduced);
          penguins.update(f.time, ctx.reduced ? 0 : near7);
        }
        finish.visible = J > 6.4;
        stones.update(f.dt);
        tick.dt = f.dt;
        tick.time = f.time;
        tick.reduced = ctx.reduced;
        marks.forEach((m, i) => {
          m.group.visible = Math.abs(J - 2 - i) < 1.25;
          if (!m.group.visible) return;
          tick.focus = f.stations[i].focus;
          tick.local = f.stations[i].local;
          m.update(tick);
        });
        const t = clock(J);
        if (t !== shownTime) {
          shownTime = t;
          captionTime.textContent = t;
          caption.style.setProperty('--up', `${clamp(J / 8) * 100}%`);
        }
      },
      render: () => renderer.render(scene, camera),
      resize(w: number, h: number) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      },
      pointer(p: PointerInput) {
        if (p.zone === 'contact') {
          if (p.type === 'tap') skim(p.x, p.y);
          return p.type === 'hover' && p.y < 0.35;
        }
        const m = markFor(p.zone);
        if (!m) return false;
        if (p.type === 'drag') m.drag?.(p.dx, p.dy);
        if (p.type === 'tap') m.tap?.(p.x, p.y);
        return true;
      },
      controls,
      hints,
      dispose() {
        disposeTree(scene);
        light.dispose();
      },
    };
    await renderer.compileAsync(scene, camera).catch(() => undefined);
    return api;
  },
};
export default world;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const angleLerp = (a: number, b: number, t: number) => a + wrap(b - a) * t;

/** Two crossed fans of light, brightest at the lamp. */
function torchGeometry(): BufferGeometry {
  const pos: number[] = [];
  const tint: number[] = [];
  const alpha: number[] = [];
  const c = new Color('#ffcf8a');
  const L = 6.5;
  for (const [x, y] of [
    [1.0, 0],
    [0, 0.75],
    [0.7, 0.55],
    [0.7, -0.55],
  ]) {
    pos.push(0, 0.16, 0.12, x, -1.05 + y, L, -x, -1.05 - y, L);
    alpha.push(0.72, 0, 0);
    for (let i = 0; i < 3; i++) tint.push(c.r, c.g, c.b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3));
  g.setAttribute('alpha', new BufferAttribute(new Float32Array(alpha), 1));
  return g;
}
