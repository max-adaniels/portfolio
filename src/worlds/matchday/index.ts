// Matchday: a floodlit ground on a clear night, and you are the cannon. Drive round it: everything on
// the page is a target somewhere in the ground, and hitting one flies you there and opens it.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  HalfFloatType,
  HemisphereLight,
  NoToneMapping,
  Plane,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import {
  bakedReflections,
  breathe,
  clamp,
  damp,
  disposeTree,
  holdLights,
  lerp,
  smoothstep,
} from '../kit';
import type { Frame, Slug, WorldModule } from '../types';
import { BALL_R, buildBall, SPOT } from './ball';
import { buildCamera, STOPS, type Place, type Stop } from './camera';
import { buildCannon, type Target } from './cannon';
import { FONT, HALF_L, KIT, LAMPS, makeShared, Spring } from './common';
import { buildDrive } from './drive';
import { buildGoals, buildShot, type Outcome } from './goal';
import { buildGround } from './ground';
import { buildHud } from './hud';
import { buildHydro, TOWER } from './hydro';
import { buildPitch } from './pitch';
import { buildRun, FINISH_LINE } from './run';
import { buildScreens, type Board } from './screen';
import { buildSub, SUB } from './sub';
import { buildTifo } from './tifo';
import { buildWeather } from './weather';

const HOME = 'SIMPLE';
const AWAY = 'COMPLICATED';
/** What to aim at. Every part of the page is somewhere in the ground. */
const TARGETS: Record<Place, Target> = {
  'smart-hydro': { at: new Vector3(TOWER.x, 4.4, TOWER.z), r: 2.4, top: 8.4 },
  odyssey: { at: new Vector3(56, 17, -18), r: 7 },
  'beautiful-you': { at: new Vector3(0, 17.2, -83), r: 7, top: 31 },
  wishwreath: { at: new Vector3(SUB.x, 1.4, SUB.z), r: 1.8, top: 4.9 },
  stride: { at: new Vector3(FINISH_LINE.x, 1.6, FINISH_LINE.z), r: 2, top: 6 },
  principles: { at: new Vector3(0, 1.4, HALF_L), r: 2 },
  about: { at: new Vector3(34, 1.6, -HALF_L), r: 1.8 },
  contact: { at: new Vector3(0, 1.4, -HALF_L), r: 2 },
};
/** Where the cannon stands to take the free kick. */
const FREE_KICK = new Vector3(0, 0, SPOT.z + 1.7);
/** When each floodlight comes on, in seconds. */
const FIRE = [0.35, 0.95, 1.6, 2.1];

