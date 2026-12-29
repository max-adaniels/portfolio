// First Light: a run along the bay from before sunrise to a golden morning. You are the runner, and
// the day follows you: up the beach the sun climbs, and back down it sinks again.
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
import { buildHud, type Spot } from '../roam/hud';
import { followLinks, setAddress, stopFromAddress, type Place, type Stop } from '../roam/stops';
import { buildStick, listenForKeys } from '../roam/stick';
import type { Frame, PointerInput, Slug, WorldContext, WorldModule, Zone } from '../types';
import { FINISH, at, buildCoast, footing, ground, landmarkS, px } from './coast';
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
  buildFlags,
  buildGear,
  buildGulls,
  buildPenguins,
} from './life';
import { buildOdyssey } from './odyssey';
import { buildPicnic } from './picnic';
import { buildRoute } from './route';
import { buildRun, hourAt, wrap, type Mark } from './run';
import { Runner } from './runner';

const FOV = 38;
const SLUGS: Slug[] = ['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride'];
/** Each landmark: how far to the side it sits, the room it takes, and where the runner stands. */
const SITES = [
  { d: -8, r: 2.6, stand: { ahead: 6.6, d: -4 } },
  { d: -1.5, r: 1.9, stand: { ahead: 6.6, d: 5.2 } },
  { d: -11, r: 5.2, stand: { ahead: 8, d: -4 } },
  { d: -4.5, r: 3, stand: { ahead: 1, d: 4.4 } },
  { d: -6, r: 4.6, stand: { ahead: 1.5, d: -0.6 } },
];
/** Facing the sunrise. */
const SEAWARD = Math.PI / 2 + 0.5;
/** Feather flags mark the stops that have nothing else standing there. */
const FLAGS: Record<'principles' | 'about' | 'contact', { s: number; d: number }> = {
  principles: { s: 42, d: -2.9 },
  about: { s: 268, d: -2.9 },
  contact: { s: 306, d: -2.7 },
};
/** The timeline position whose light and camera each stop was drawn for. */
const SHOT_OF: Record<Exclude<Stop, 'roam'>, number> = {
  intro: 0,
  principles: 1,
  'smart-hydro': 2,
  odyssey: 3,
  'beautiful-you': 4,
  wishwreath: 5,
  stride: 6,
  about: 7,
  contact: 8,
};

