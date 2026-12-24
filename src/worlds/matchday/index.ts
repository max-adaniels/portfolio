// Matchday: a floodlit ground on a clear night, and you are the cannon. Each project has a target;
// put a football through it and the card says what the project is about.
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
import type { Control, Frame, Slug, StationState, WorldModule } from '../types';
import { BALL_R, buildBall, SPOT } from './ball';
import { buildCamera } from './camera';
import { buildCannon, type Target } from './cannon';
import { FONT, HALF_L, KIT, LAMPS, makeShared, Spring } from './common';
import { buildGoals, buildShot, type Outcome } from './goal';
import { buildGround } from './ground';
import { buildHydro, TOWER } from './hydro';
import { buildPitch } from './pitch';
import { buildRun } from './run';
import { buildScreens, type Board } from './screen';
import { buildSub, SUB } from './sub';
import { buildTifo } from './tifo';
import { buildWeather } from './weather';

const HOME = 'SIMPLE';
const AWAY = 'COMPLICATED';
const TOUCHES = {
  football: [
    'Kick-off',
    'Roll it out',
    'First shot',
    'Top tier',
    'Big screen',
    'Short range',
    'From the gantry',
    'Reload',
    'Free kick',
  ],
  rugby: [
    'Kick-off',
    'Roll it out',
    'First shot',
    'Top tier',
    'Big screen',
    'Short range',
    'From the gantry',
    'Reload',
    'Conversion',
  ],
};
/** What to aim at, at each project. */
const TARGETS: Record<Slug, Target> = {
  'smart-hydro': { at: new Vector3(TOWER.x, 4.4, TOWER.z), r: 1.7 },
  odyssey: { at: new Vector3(56, 17, -18), r: 8 },
  'beautiful-you': { at: new Vector3(0, 17.2, -83), r: 7 },
  wishwreath: { at: new Vector3(SUB.x, 1.15, SUB.z), r: 1.15 },
  stride: { at: new Vector3(-1, 0.3, -20), r: 6 },
};
/** Where the cannon sits: a spot on the pitch, or a place on screen and metres in front of the camera. */
type Post = { at: Vector3 } | { x: number; y: number; far: number };
const POSTS: { wide: Post; tall: Post }[] = [
  { wide: { x: 0.44, y: -0.42, far: 7 }, tall: { x: 0.3, y: 0.2, far: 9 } },
  { wide: { at: new Vector3(0.9, 0, 3.6) }, tall: { at: new Vector3(-0.6, 0, 3.6) } },
  { wide: { x: -0.12, y: -0.5, far: 8.6 }, tall: { x: -0.1, y: -0.4, far: 9.5 } },
  ...Array.from({ length: 4 }, () => ({
    wide: { x: 0, y: -0.5, far: 5.4 },
    tall: { x: 0, y: -0.36, far: 7.5 },
  })),
  { wide: { x: 0.66, y: -0.5, far: 6 }, tall: { x: 0.5, y: 0.1, far: 8 } },
  { wide: { at: new Vector3(0, 0, SPOT.z + 1.7) }, tall: { at: new Vector3(0, 0, SPOT.z + 1.7) } },
];
/** How noisy the ground is at each stop. */
const NOISE = [0.34, 0.2, 0.12, 0.42, 0.18, 0.22, 0.3, 0.2, 0.42];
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
    const kitName = () => (rugby ? 'rugby' : 'football');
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

    // ---- The cannon ----
    const ray = new Raycaster();
    const plane = new Plane();
    const facing = new Vector3();
    /** The project cards. Each one stays shut until its target has been hit. */
    const cards = new Map(
      [...document.querySelectorAll<HTMLElement>('.waypoint-row')].map(
        (row) => [row.dataset.slug as Slug, row] as const,
      ),
    );
    const REACT: Record<Slug, () => void> = {
      'smart-hydro': () => hydro.push(260),
      odyssey: flipTifo,
      'beautiful-you'() {
        wipeTouched = true;
        screens.wipe.target = 1;
        ctx.syncControl('beautiful-you', 'wipe', 100);
      },
      wishwreath: () => sub.nudge(),
      stride() {
        runTouched = true;
        run.set(1);
        ctx.syncControl('stride', 'run', 100);
      },
    };
    const land = (slug: Slug) => {
      REACT[slug]();
      cheer = Math.max(cheer, 0.8);
      if (!ctx.reduced) rig.shake(0.3);
      const card = cards.get(slug);
      if (!card || card.dataset.hit === 'true') return;
      card.dataset.hit = 'true';
      pulse = Math.max(pulse, 0.45);
      score += 1;
      setScore();
      put({ main: 'ON TARGET', top: `${HOME} ${score}  ${AWAY} 0`, loud: true }, 2.6, true);
      ctx.announce(`On target. ${card.dataset.title} is open.`);
    };
    /** Where a point on screen is, level with the target. */
    const sight = (x: number, y: number, at: Vector3, out: Vector3) => {
      ray.setFromCamera(new Vector2(x, y), rig.camera);
      plane.setFromNormalAndCoplanarPoint(rig.camera.getWorldDirection(facing), at);
      if (!ray.ray.intersectPlane(plane, out)) out.copy(at);
      out.y = Math.max(out.y, 0.1);
      return out;
    };
    const fireAt = (slug: Slug, x?: number, y?: number) => {
      const { at, r } = TARGETS[slug];
      const to = x === undefined || y === undefined ? at.clone() : sight(x, y, at, new Vector3());
      const good = to.distanceTo(at) <= r * 1.15;
      cannon.fire(to, good ? () => land(slug) : null);
      cheer = Math.max(cheer, 0.3);
      if (!good) ctx.announce('Missed. Go again.');
    };
    const fireButton = (slug: Slug): Control => ({
      kind: 'button',
      id: 'fire',
      label: 'Fire',
      onPress: () => fireAt(slug),
    });
    /** Where the pointer is over a project's stage, or null to rest on the target. */
    let look: { slug: Slug; x: number; y: number } | null = null;
    const isProject = (zone: string): zone is Slug => zone in TARGETS;

    const spots = [new Vector3(), new Vector3()];
    const headings = [0, 0];
    /** Puts the cannon in front of the camera, or on its mark when the camera comes to it. */
    function place(smooth: number, stations: readonly StationState[], near: (i: number) => number) {
      const camera = rig.camera;
      const tall = ctx.width / ctx.height < 0.8;
      const from = clamp(Math.floor(smooth), 0, 7);
      const high_ = smoothstep(4, 8, camera.position.y);
      camera.getWorldDirection(facing);
      const heading = Math.atan2(-facing.x, -facing.z);
      for (const n of [0, 1]) {
        const post = POSTS[from + n][tall ? 'tall' : 'wide'];
        if ('at' in post) {
          spots[n].copy(post.at);
          headings[n] = 0;
          continue;
        }
        const st = stations[from + n - 2];
        const x = (st?.stageX ?? 0) + post.x;
        const y = st && tall ? st.stageY + post.y : post.y;
        ray.setFromCamera(new Vector2(x, y), camera);
        spots[n]
          .copy(ray.ray.direction)
          .multiplyScalar(post.far / ray.ray.direction.dot(facing))
          .add(camera.position);
        spots[n].y = (spots[n].y - 0.9) * high_;
        headings[n] = heading;
      }
      const e = smoothstep(0.06, 0.94, clamp(smooth - from));
      const gun = cannon.gun;
      gun.position.lerpVectors(spots[0], spots[1], e);
      const turn = Math.atan2(
        Math.sin(headings[1] - headings[0]),
        Math.cos(headings[1] - headings[0]),
      );
      gun.rotation.set(
        Math.asin(facing.y) * 0.55 * high_ * (1 - near(1)),
        headings[0] + turn * e,
        0,
        'YXZ',
      );
      cannon.deck.visible = high_ > 0.5;
    }
    function point(smooth: number, stations: readonly StationState[], dt: number) {
      const stop = clamp(Math.round(smooth), 0, 8);
      const st = stations[stop - 2];
      const target = st ? TARGETS[st.slug] : null;
      if (stop === 8) cannon.aim.copy(SPOT).add(shot.way);
      else if (cannon.busy) {
        // Hold still until the ball has landed.
      } else if (st && look?.slug === st.slug) sight(look.x, look.y, target!.at, cannon.aim);
      else if (target) cannon.aim.copy(target.at);
      else {
        rig.camera.getWorldDirection(facing);
        cannon.aim
          .copy(rig.camera.position)
          .addScaledVector(facing, 60)
          .setY(stop === 1 ? 7 : 20);
      }
      const shut = st && cards.get(st.slug)?.dataset.hit !== 'true';
      // Scrolled well past without shooting: it goes off by itself, so nobody misses a project.
      if (st && shut && st.local > 0.55 && st.local < 1 && !cannon.busy) fireAt(st.slug);
      const arrived = st ? smoothstep(0.5, 0.15, Math.abs(smooth - stop)) : 0;
      cannon.step(dt, rig.camera, target, shut ? arrived : 0);
    }

    // ---- Every frame ----
    const adjust = (pos: Vector3, to: Vector3, near: (i: number) => number): number => {
      const tall = ctx.width / ctx.height < 0.8;
      let zoom = 1;
      const n5 = near(5);
      if (n5 > 0) {
        // Swing round the present, dipping a little as the camera passes the side.
        const a = sub.turn.x * n5;
        const dx = pos.x - SUB.x;
        const dz = pos.z - SUB.z;
        const c = Math.cos(a);
        const s = Math.sin(a);
        pos.x = SUB.x + dx * c + dz * s;
        pos.z = SUB.z - dx * s + dz * c;
        pos.y += Math.abs(s) * 0.7;
      }
      const n6 = near(6);
      if (n6 > 0) {
        const a = (view6 - 0.5) * 0.5 * n6;
        const dx = pos.x - to.x;
        const dz = pos.z - to.z;
        pos.x = to.x + dx * Math.cos(a) + dz * Math.sin(a);
        pos.z = to.z - dx * Math.sin(a) + dz * Math.cos(a);
      }
      const n3 = near(3);
      // A phone only fits half the map, so it pans the length of the stand.
      if (n3 > 0) pos.z += (view3 - 0.5) * (tall ? 34 : 9) * n3;
      if (n3 > 0 && tall) to.z += (view3 - 0.5) * 34 * n3;
      const n4 = near(4);
      if (n4 > 0) pos.z -= view4 * 5 * n4;
      const n2 = near(2);
      if (n2 > 0) pos.y += view2 * 1.1 * n2;
      if (near8 > 0.2 && !ctx.reduced) {
        // Push in behind the ball, then crane up to the screen when it goes in.
        const fly = shot.phase === 'ready' ? 0 : 1;
        chase = damp(chase, fly, fly ? 3.2 : 4, dtNow);
        const up = smoothstep(0, 1, partyCam);
        pos.z -= chase * 4.6 * near8;
        pos.y += (chase * 0.35 + up * 1.2) * near8;
        to.lerp(
          aimV.set(shot.pos.x * 0.45, clamp(shot.pos.y * 0.5 + 1.2, 1, 5), -52.5),
          chase * 0.55 * near8 * (1 - up),
        );
        to.lerp(aimV.set(0, tall ? 27 : 13.2, -72), up * near8);
        zoom = lerp(1, lerp(0.9, 1.55, up), chase * near8);
      }
      return zoom;
    };
    let playing = false;
    /** Pressed while the camera was still arriving: strike it once we are there. */
    let early = false;
    const takeShot = () => {
      if (playing) shot.shoot();
      else early = true;
    };
    let view2 = 0;
    let view3 = 0;
    let view4 = 0;
    let view6 = 0;
    let chase = 0;
    let partyCam = 0;
    let dtNow = 0;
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

    function update(f: Frame): void {
      const { smooth, dt } = f;
      dtNow = dt;
      time = f.time;
      shared.uTime.value = time;
      const near = (i: number) => smoothstep(1, 0.25, Math.abs(smooth - i));
      const local = (i: number) => clamp(f.stations[i - 2]?.local ?? 0);
      near8 = near(8);

      // Lights: strike on arrival, pulse for goals, dip for a check.
      heroOn = smooth > 0.3 ? Math.max(heroOn, 5) : heroOn + dt;
      if (varLeft > 0) {
        varLeft -= dt;
        if (varLeft <= 0) {
          put(
            {
              main: rugby ? 'IT STANDS' : 'GOAL STANDS',
              top: `${rugby ? 'TMO' : 'VAR'} CHECK COMPLETE`,
              loud: true,
            },
            5,
            true,
          );
          celebrateAfterCheck();
        }
      }
      pulse = damp(pulse, 0, 1.6, dt);
      party = Math.max(0, party - dt / 5);
      // Stay on the net for a moment, then crane up to the screen.
      const lookUp = (party > 0.12 && party < 0.8) || (varLeft > 0 && varLeft < 1.7);
      partyCam = damp(partyCam, lookUp ? 1 : 0, lookUp ? 1.8 : 3, dt);
      const strobe = pulse * (0.55 + 0.45 * Math.sin(time * 14));
      shared.uPulse.value = ctx.reduced ? pulse * 0.3 : Math.max(0, strobe);
      const dim = varLeft > 0 ? 0.55 : 1;
      dimmer = damp(dimmer, dim, 6, dt);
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
      const lo = NOISE[clamp(Math.floor(smooth), 0, 8)];
      const hi = NOISE[clamp(Math.ceil(smooth), 0, 8)];
      let want = lerp(lo, hi, smooth % 1) + cheer * 0.9;
      if (near(5) > 0.5 && sub.atTheirEnd) want = 0;
      hype = damp(hype, clamp(want), 3.5, dt);
      shared.uHype.value = ctx.reduced ? 0.1 : hype;
      const wave = shared.uWave.value;
      wave.x += waveSpeed * dt;
      wave.y = damp(wave.y, 0, Math.abs(waveSpeed) > 0.01 ? 0.16 : 0.02, dt);

      // Set pieces
      const n2 = near(2);
      hydro.show(smooth < 3.4);
      const flow = hydro.step(dt, ctx.reduced);
      if (flow > 0.3) watered = clamp(watered + dt / 4.5);
      else watered = clamp(watered - dt / 60);
      pitch.dry.value = (1 - watered) * n2;
      pitch.wet.value = damp(pitch.wet.value, flow, 0.9, dt);
      shared.uSignal.value = damp(
        shared.uSignal.value,
        signal || Math.abs(smooth - 2) > 0.75 ? 1 : 0,
        3.4,
        dt,
      );
      view2 = local(2);

      const n3 = smoothstep(1.05, 0.5, Math.abs(smooth - 3));
      tifo.step(dt, n3);
      shared.uTifo.value = smoothstep(0.3, 0.8, n3);
      view3 = local(3);

      view4 = local(4);
      screens.mode(!(smooth > 3.42 && smooth < 4.58));
      if (!wipeTouched) {
        const w = smoothstep(0.12, 0.82, local(4));
        if (Math.abs(w - screens.wipe.target) > 0.004) {
          screens.wipe.target = w;
          ctx.syncControl('beautiful-you', 'wipe', Math.round(w * 100));
        }
      }
      screens.step(dt);

      sub.step(dt, near(5), time);
      if (near(5) < 0.05 && sub.atTheirEnd) sub.turn.set(0);
      if (near(5) < 0.05) sub.release();

      if (!runTouched) {
        const w = smoothstep(0.04, 0.86, local(6));
        if (Math.abs(w - run.progress) > 0.004) {
          run.set(w);
          ctx.syncControl('stride', 'run', Math.round(w * 100));
        }
      }
      run.step(dt, near(6));
      view6 = local(6);

      // Ball
      playing = smooth > 7.9;
      if (!playing && shot.phase !== 'ready') shot.reset();
      if (playing && early) {
        early = false;
        shot.shoot();
      }
      if (smooth < 7) early = false;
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

      // Floodlight shadows
      const c = pitch.casters;
      c[0].set(at.x, at.z, out ? BALL_R : 0, BALL_R * 2);
      pitch.lifts[0] = Math.max(0, at.y - BALL_R);
      c[1].set(TOWER.x, TOWER.z, n2 > 0.02 ? 1.35 : 0, 7.8);
      c[2].set(-32.4, -10.6, n2 > 0.02 ? 0.55 : 0, 2.9);
      const n5 = near(5);
      c[3].set(SUB.x, SUB.z, n5 > 0.02 ? 0.95 * n5 : 0, 1.9);
      const gun = cannon.gun.position;
      if (near(7) > 0.02) c[4].set(34, -HALF_L, 0.03, 1.7);
      else c[4].set(gun.x, gun.z, gun.y < 0.05 ? 0.62 : 0, 1.2);
      shot.casters([c[5], c[6], c[7], c[8]], near8, clamp(k));
      weather.step(dt);

      // Scoreboard and bug
      boardHold -= dt;
      const stop = clamp(Math.round(smooth), 0, 8);
      const names = TOUCHES[kitName()];
      if (boardHold <= 0) {
        if (stop === 8)
          put({
            top: `${HOME} ${score}  ${AWAY} 0`,
            main: names[8].toUpperCase(),
            sub: 'ONE LAST SHOT',
          });
        else if (stop === 0)
          put({ top: 'TONIGHT', main: `${HOME} v ${AWAY}`, sub: rugby ? 'GO BOKKE' : 'COYG' });
        else put({ top: `${HOME} ${score}  ${AWAY} 0`, main: names[stop].toUpperCase() });
      }
      const secs = Math.floor(
        (clamp(smooth) === smooth && smooth < 0.02 ? 0 : smooth / 8) * 90 * 60,
      );
      const label = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
      if (label !== clockEl.textContent) clockEl.textContent = label;
      if (bug.dataset.stop !== String(stop)) bug.dataset.stop = String(stop);
      // The big screen is often out of shot when the ball goes in, so the bug says it too.
      const line = boardHold > 0 ? boardLine : names[stop];
      if (touchEl.textContent !== line) touchEl.textContent = line;

      rig.update({
        w: ctx.width,
        h: ctx.height,
        smooth,
        time,
        dt,
        reduced: ctx.reduced,
        px: f.pointerX,
        py: f.pointerY,
        stations: f.stations,
        adjust,
        drop: ctx.reduced ? 0 : (1 - smoothstep(0.7, 4.4, heroOn)) * smoothstep(0.35, 0, smooth),
      });

      place(smooth, f.stations, near);
      point(smooth, f.stations, dt);

      // Grass blades only near low cameras.
      const cam = rig.camera.position;
      const low = smoothstep(7, 2.6, cam.y);
      const size = high ? 9 : 6;
      p.copy(rig.to)
        .sub(cam)
        .setY(0)
        .normalize()
        .multiplyScalar(size * 0.82);
      pitch.focus(p.add(cam), low * size);
    }
    let dimmer = 1;
    function celebrateAfterCheck(): void {
      const held = boardHold;
      celebrate();
      put(
        {
          main: rugby ? 'IT STANDS' : 'GOAL STANDS',
          top: `${rugby ? 'TMO' : 'VAR'} CHECK COMPLETE`,
          sub: `${HOME} ${score}  ${AWAY} 0`,
          loud: true,
        },
        held,
      );
      ctx.announce(
        `${rugby ? 'TMO' : 'VAR'} check complete: ${rugby ? 'conversion' : 'goal'} stands`,
      );
    }

    const goalPlane = new Plane(new Vector3(0, 0, 1), HALF_L);
    const hit = new Vector3();
    let dragged = 0;

    const format = (n: number) => `${n}%`;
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
        if (isProject(i.zone)) {
          // The barrel follows a mouse; a finger only points when it taps.
          look = i.type === 'hover' ? { slug: i.zone, x: i.x, y: i.y } : ctx.isTouch ? null : look;
          if (i.type === 'tap') fireAt(i.zone, i.x, i.y);
        }
        switch (i.zone) {
          case 'hero':
            // Nothing to hit up there, but the crowd likes it.
            if (i.type === 'tap')
              cannon.fire(sight(i.x, i.y, new Vector3(0, 14, -60), new Vector3()), null);
            return false;
          case 'smart-hydro':
            if (i.type === 'drag') hydro.push(i.dx);
            return true;
          case 'odyssey':
            if (i.type === 'drag') {
              // Dragging along the stand carries the wave with it; letting go sends it round.
              const z = -18 + i.x * 40;
              shared.uWave.value.set(-z / 470, 1);
              waveSpeed = damp(waveSpeed, clamp(-i.dx * 0.03, -0.2, 0.2), 6, 0.016);
            } else if (i.type === 'up' && dragged > 8)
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
            else if (i.type === 'cancel' || (i.type === 'up' && dragged > 8)) sub.release();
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
            else if (i.type === 'up' && dragged > 8) takeShot();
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
          {
            kind: 'toggle',
            id: 'codes',
            label: 'Switch codes',
            value: false,
            onChange: switchCodes,
          },
        ],
        'smart-hydro': [
          fireButton('smart-hydro'),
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
          fireButton('odyssey'),
          { kind: 'button', id: 'flip', label: 'Flip the tifo', onPress: flipTifo },
          { kind: 'button', id: 'wave', label: 'Start a wave', onPress: () => startWave(0.92, 1) },
        ],
        'beautiful-you': [
          fireButton('beautiful-you'),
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
          fireButton('wishwreath'),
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
          fireButton('stride'),
          {
            kind: 'range',
            id: 'run',
            label: 'Replay the run',
            value: 0,
            min: 0,
            max: 100,
            step: 1,
            format,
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
        'smart-hydro': 'Hit the target. Drag to spin the tower',
        odyssey: 'Hit the target. Drag to send a wave',
        'beautiful-you': 'Hit the target. Drag to wipe',
        wishwreath: 'Hit the target. Drag to change ends',
        stride: 'Hit the target. Drag to replay the run',
        contact: 'Drag to aim, let go to shoot',
      },
      dispose() {
        delete root.dataset.matchCode;
        cards.forEach((card) => delete card.dataset.hit);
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