const world: WorldModule = {
  async create(ctx) {
    const { renderer } = ctx;
    const high = ctx.quality === 'high';
    const root = document.documentElement;
    // The scene paints its own signs, so wait briefly for the lettering.
    await Promise.race([
      Promise.all([
        document.fonts.load(`800 40px ${FONT}`),
        document.fonts.load(`500 40px ${FONT}`),
      ]).catch(() => null),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
    renderer.toneMapping = ACESFilmicToneMapping;

    const shared = makeShared();
    const scene = new Scene();
    scene.background = null;
    renderer.setClearColor(0x05080b, 1);
    const fog = new FogExp2(0x000000, 0.0045);
    scene.fog = fog;
    const lights = LAMPS.map((p) => {
      const l = new DirectionalLight('#eaf4ff', 0);
      l.position.copy(p);
      scene.add(l);
      return l;
    });
    const fill = new HemisphereLight('#6f8ea6', '#123020', 0);
    scene.add(fill);

    const env = await bakedReflections('matchday');
    scene.environment = env;

    const rig = buildCamera(ctx.width, ctx.height);
    // Bloom for the lights, then a light grade.
    const post = high ? buildPost(ctx.width, ctx.height, renderer.getPixelRatio()) : null;
    let time = 0;
    const draw = () => {
      if (post) post.render(renderer, scene, rig.camera, time, shared.uPulse.value);
      else renderer.render(scene, rig.camera);
    };
    // The tower and the substitution bring a light each.
    const hold = holdLights(scene, 2);
    const prepare = () => {
      hold();
      ctx.prepare(draw);
      return breathe();
    };

    // ---- Build, a piece at a time. The cannon goes first: its shaders are the slow ones ----
    const ball = buildBall(shared, high);
    const cannon = buildCannon(shared, high, ball.mesh, ctx.reduced);
    scene.add(ball.group, cannon.group);
    await prepare();
    const pitch = buildPitch(shared, high);
    scene.add(pitch.group);
    await prepare();
    const ground = await buildGround(shared, high);
    scene.add(ground.group);
    await prepare();
    const screens = buildScreens(shared);
    scene.add(screens.group);
    await prepare();
    const hydro = buildHydro(shared, high);
    scene.add(hydro.group, hydro.lamp);
    await prepare();
    const tifo = buildTifo(shared, high);
    scene.add(tifo.group);
    await prepare();
    const sub = buildSub(shared, high);
    scene.add(sub.group, sub.lamp);
    await prepare();
    const run = buildRun(shared, high);
    scene.add(run.group);
    const weather = buildWeather(shared, high);
    scene.add(weather.group);
    await prepare();
    const goals = buildGoals(shared, high);
    scene.add(goals.group);
    await prepare();

    // ---- Score bug ----
    const bug = document.createElement('div');
    bug.className = 'md-bug';
    const part = (cls: string, text = '') => {
      const e = document.createElement('span');
      e.className = cls;
      e.textContent = text;
      return e;
    };
    const clockEl = part('md-clock', '00:00');
    const scoreEl = part('md-score', '0-0');
    const touchEl = part('md-touch', '');
    const bar = part('md-line');
    bar.append(clockEl, part('md-team is-home', HOME), scoreEl, part('md-team', AWAY));
    bug.append(bar, touchEl);
    ctx.overlay.append(bug);

    // ---- State ----
    let rugby = false;
    let score = 0;
    /** Targets found so far. */
    let hits = 0;
    let checks = 0;
    let lastCheck = 0;
    let near8 = 0;
    let boardHold = 0;
    let watered = 0;
    let signal = true;
    let heroOn = ctx.reduced ? 9 : 0;
    let runTouched = false;
    let wipeTouched = false;
    let party = 0;
    let pulse = 0;
    let hype = 0.3;
    let waveSpeed = 0;
    let varLeft = 0;
    let codeR = 0;
    let cheer = 0;
    const code = new Spring(0, 0, 30, 6.5);
    const kitCss = () => (rugby ? { a: '#00603a', b: '#ffc02e' } : { a: '#c1121f', b: '#ffffff' });

    let boardLine = '';
    const put = (b: Board, hold = 0, turn = false) => {
      if (hold > 0) boardLine = b.main;
      const k = kitCss();
      screens.show(b, k.a, k.b, turn);
      boardHold = hold;
    };
    const setScore = () => {
      scoreEl.textContent = `${score}-0`;
    };

    const celebrate = () => {
      score += rugby ? 2 : 1;
      setScore();
      party = 1;
      pulse = 1;
      cheer = 1;
      if (!ctx.reduced) rig.shake(0.55);
      weather.fire();
      shared.uWave.value.set(0.25, 1);
      waveSpeed = 0.16;
      put(
        {
          main: rugby ? 'OVER!' : 'GOAL!',
          top: `${HOME} ${score}  ${AWAY} 0`,
          sub: rugby ? 'GO BOKKE' : 'COYG',
          loud: true,
        },
        5,
        true,
      );
      ctx.announce(rugby ? 'Conversion good. Over the bar.' : 'Goal!');
    };
    const shot = buildShot(shared, high, goals, ball, {
      kick() {
        cannon.bang(p.copy(SPOT).add(shot.way));
        cheer = Math.max(cheer, 0.35);
        if (!ctx.reduced) rig.shake(0.12);
      },
      clang() {
        if (!ctx.reduced) rig.shake(0.5);
        cheer = 0.7;
      },
      aim(x) {
        ctx.syncControl('contact', 'aim', Math.round(x * 10) / 10);
      },
      outcome(o: Outcome) {
        if (o === 'goal') {
          // Never on the first go, and never twice running.
          checks++;
          if (checks > 2 && checks - lastCheck > 2 && Math.random() < 0.4) {
            lastCheck = checks;
            varLeft = 2.1;
            put(
              {
                main: rugby ? 'TMO CHECK' : 'VAR CHECK',
                top: 'HOLD ON',
                sub: 'NOBODY KNOWS WHY EITHER',
              },
              9,
              true,
            );
            ctx.announce(rugby ? 'TMO check' : 'VAR check');
          } else celebrate();
        } else if (o === 'post') {
          put({ main: rugby ? 'UPRIGHT!' : 'WOODWORK!', sub: 'SO CLOSE. GO AGAIN' }, 4, true);
          ctx.announce(rugby ? 'Off the upright. Go again.' : 'Off the woodwork. Go again.');
        } else {
          put({ main: 'ROW Z', sub: "SOMEBODY'S THROWING IT BACK" }, 4, true);
          ctx.announce('Missed. Go again.');
        }
      },
    });
    scene.add(shot.group);

    function switchCodes(on: boolean): void {
      rugby = on;
      code.target = on ? 1 : 0;
      if (on) root.dataset.matchCode = 'rugby';
      else delete root.dataset.matchCode;
      shot.setCode(on);
      if (ctx.reduced) code.set(on ? 1 : 0);
      pulse = Math.max(pulse, 0.5);
      cheer = 0.8;
      boardHold = 0;
      ctx.announce(on ? 'Rugby posts up. Go Bokke.' : 'Back to football. COYG.');
    }
    const setSignal = (on: boolean) => {
      signal = on;
      hydro.signal(on);
      ctx.announce(on ? 'Signal back' : 'Signal gone. The tower is still running over Bluetooth.');
    };
    const flipTifo = () => {
      tifo.flip(!tifo.flipped, 0.5);
      cheer = Math.max(cheer, 0.5);
      ctx.announce(
        tifo.flipped
          ? 'The stand shows a world map with routes between cities'
          : 'The stand reads Away days',
      );
    };
    const startWave = (at: number, dir: number) => {
      shared.uWave.value.set(at, 1);
      waveSpeed = 0.15 * dir;
      cheer = Math.max(cheer, 0.4);
    };

    // ---- Where the visitor is: driving, or looking at something they hit ----
    const drive = buildDrive();
    const hud = buildHud(ctx, TARGETS, {
      choose,
      back: () => enter('roam'),
      pad(x, y) {
        drive.pad.forward = -y;
        drive.pad.turn = -x;
      },
    });
    let stop: Stop = 'intro';
    /** Seconds since the camera arrived at the current stop. */
    let stayed = 0;
    let played = 0;
    const isProject = (at: string): at is Slug => at in REACT;
    const roaming = () => stop === 'roam' || stop === 'intro';

    /** What each project does when it is hit, or tapped once it is open. */
    const REACT: Record<Slug, () => void> = {
      'smart-hydro': () => hydro.push(260),
      odyssey: flipTifo,
      'beautiful-you'() {
        wipeTouched = false;
        stayed = 0;
      },
      wishwreath: () => sub.nudge(),
      stride() {
        runTouched = false;
        stayed = 0;
      },
    };

    /** The address keeps up, so Back from a case study returns to the same place. */
    function setHash(hash: string): void {
      history.replaceState(history.state, '', location.pathname + location.search + hash);
    }
    function enter(to: Stop, focus = true): void {
      if (to === stop) return;
      const left = stop;
      stop = to;
      stayed = 0;
      runTouched = wipeTouched = false;
      drive.release();
      // The free kick is taken from its own spot, so the cannon rolls up to it.
      drive.park(to === 'contact' ? FREE_KICK : null);
      if (left === 'odyssey') tifo.flip(false);
      if (left === 'wishwreath') {
        sub.turn.set(0);
        sub.release();
      }
      if (left === 'contact') shot.reset();
      if (to === 'odyssey') tifo.flip(true);
      else if (isProject(to)) REACT[to]();
      hud.show(to, focus);
      setHash(to === 'intro' ? '' : to === 'roam' ? '#work' : `#${to}`);
    }

    function land(place: Place): void {
      cheer = Math.max(cheer, 0.8);
      if (!ctx.reduced) rig.shake(0.3);
      const first = hud.found(place);
      if (first) {
        hits++;
        score++;
        setScore();
        pulse = Math.max(pulse, 0.45);
      }
      const all = first && hits === hud.order.length;
      if (all) {
        party = 1;
        weather.fire();
        startWave(0.25, 1);
      }
      put(
        {
          main: all ? 'CLEAN SWEEP' : 'ON TARGET',
          top: `${HOME} ${score}  ${AWAY} 0`,
          loud: true,
        },
        all ? 6 : 2.6,
        true,
      );
      // Another ball got there first.
      if (!roaming()) return;
      ctx.announce(`On target. ${hud.nameOf(place)} is open.`);
      enter(place);
    }
    const fireAt = (place: Place) => cannon.fire(TARGETS[place].at.clone(), () => land(place));
    /** From the team sheet: turn to face it and fire, or go straight there from another one. */
    function choose(place: Place): void {
      if (!roaming()) return enter(place);
      if (stop === 'intro') enter('roam', false);
      drive.face(TARGETS[place].at, () => fireAt(place));
    }

    // ---- Aiming ----
    const ray = new Raycaster();
    const grass = new Plane(new Vector3(0, 1, 0), 0);
    /** Where the mouse is over the pitch, or null for touch and keyboard. */
    let mouse: { x: number; y: number } | null = null;
    let locked: Place | null = null;
    /** The spot a point on screen is over: the grass, or a long way off. */
    const sight = (x: number, y: number, out: Vector3) => {
      ray.setFromCamera(new Vector2(x, y), rig.camera);
      const hit = ray.ray.intersectPlane(grass, out);
      if (!hit || hit.distanceTo(rig.camera.position) > 75) ray.ray.at(75, out);
      return out;
    };
    /** The target under a point on screen. */
    const under = (x: number, y: number): Place | null => {
      const px = (x * 0.5 + 0.5) * ctx.width;
      const py = (0.5 - y * 0.5) * ctx.height;
      let best: Place | null = null;
      let near = 1;
      for (const s of hud.seen) {
        const d = Math.hypot(s.x - px, s.y - py) / (s.r * 1.15);
        if (d < near) [near, best] = [d, s.place];
      }
      return best;
    };
    /** The target the cannon is most nearly facing. */
    const ahead = (): Place | null => {
      let best: Place | null = null;
      let near = ctx.width * (ctx.width < ctx.height ? 0.4 : 0.2);
      for (const s of hud.seen) {
        const d = Math.abs(s.x - ctx.width / 2);
        if (d < near) [near, best] = [d, s.place];
      }
      return best;
    };
    function fire(x?: number, y?: number): void {
      // Nothing is lined up yet on the opening screen, so the first press only takes the pitch.
      if (stop === 'intro') return enter('roam', false);
      const place = x === undefined || y === undefined ? locked : under(x, y);
      cheer = Math.max(cheer, 0.3);
      if (place) return fireAt(place);
      cannon.fire(sight(x ?? 0, y ?? 0.12, new Vector3()), null);
      ctx.announce('Missed. Go again.');
    }

    // ---- Keys and links ----
    const listening = new AbortController();
    const { signal: until } = listening;
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
        if (document.querySelector('dialog[open]')) return;
        if (e.code === 'Escape' && !roaming()) return enter('roam');
        const on = e.target instanceof Element ? e.target : document.body;
        if (!roaming() || on.closest('input, select, textarea')) return;
        if (drive.key(e.code, true)) {
          e.preventDefault();
          hud.leaveSheet();
          if (stop === 'intro') {
            // Taking the pitch lets go of every key, so press this one again.
            enter('roam', false);
            drive.key(e.code, true);
          }
        } else if (e.code === 'Space' && !on.closest('a, button, summary')) {
          e.preventDefault();
          if (!e.repeat) fire();
        }
      },
      { signal: until },
    );
    window.addEventListener('keyup', (e) => drive.key(e.code, false), { signal: until });
    window.addEventListener('blur', () => drive.release(), { signal: until });
    // Links to parts of the page go to where those parts are in here.
    document.addEventListener(
      'click',
      (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        const link = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[href]');
        if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
        const to = link.hash === '#contact' ? 'contact' : link.hash === '#work' ? 'roam' : null;
        if (!to) return;
        e.preventDefault();
        enter(to);
      },
      { signal: until },
    );

    // ---- Every frame ----
    const adjust = (pos: Vector3, to: Vector3): number => {
      const tall = ctx.width / ctx.height < 0.8;
      if (stop === 'wishwreath') {
        // Swing round the present, dipping a little as the camera passes the side.
        const c = Math.cos(sub.turn.x);
        const s = Math.sin(sub.turn.x);
        const dx = pos.x - SUB.x;
        const dz = pos.z - SUB.z;
        pos.x = SUB.x + dx * c + dz * s;
        pos.z = SUB.z - dx * s + dz * c;
        pos.y += Math.abs(s) * 0.7;
      } else if (stop === 'odyssey' && tall && !ctx.reduced) {
        // A phone only fits half the map, so it pans the length of the stand.
        const pan = Math.sin(time * 0.3) * 15;
        pos.z += pan;
        to.z += pan;
      } else if (stop === 'contact' && !ctx.reduced) {
        // Push in behind the ball, then crane up to the screen when it goes in.
        const fly = shot.phase === 'ready' ? 0 : 1;
        chase = damp(chase, fly, fly ? 3.2 : 4, dtNow);
        const up = smoothstep(0, 1, partyCam);
        pos.z -= chase * 4.6;
        pos.y += chase * 0.35 + up * 1.2;
        to.lerp(
          aimV.set(shot.pos.x * 0.45, clamp(shot.pos.y * 0.5 + 1.2, 1, 5), -52.5),
          chase * 0.55 * (1 - up),
        );
        to.lerp(aimV.set(0, tall ? 27 : 13.2, -72), up);
        return lerp(1, lerp(0.9, 1.55, up), chase);
      }
      return 1;
    };
    /** Pressed while the camera was still arriving: strike it once we are there. */
    let early = false;
    const takeShot = () => {
      if (rig.settled) shot.shoot();
      else early = true;
    };
    let chase = 0;
    let partyCam = 0;
    let dtNow = 0;
    let dimmer = 1;
    let dry = 0;
    let runShow = 0;
    const aimV = new Vector3();
    const p = new Vector3();
    const col = new Color();
    const hazeDark = new Color(0.0012, 0.0025, 0.0042);
    const hazeLit = new Color(0.0065, 0.0115, 0.0165);

    function lampLevel(i: number, t: number): number {
      const s = t - FIRE[i];
      if (s <= 0) return 0;
      // Only ever brighter: four lamps flickering would flash faster than is safe to watch.
      return smoothstep(0, 0.5, s) * (0.42 + 0.58 * smoothstep(0.1, 1.5, s));
    }

    /** Points the barrel: at the free kick, the mouse, or whatever is ahead. */
    function aim(): void {
      if (stop === 'contact') cannon.aim.copy(SPOT).add(shot.way);
      else if (cannon.busy || !roaming()) return;
      else if (locked) cannon.aim.copy(TARGETS[locked].at);
      else if (mouse) sight(mouse.x, mouse.y, cannon.aim);
      else {
        cannon.aim
          .set(-Math.sin(drive.yaw), 0, -Math.cos(drive.yaw))
          .multiplyScalar(40)
          .add(drive.pos)
          .setY(8);
      }
    }

    function update(f: Frame): void {
      const { dt } = f;
      dtNow = dt;
      time = f.time;
      shared.uTime.value = time;
      if (rig.settled) stayed += dt;
      if (stop !== 'intro') played += dt;

      // Lights: strike on arrival, pulse for goals, dip for a check.
      heroOn += dt;
      if (varLeft > 0) {
        varLeft -= dt;
        if (varLeft <= 0) celebrateAfterCheck();
      }
      pulse = damp(pulse, 0, 1.6, dt);
      party = Math.max(0, party - dt / 5);
      // Stay on the net for a moment, then crane up to the screen.
      const lookUp =
        shot.phase !== 'ready' && ((party > 0.12 && party < 0.8) || (varLeft > 0 && varLeft < 1.7));
      partyCam = damp(partyCam, lookUp ? 1 : 0, lookUp ? 1.8 : 3, dt);
      const strobe = pulse * (0.55 + 0.45 * Math.sin(time * 14));
      shared.uPulse.value = ctx.reduced ? pulse * 0.3 : Math.max(0, strobe);
      dimmer = damp(dimmer, varLeft > 0 ? 0.55 : 1, 6, dt);
      let sum = 0;
      LAMPS.forEach((_, i) => {
        const l = lampLevel(i, heroOn) * dimmer;
        shared.uLamp.value.setComponent(i, l);
        lights[i].intensity = l * 1.15 * (1 + shared.uPulse.value * 0.4);
        sum += l / 4;
      });
      fill.intensity = 0.12 + sum * 0.5;
      scene.environmentIntensity = 0.05 + sum * 0.62;
      shared.uHaze.value.lerpColors(hazeDark, hazeLit, sum);
      fog.color.copy(shared.uHaze.value);

      // Codes
      const k = code.step(dt);
      shared.uCode.value = clamp(k);
      codeR = damp(codeR, rugby ? 100 : 0, 2.3, dt);
      if (ctx.reduced) codeR = rugby ? 100 : 0;
      shared.uCodeR.value = codeR;
      goals.code(Math.max(0, k));
      ball.morph.value = clamp(k, 0, 1.12);
      col.copy(KIT.football.a);
      shared.uKitA.value.copy(col.lerp(KIT.rugby.a, clamp(k)));
      col.copy(KIT.football.b);
      shared.uKitB.value.copy(col.lerp(KIT.rugby.b, clamp(k)));

      // Crowd
      cheer = damp(cheer, 0, 0.42, dt);
      const quiet = stop === 'wishwreath' && sub.atTheirEnd;
      hype = damp(hype, quiet ? 0 : clamp(0.3 + cheer * 0.9), 3.5, dt);
      shared.uHype.value = ctx.reduced ? 0.1 : hype;
      const wave = shared.uWave.value;
      wave.x += waveSpeed * dt;
      wave.y = damp(wave.y, 0, Math.abs(waveSpeed) > 0.01 ? 0.16 : 0.02, dt);

      // Set pieces: all of them are out there, all of the time.
      const tower = stop === 'smart-hydro';
      const flow = hydro.step(dt, ctx.reduced);
      if (flow > 0.3) watered = clamp(watered + dt / 4.5);
      else watered = clamp(watered - dt / 60);
      dry = damp(dry, tower ? 1 : 0, 3, dt);
      pitch.dry.value = (1 - watered) * dry;
      pitch.wet.value = damp(pitch.wet.value, flow, 0.9, dt);
      shared.uSignal.value = damp(shared.uSignal.value, signal || !tower ? 1 : 0, 3.4, dt);

      tifo.step(dt, 1);
      shared.uTifo.value = 1;

      // The big screen shows Beautiful You, unless there is something to shout about.
      screens.mode(stop === 'intro' || stop === 'contact' || (boardHold > 0 && roaming()));
      if (!wipeTouched) {
        const w = stop === 'beautiful-you' ? smoothstep(0.4, ctx.reduced ? 0.5 : 4, stayed) : 1;
        if (Math.abs(w - screens.wipe.target) > 0.004) {
          screens.wipe.target = w;
          ctx.syncControl('beautiful-you', 'wipe', Math.round(w * 100));
        }
      }
      screens.step(dt);
      sub.step(dt, 1, time);
      if (!runTouched) {
        const w = stop === 'stride' ? smoothstep(0, ctx.reduced ? 0.1 : 7, stayed) : 1;
        if (Math.abs(w - run.progress) > 0.004) {
          run.set(w);
          ctx.syncControl('stride', 'run', Math.round(w * 100));
        }
      }
      // From a distance the run glows over the pitch; up close it would hide everything else.
      const away = Math.hypot(rig.camera.position.x + 1, rig.camera.position.z + 20);
      const glow = roaming() ? 0.08 + 0.6 * smoothstep(16, 42, away) : stop === 'stride' ? 1 : 0;
      runShow = damp(runShow, glow, 3, dt);
      run.step(dt, runShow);

      // The cannon
      const kicking = stop === 'contact';
      const was = p.copy(drive.pos);
      drive.step(dt, stop === 'roam', ctx.reduced);
      const moved = Math.hypot(was.x - drive.pos.x, was.z - drive.pos.z);
      cannon.roll(moved * (drive.speed < 0 ? -1 : 1));
      const gun = cannon.gun;
      gun.position.copy(drive.pos);
      gun.rotation.y = drive.yaw;
      gun.position.y =
        ctx.reduced || moved < 0.005
          ? 0
          : Math.abs(Math.sin(time * 19)) * 0.012 * drive.speed * 0.2;

      // The free kick
      near8 = damp(near8, kicking ? 1 : 0, 4, dt);
      if (!kicking) early = false;
      else if (early && rig.settled) {
        early = false;
        shot.shoot();
      }
      shot.step(dt, near8, k);
      // Until it is fired, the last ball is down the barrel.
      const out = shot.phase !== 'ready';
      ball.group.visible = out;
      const at = ball.mesh.position;
      ball.halo.position.copy(at);
      const camD = at.distanceTo(rig.camera.position);
      const glowUp = smoothstep(14, 46, camD);
      (ball.halo.material as ShaderMaterial).uniforms.uAmt.value = glowUp * 1.3;
      ball.halo.scale.setScalar(BALL_R * 1.1 + camD * 0.0062);
      ball.halo.visible = glowUp > 0.01;

      // Scoreboard and bug
      boardHold -= dt;
      if (boardHold <= 0) {
        if (kicking)
          put({
            top: `${HOME} ${score}  ${AWAY} 0`,
            main: rugby ? 'CONVERSION' : 'FREE KICK',
            sub: 'ONE LAST SHOT',
          });
        else put({ top: 'TONIGHT', main: `${HOME} v ${AWAY}`, sub: rugby ? 'GO BOKKE' : 'COYG' });
      }
      const secs = Math.floor(played);
      const label = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
      if (label !== clockEl.textContent) clockEl.textContent = label;
      // The big screen is often out of shot when a ball lands, so the bug says it too.
      const line = boardHold > 0 ? boardLine : `${hits} of ${hud.order.length} targets hit`;
      if (touchEl.textContent !== line) touchEl.textContent = line;

      rig.update({
        w: ctx.width,
        h: ctx.height,
        time,
        dt,
        reduced: ctx.reduced,
        px: f.pointerX,
        py: f.pointerY,
        stop,
        station: f.stations.find((s) => s.slug === stop),
        gun: { pos: drive.pos, yaw: drive.yaw, tilt: drive.tilt, speed: drive.speed },
        adjust,
      });
      const cam = rig.camera.position;
      // Out of the way when it would be standing in the shot.
      gun.visible =
        roaming() ||
        kicking ||
        (cam.distanceTo(gun.position) > 9 &&
          gun.position.distanceTo(TARGETS[stop as Place].at) > 9);

      hud.step(rig.camera, stop === 'roam' && rig.settled, locked);
      locked = stop === 'roam' ? ((mouse && under(mouse.x, mouse.y)) ?? ahead()) : null;
      aim();
      cannon.step(dt, rig.camera, locked && TARGETS[locked], locked ? 1 : 0);

      // Floodlight shadows
      const c = pitch.casters;
      c[0].set(at.x, at.z, out ? BALL_R : 0, BALL_R * 2);
      pitch.lifts[0] = Math.max(0, at.y - BALL_R);
      c[1].set(TOWER.x, TOWER.z, 1.35, 7.8);
      c[2].set(-32.4, -10.6, 0.55, 2.9);
      c[3].set(SUB.x, SUB.z, 0.95, 1.9);
      if (stop === 'about') c[4].set(34, -HALF_L, 0.03, 1.7);
      else c[4].set(gun.position.x, gun.position.z, gun.visible ? 0.62 : 0, 1.2);
      shot.casters([c[5], c[6], c[7], c[8]], near8, clamp(k));
      weather.step(dt);

      // Grass blades only near low cameras.
      const low = smoothstep(7, 2.6, cam.y);
      const size = high ? 9 : 6;
      p.copy(rig.to)
        .sub(cam)
        .setY(0)
        .normalize()
        .multiplyScalar(size * 0.82);
      pitch.focus(p.add(cam), low * size);
    }
    function celebrateAfterCheck(): void {
      celebrate();
      put(
        {
          main: rugby ? 'IT STANDS' : 'GOAL STANDS',
          top: `${rugby ? 'TMO' : 'VAR'} CHECK COMPLETE`,
          sub: `${HOME} ${score}  ${AWAY} 0`,
          loud: true,
        },
        5,
        true,
      );
      ctx.announce(
        `${rugby ? 'TMO' : 'VAR'} check complete: ${rugby ? 'conversion' : 'goal'} stands`,
      );
    }

    const goalPlane = new Plane(new Vector3(0, 0, 1), HALF_L);
    const hit = new Vector3();
    let dragged = 0;

    // Straight to whatever the address asks for: a link to contact, or Back from a case study.
    const wanted = location.hash.slice(1);
    const first = wanted === 'work' ? 'roam' : wanted;
    if (first !== 'intro' && (STOPS as readonly string[]).includes(first)) {
      heroOn = 9;
      enter(first as Stop, false);
    } else hud.show('intro', false);

    return {
      update,
      render: draw,
      resize(w, h) {
        const dpr = Math.min(renderer.getPixelRatio(), high ? 1.25 : 2);
        post?.resize(w, h, dpr);
      },
      pointer(i) {
        if (i.type === 'down') dragged = 0;
        if (i.type === 'drag') dragged += Math.abs(i.dx) + Math.abs(i.dy);
        const moved = dragged > 8;
        if (i.type === 'tap' && isProject(i.zone)) REACT[i.zone]();
        switch (i.zone) {
          case 'hero':
            if (i.type === 'tap') enter('roam', false);
            return false;
          case 'pitch':
            if (!roaming()) return false;
            if (!ctx.isTouch) mouse = { x: i.x, y: i.y };
            if (i.type === 'drag') drive.look(i.dx, i.dy);
            else if (i.type === 'tap') fire(i.x, i.y);
            return i.type === 'down';
          case 'smart-hydro':
            if (i.type === 'drag') hydro.push(i.dx);
            return true;
          case 'odyssey':
            if (i.type === 'drag') {
              // Dragging along the stand carries the wave with it; letting go sends it round.
              const z = -18 + i.x * 40;
              shared.uWave.value.set(-z / 470, 1);
              waveSpeed = damp(waveSpeed, clamp(-i.dx * 0.03, -0.2, 0.2), 6, 0.016);
            } else if (i.type === 'up' && moved)
              startWave(shared.uWave.value.x, waveSpeed < 0 ? -1 : 1);
            return true;
          case 'beautiful-you':
            if (i.type === 'drag') {
              wipeTouched = true;
              screens.wipe.target = clamp(screens.wipe.target + i.dx / (ctx.width * 0.42));
              ctx.syncControl('beautiful-you', 'wipe', Math.round(screens.wipe.target * 100));
            }
            return true;
          case 'wishwreath':
            if (i.type === 'drag') sub.drag(i.dx);
            else if (i.type === 'cancel' || (i.type === 'up' && moved)) sub.release();
            return true;
          case 'stride':
            if (i.type === 'drag') {
              runTouched = true;
              run.set(run.progress + i.dx / (ctx.width * 0.6));
              ctx.syncControl('stride', 'run', Math.round(run.progress * 100));
            }
            return true;
          case 'contact':
            if (i.type === 'drag') shot.aimBy(i.dx * 0.011, -i.dy * 0.011);
            else if (i.type === 'up' && moved) takeShot();
            else if (i.type === 'tap') {
              ray.setFromCamera(new Vector2(i.x, i.y), rig.camera);
              if (
                ray.ray.intersectPlane(goalPlane, hit) &&
                hit.y > 0 &&
                Math.abs(hit.x) < 6 &&
                hit.y < 11
              ) {
                shot.aimAt(hit.x, hit.y);
                ctx.syncControl('contact', 'aim', Math.round(shot.aim.x * 10) / 10);
                takeShot();
              }
            }
            return true;
          case 'about':
            if (i.type === 'tap') startWave(0.2, 1);
            return false;
          default:
            return false;
        }
      },
      controls: {
        hero: [
          { kind: 'button', id: 'start', label: 'Take the pitch', onPress: () => enter('roam') },
        ],
        pitch: [
          {
            kind: 'toggle',
            id: 'codes',
            label: 'Switch codes',
            value: false,
            onChange: switchCodes,
          },
          { kind: 'button', id: 'fire', label: 'Fire', onPress: () => fire() },
        ],
        'smart-hydro': [
          {
            kind: 'toggle',
            id: 'water',
            label: 'Water the pitch',
            value: false,
            onChange(on) {
              hydro.water(on);
              ctx.announce(on ? 'Sprinklers on' : 'Sprinklers off');
            },
          },
          {
            kind: 'toggle',
            id: 'signal',
            label: 'Cut the signal',
            value: false,
            onChange: (cut) => setSignal(!cut),
          },
        ],
        odyssey: [
          { kind: 'button', id: 'flip', label: 'Flip the tifo', onPress: flipTifo },
          { kind: 'button', id: 'wave', label: 'Start a wave', onPress: () => startWave(0.92, 1) },
        ],
        'beautiful-you': [
          {
            kind: 'range',
            id: 'wipe',
            label: 'Wipe',
            value: 0,
            min: 0,
            max: 100,
            step: 1,
            format: (n) => `${n}% new design`,
            onChange(n) {
              wipeTouched = true;
              screens.wipe.target = n / 100;
            },
          },
        ],
        wishwreath: [
          {
            kind: 'button',
            id: 'ends',
            label: 'Change ends',
            onPress() {
              sub.change();
              ctx.announce(
                sub.atTheirEnd
                  ? 'Their end: the board is blank'
                  : 'Family end: the board says bought',
              );
            },
          },
        ],
        stride: [
          {
            kind: 'range',
            id: 'run',
            label: 'Replay the run',
            value: 0,
            min: 0,
            max: 100,
            step: 1,
            format: (n) => `${n}%`,
            onChange(n) {
              runTouched = true;
              run.set(n / 100);
            },
          },
        ],
        contact: [
          { kind: 'button', id: 'shoot', label: 'Take the shot', onPress: () => takeShot() },
          {
            kind: 'range',
            id: 'aim',
            label: 'Aim',
            value: 2.7,
            min: -4,
            max: 4,
            step: 0.1,
            format: (n) =>
              Math.abs(n) < 0.4
                ? 'Centre'
                : `${Math.abs(n).toFixed(1)} metres ${n < 0 ? 'left' : 'right'}`,
            onChange: (n) => shot.aimAt(n, shot.aim.y),
          },
        ],
      },
      hints: {
        pitch: ctx.isTouch
          ? 'Left thumb to roll. Drag to look, tap to fire.'
          : 'W A S D to roll. Drag to look, click to fire.',
        'smart-hydro': 'Drag to spin the tower',
        odyssey: 'Drag to send a wave',
        'beautiful-you': 'Drag to wipe',
        wishwreath: 'Drag to change ends',
        stride: 'Drag to replay the run',
        contact: 'Drag to aim, let go to shoot',
      },
      dispose() {
        listening.abort();
        if (location.hash) setHash('');
        hud.dispose();
        delete root.dataset.matchCode;
        bug.remove();
        disposeTree(scene);
        ground.dispose();
        screens.dispose();
        hydro.dispose();
        run.dispose();
        env.dispose();
        post?.dispose();
        scene.environment = null;
        renderer.toneMapping = NoToneMapping;
      },
    };
  },
};
export default world;