interface Shot {
  pos: Vector3;
  aim: Vector3;
  /** Where the aim point lands on screen. */
  x: number;
  y: number;
}
const shot = (): Shot => ({ pos: new Vector3(), aim: new Vector3(), x: 0, y: 0 });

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
      buildFlags(mat, Object.values(FLAGS)),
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
    /** The middle of a landmark, in the world. */
    const middle = (i: number, out: Vector3): Vector3 => {
      const [cx, cy, cz] = marks[i].frame.centre;
      const { position: g, rotation } = marks[i].group;
      const cos = Math.cos(rotation.y);
      const sin = Math.sin(rotation.y);
      return out.set(g.x + cx * cos + cz * sin, g.y + cy, g.z - cx * sin + cz * cos);
    };

    // A printer's caption: the time on the coast, and how many stops have been made.
    const caption = document.createElement('p');
    caption.className = 'fl-clock';
    const captionTime = document.createElement('span');
    const captionSun = document.createElement('i');
    const captionStops = document.createElement('span');
    captionStops.className = 'fl-stops';
    caption.append(captionSun, captionTime, captionStops);
    overlay.append(caption);
    let shownTime = '';

    // ---- The stops: where the runner stands, and where the sign hangs ----
    const STAND = {
      principles: { s: 36, d: 0 },
      about: { s: 277, d: 4.6, face: SEAWARD },
      contact: { s: FINISH, d: 1, face: SEAWARD },
    } as Record<Place, Mark>;
    const SPOTS = {} as Record<Place, Spot>;
    for (const [place, f] of Object.entries(FLAGS)) {
      const y = footing(f.s, f.d);
      SPOTS[place as Place] = { at: at(f.s, f.d, y + 1.7), top: y + 3.2, r: 1.6 };
    }
    SLUGS.forEach((slug, i) => {
      const s = landmarkS(i) + SITES[i].stand.ahead;
      const { d } = SITES[i].stand;
      const { h } = marks[i].frame;
      const centre = middle(i, new Vector3());
      STAND[slug] = { s, d, face: Math.atan2(centre.x - px(s) - d, centre.z + s) };
      SPOTS[slug] = { at: centre, top: centre.y + h * 0.5 + 0.2, r: h * 0.5 };
    });

    // ---- State that carries from frame to frame ----
    const stick = buildStick();
    const run = buildRun(
      stick,
      SITES.map(({ d, r }, i) => ({ s: landmarkS(i), d, r })),
    );
    const words = {
      field: 'The beach',
      list: 'Stops',
      back: 'Keep running',
      found: 'visited',
    };
    const hud = buildHud(
      ctx,
      SPOTS,
      words,
      {
        choose: (place) => visit(place),
        back: () => enter('roam'),
        pad(x, y) {
          stick.pad.forward = -y;
          stick.pad.turn = -x;
        },
      },
      { range: 80, along: true },
    );
    let stop: Stop = 'intro';
    let made = 0;
    /** The stop within reach, if there is one. */
    let near: Place | null = null;
    let goButton: HTMLButtonElement | null = null;
    /** How long each landmark has been the open one, eased 0..1. */
    const focused = [0, 0, 0, 0, 0];

    let fresh = true;
    let feet = 0;
    let trail = Math.PI;
    /** Looking round: sideways, and up or down. */
    let peek = 0;
    let tilt = 0;
    let sitting = 0;
    let throwT = -1;
    let released = false;
    let strides = 0;
    let foot: 1 | -1 = 1;
    /** The camera's flight between following and a set shot. */
    let flight = 1;
    const throwAt = new Vector3();
    const tick = { camera } as Tick;
    const here = new Vector3();
    const was = new Vector3();
    const shots = Array.from({ length: 9 }, shot);
    const follow = shot();
    /** Where the last flight began, measured from the runner so it keeps up with a sprint. */
    const left = shot();
    const mix = shot();
    const v0 = new Vector3();
    const look = new Vector3();
    const focus = new Vector3();

    function setStop(to: Stop, focusIt: boolean): void {
      stop = to;
      stick.release();
      left.pos.copy(mix.pos).sub(here);
      left.aim.copy(mix.aim).sub(here);
      left.x = mix.x;
      left.y = mix.y;
      flight = 0;
      peek = tilt = 0;
      hud.show(to, focusIt);
    }
    function arrive(place: Place, focusIt: boolean): void {
      setStop(place, focusIt);
      setAddress(place);
      if (hud.found(place)) made++;
      captionStops.textContent = `${made} of ${hud.order.length} stops`;
    }
    /** Runs to a stop and opens it. */
    function visit(place: Place, focusIt = true): void {
      if (stop === place) return;
      if (ctx.reduced) {
        run.place(STAND[place]);
        return arrive(place, focusIt);
      }
      if (stop !== 'roam') enter('roam', focusIt);
      hud.letGo();
      stick.release();
      run.sprint(STAND[place], () => {
        ctx.announce(`${hud.nameOf(place)} is open.`);
        arrive(place, focusIt);
      });
    }
    function enter(to: Stop, focusIt = true): void {
      if (to !== 'roam' && to !== 'intro') return visit(to, focusIt);
      run.halt();
      if (to === stop) return;
      setStop(to, focusIt);
      setAddress(to);
    }

    /** Sends a stone out over the water: where a point on screen is, or straight out to sea. */
    const skim = (x?: number, y?: number) => {
      if (throwT >= 0) return;
      throwT = 0;
      released = false;
      if (x === undefined || y === undefined) {
        run.face(SEAWARD);
        throwAt.copy(here).add(look.set(46, 0, -14));
        return;
      }
      look.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
      const reach = look.y < -0.02 ? Math.min(60, camera.position.y / -look.y) : 60;
      throwAt.copy(camera.position).addScaledVector(look, reach);
      const minX = px(-throwAt.z) + 22;
      if (throwAt.x < minX) throwAt.x = minX;
    };
    /** Space, or a tap on nothing in particular: stop here if there is something to stop for. */
    function act(): void {
      if (stop === 'intro') enter('roam', false);
      else if (run.sprinting) return;
      else if (near) visit(near);
      else skimAloud();
    }
    function skimAloud(): void {
      skim();
      ctx.announce('A stone skips out across the bay.');
    }

    function placeRunner(f: Frame): void {
      run.step(f.dt, stop === 'roam');
      const { s, d, yaw, speed } = run;
      const down = stop === 'contact';
      if (fresh || ctx.reduced) sitting = down ? 1 : 0;
      else sitting = clamp(sitting + (down ? f.dt : -f.dt * 1.6) / 1.1);
      const y = footing(s, d);
      // Kerbs are a step, not a jump.
      feet = fresh || Math.abs(y - feet) > 1.5 ? y : damp(feet, y, 16, f.dt);
      here.set(px(s) + d, feet, -s);
      here.x = lerp(here.x, px(SEAT_S) + 2.98, smoothstep(0.1, 1, sitting));
      here.y =
        lerp(here.y, here.y + 0.46, smoothstep(0, 0.7, sitting)) +
        Math.sin(sitting * Math.PI) * 0.1;
      runner.root.position.copy(here);
      runner.root.rotation.y = yaw;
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
      // One print a pace, on the sand and above the wash.
      const pace = Math.hypot(here.x - was.x, here.z - was.z);
      was.copy(here);
      strides = fresh || pace > 6 ? 0 : strides + pace;
      if (strides > 1.05) {
        strides = 0;
        foot = foot === 1 ? -1 : 1;
        const paved = Math.abs(d) < 2.4 && (s < 48 || s > FINISH - 17);
        if (!paved && d < 6) prints.add(s, d, yaw, foot);
      }
      runner.root.updateMatrixWorld(true);
    }

    function frameShots(f: Frame): void {
      const aspect = camera.aspect;
      const portrait = aspect < 0.8;
      const tan = Math.tan((FOV * Math.PI) / 360);
      const sway = ctx.reduced ? 0 : 1;
      const px2 = f.pointerX * sway;
      const py2 = f.pointerY * sway;

      // Running: behind the runner, swinging round after them.
      if (fresh || ctx.reduced) trail = run.yaw;
      else trail += wrap(run.yaw - trail) * (1 - Math.exp(-3.6 * f.dt));
      if (run.speed > 1.5) {
        peek = damp(peek, 0, 1.6, f.dt);
        tilt = damp(tilt, 0, 1.6, f.dt);
      }
      const back = portrait ? 8.4 : 6.8;
      const way = trail + peek;
      follow.pos.set(
        here.x - Math.sin(way) * back,
        here.y + 2.15 + tilt * 5,
        here.z - Math.cos(way) * back,
      );
      follow.aim.set(here.x, here.y + 1.05, here.z);
      follow.x = 0;
      follow.y = portrait ? -0.12 : -0.3;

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
        portrait ? 0.42 : -0.42,
      );
      around(shots[1], 0.84, 0.02, portrait ? 9.5 : 8.2, 0.9, 0.02, portrait ? 0.34 : 0.12);
      around(shots[7], 0.55, 0.045, portrait ? 8.5 : 7.4, 0.95, portrait ? 0 : 0.3, 0.1);
      around(
        shots[8],
        portrait ? 0.47 : 0.56,
        0.075,
        portrait ? 6.6 : 5.6,
        0.45,
        portrait ? 0 : 0.42,
        portrait ? 0.4 : -0.2,
      );

      marks.forEach((m, i) => {
        const st = f.stations[i];
        const o = shots[2 + i];
        middle(i, o.aim);
        const dist = Math.max(
          m.frame.h / (2 * tan * st.stageH * (portrait ? 0.8 : 0.74)),
          m.frame.w / (2 * tan * aspect * st.stageW * 1.02),
        );
        const a = m.look + (m.orbit?.() ?? 0) + px2 * 0.05;
        const e = m.rise - py2 * 0.035;
        o.pos.set(
          o.aim.x - Math.sin(a) * Math.cos(e) * dist,
          o.aim.y + Math.sin(e) * dist,
          o.aim.z + Math.cos(a) * Math.cos(e) * dist,
        );
        o.x = st.stageX;
        o.y = st.stageY + (portrait ? 0.06 : 0.05);
      });

      const goal = stop === 'roam' ? follow : shots[SHOT_OF[stop]];
      flight = fresh || ctx.reduced ? 1 : Math.min(1, flight + f.dt / 1.15);
      const e = smoothstep(0, 1, flight);
      mix.pos.copy(left.pos).add(here).lerp(goal.pos, e);
      mix.aim.copy(left.aim).add(here).lerp(goal.aim, e);
      mix.x = lerp(left.x, goal.x, e);
      mix.y = lerp(left.y, goal.y, e);
      const cs = -mix.pos.z;
      const floor = Math.max(ground(cs, mix.pos.x - px(cs)), 0) + 0.75;
      if (mix.pos.y < floor) mix.pos.y = floor;
      camera.position.copy(mix.pos);
      camera.lookAt(mix.aim);
      aimAt(camera, ctx.width, ctx.height, mix.x, mix.y);
      camera.updateMatrixWorld();
    }

    /** Which stop is within reach. */
    function lookAround(): void {
      let best: Place | null = null;
      let least = 1;
      if (stop === 'roam')
        for (const place of hud.order) {
          const m = STAND[place];
          const spot = SPOTS[place].at;
          const i = SLUGS.indexOf(place as Slug);
          const room = i < 0 ? 4.5 : SITES[i].r + 4.5;
          const far = Math.min(
            Math.hypot(run.s - m.s, run.d - m.d) / 5.5,
            Math.hypot(here.x - spot.x, here.z - spot.z) / room,
          );
          if (far < least) [least, best] = [far, place];
        }
      goButton ??= document.querySelector('.roam-field [data-control="go"]');
      if (goButton) goButton.hidden = !best || run.sprinting;
      if (best === near) return;
      near = best;
      if (near && !run.sprinting) ctx.announce(`${hud.nameOf(near)}. Press Space to stop here.`);
    }

    const hints: Partial<Record<Zone, string>> = {
      contact: 'Tap the water',
      field: ctx.isTouch ? 'Left thumb to run' : 'W A S D to run',
    };
    const controls: Partial<Record<Zone, ReturnType<Landmark['controls']>>> = {
      hero: [{ kind: 'button', id: 'start', label: 'Start running', onPress: () => enter('roam') }],
      field: [
        { kind: 'button', id: 'skim', label: 'Skim a stone', onPress: skimAloud },
        {
          kind: 'button',
          id: 'go',
          label: 'Stop here',
          onPress: () => {
            if (near) visit(near);
          },
        },
      ],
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

    // ---- Keys and links ----
    const listening = new AbortController();
    listenForKeys(listening.signal, stick, {
      stop: () => stop,
      enter,
      steer: hud.leaveSheet,
      act,
    });
    followLinks(listening.signal, enter);

    const first = stopFromAddress();
    if (first === 'intro') hud.show('intro', false);
    else if (first === 'roam') enter('roam', false);
    else {
      run.place(STAND[first]);
      arrive(first, false);
    }

    const api = {
      update(f: Frame) {
        U.uTime.value = f.time;
        U.uPix.value = renderer.getPixelRatio();
        placeRunner(f);
        const J = hourAt(run.s);
        frameShots(f);
        fresh = false;
        focus.copy(mix.aim).lerp(here, stop === 'roam' ? 1 : 0.35);
        setHour(J, light, focus);
        const lamps = 1 - smoothstep(0.65, 1.7, J);
        coast.setLamps(lamps);
        torch.visible = run.s < 33.8;
        torchPower.value = 0.85 * (1 - smoothstep(28, 33.8, run.s));
        coast.update(camera.position, -camera.position.z, f.time);
        gear.update(run.s);
        gulls.update(f.time, run.s);
        gulls.mesh.visible = J > 0.6;
        const near7 = 1 - smoothstep(0.4, 1.1, Math.abs(J - 7));
        dolphins.group.visible = penguins.mesh.visible = near7 > 0;
        if (near7 > 0) {
          dolphins.update(f.time, ctx.reduced);
          penguins.update(f.time, ctx.reduced ? 0 : near7);
        }
        finish.visible = J > 5;
        stones.update(f.dt);
        tick.dt = f.dt;
        tick.time = f.time;
        tick.reduced = ctx.reduced;
        tick.local = 0.5;
        marks.forEach((m, i) => {
          const open = stop === SLUGS[i] ? 1 : 0;
          focused[i] = ctx.reduced ? open : clamp(focused[i] + (open ? f.dt : -f.dt) / 1.4);
          m.group.visible = Math.abs(J - 2 - i) < 2.6;
          if (!m.group.visible) return;
          tick.focus = focused[i];
          m.update(tick);
        });
        lookAround();
        hud.step(camera, stop === 'roam' && flight > 0.6, near);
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
        if (p.zone === 'hero') {
          if (p.type === 'tap') enter('roam', false);
          return false;
        }
        if (p.zone === 'field') {
          if (stop !== 'roam' && stop !== 'intro') return false;
          if (p.type === 'drag') {
            peek += p.dx * 0.0042;
            tilt = clamp(tilt + p.dy * 0.002, -0.2, 0.5);
          } else if (p.type === 'tap') {
            const place = hud.under(p.x, p.y);
            if (stop === 'intro') enter('roam', false);
            else if (place) visit(place);
            else skimIfSea(p.x, p.y);
          }
          return true;
        }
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
        listening.abort();
        if (location.hash) setAddress('intro');
        hud.dispose();
        disposeTree(scene);
        light.dispose();
      },
    };
    /** Tapping the water skims a stone there; tapping the sand does nothing. */
    function skimIfSea(x: number, y: number): void {
      look.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
      if (look.y > -0.004) return;
      v0.copy(camera.position).addScaledVector(look, camera.position.y / -look.y);
      if (v0.x > px(clamp(-v0.z, -100, 400)) + 9) skim(x, y);
    }
    await renderer.compileAsync(scene, camera).catch(() => undefined);
    return api;
  },
};
export default world;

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