function buildPost(width: number, height: number, ratio: number) {
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
  const bloom = new UnrealBloomPass(new Vector2(width / 2, height / 2), 0.34, 0.5, 1.0);
  // The pass reads its picture from, and adds the glow back to, the same target. Smoothing the
  // full-size picture a second time for that is slow, so it reads ours, writes its last step to a
  // single spare pixel, and the grade below adds the glow.
  const spare = new WebGLRenderTarget(1, 1);
  Object.defineProperty(bloom.highPassUniforms, 'tDiffuse', {
    value: {
      get value() {
        return target.texture;
      },
      set value(_) {
        // Every frame the pass tries to point this at the spare instead.
      },
    },
  });
  const grade = new ShaderMaterial({
    uniforms: {
      uTex: { value: target.texture },
      uGlow: { value: bloom.renderTargetsHorizontal[0].texture },
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uAspect: { value: 1 },
    },
    vertexShader:
      'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */ `
    uniform sampler2D uTex, uGlow; uniform float uTime, uPulse, uAspect; varying vec2 vUv;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){
      vec2 c = vUv - .5; float r = dot(c, c);
      // A little lens fringing at the edges, as you'd get from a long TV zoom.
      vec2 o = c * r * .006;
      vec3 t = vec3(texture2D(uTex, vUv + o).r, texture2D(uTex, vUv).g, texture2D(uTex, vUv - o).b);
      t += vec3(texture2D(uGlow, vUv + o).r, texture2D(uGlow, vUv).g, texture2D(uGlow, vUv - o).b);
      t *= 1. - r * .95;
      float l = dot(t, vec3(.2126, .7152, .0722));
      t = mix(vec3(l), t, 1.12);
      t *= mix(vec3(.90, 1.0, 1.08), vec3(1.05, 1., .95), smoothstep(.0, .55, l));
      t += (h(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .011 * (.4 + l);
      gl_FragColor = vec4(max(t, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new FullScreenQuad(grade);
  const resize = (w: number, h: number, dpr: number) => {
    const x = Math.max(2, Math.round(w * dpr));
    const y = Math.max(2, Math.round(h * dpr));
    target.setSize(x, y);
    bloom.setSize(x / 1.5, y / 1.5);
  };
  resize(width, height, Math.min(ratio, 1.25));
  return {
    target,
    resize,
    render(
      renderer: Parameters<typeof bloom.render>[0],
      scene: Scene,
      camera: Parameters<typeof renderer.render>[1],
      time: number,
      pulse: number,
    ) {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      bloom.strength = 0.34 + pulse * 0.08;
      bloom.render(renderer, spare, spare, 0, false);
      renderer.setRenderTarget(null);
      grade.uniforms.uTime.value = time;
      quad.render(renderer);
    },
    dispose() {
      target.dispose();
      spare.dispose();
      bloom.dispose();
      grade.dispose();
      quad.dispose();
    },
  };
}
