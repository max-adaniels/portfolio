// The Drawing Office: one enormous sheet of drafting paper. Every project is a flat, true elevation
// or plan until you arrive; then the camera tips over and the drawing grows real depth.
import {
  AmbientLight,
  Color,
  DirectionalLight,
  Euler,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Raycaster,
  Scene,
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
import type { Control, Frame, World, WorldModule, Zone } from '../types';
import { argument, hero, principles, titleBlock, type Scenery, type Shot } from './desk';
import type { Exhibit, Studio } from './exhibit';
import { PAPER, sharedUniforms } from './ink';
import { Labels, type Area } from './labels';
import { Lettering, Pen, type Drawing } from './pen';
import { beautifulYou } from './beautiful-you';
import { stride } from './stride';
import { wishwreath } from './wishwreath';
import { odyssey } from './odyssey';
import { smartHydro } from './smart-hydro';
import { drawSheet, makePaper, STOPS } from './sheet';

const FOV = 32;
const VIEW = 2 * Math.tan((FOV * Math.PI) / 360);
const FLIGHT_TILT = 0.98;

interface Station {
  ex: Exhibit;
  art: Drawing;
  labels: Labels;
  /** The model's own lights, and where they sit on it. */
  lamps: { light: PointLight; at: Vector3 }[];
  lift: number;
  spin: number;
  spinV: number;
}

const world: WorldModule = {
  async create(ctx): Promise<World> {
    const { renderer } = ctx;
    const low = ctx.quality === 'low';
    const shared = sharedUniforms();
    const scene = new Scene();
    scene.background = new Color(PAPER);
    const camera = new PerspectiveCamera(FOV, ctx.width / ctx.height, 0.4, 260);

    const letters = await Lettering.create();
    const studio: Studio = { shared, letters, low, ctx, sync: ctx.syncControl };

    // Light: a big soft window to the upper left, and one lamp that casts the shadows
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    const env = await bakedReflections('drawing-office');
    scene.environment = env;
    scene.environmentIntensity = 0.85;
    scene.add(new HemisphereLight('#ffffff', '#c3cde0', 0.5), new AmbientLight('#dfe7f7', 0.25));
    const lamp = new DirectionalLight('#fffaf0', 2.1);
    lamp.castShadow = true;
    lamp.shadow.mapSize.setScalar(low ? 1024 : 2048);
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.025;
    lamp.shadow.radius = 4;
    scene.add(lamp, lamp.target);

    // The tower brings two lights of its own.
    const hold = holdLights(scene, 2);
    const prepare = () => {
      hold();
      ctx.prepare(() => renderer.render(scene, camera));
      return breathe();
    };

    const [paper, shade] = makePaper(shared);
    scene.add(paper, shade);

    const titles = [...document.querySelectorAll<HTMLElement>('.waypoint-row')].map(
      (r) => r.dataset.title ?? '',
    );
    const sheetPen = new Pen(letters);
    drawSheet(sheetPen, titles);
    scene.add(sheetPen.done(shared));

    const slugs = ['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride'] as const;
    const stations: Station[] = [];
    for (const make of [smartHydro, odyssey, beautifulYou, wishwreath, stride]) {
      await prepare();
      const ex = make(studio);
      await breathe();
      const [x, y] = STOPS[stations.length + 2];
      const pen = new Pen(letters);
      ex.annotate(pen);
      ex.update(0, 0, 0);
      ex.model.writeRest();
      const art = pen.done(shared);
      art.position.set(x, y, 0.002);
      ex.model.ghost.position.set(x, y, 0.001);
      scene.add(art, ex.model.ghost, ex.model.group);
      // Lamps stand in the scene and follow their model: hiding one along with it would make three
      // rebuild every lit shader, right as the drawing comes into view.
      const lamps: Station['lamps'] = [];
      ex.model.group.traverse((o) => {
        if (o instanceof PointLight) lamps.push({ light: o, at: o.position.clone() });
      });
      for (const { light } of lamps) scene.add(light);
      const labels = new Labels(ctx.overlay, ex.model, ex.callouts);
      stations.push({ ex, art, labels, lamps, lift: 0, spin: 0, spinV: 0 });
    }

    const scenery: Scenery[] = [];
    for (const make of [hero, principles, argument, titleBlock]) {
      await prepare();
      const s = make(studio);
      scene.add(...s.objects);
      scenery.push(s);
    }
    hold();

    const controls: Partial<Record<Zone, Control[]>> = {};
    const hints: Partial<Record<Zone, string>> = {};
    stations.forEach(({ ex }, i) => {
      controls[slugs[i]] = ex.controls;
      hints[slugs[i]] = ex.hint;
    });

    // ---- Camera ----
    let w = ctx.width;
    let h = ctx.height;
    const phone = () => w < 768;
    const shots: Shot[] = STOPS.map(([x, y]) => ({
      x,
      y,
      z: 0,
      dist: 16,
      tilt: 0,
      aimX: 0,
      aimY: 0,
    }));

    function frameStation(i: number, f: Frame): void {
      const s = stations[i];
      const st = f.stations[i];
      const shot = shots[i + 2];
      if (!s || !st) return;
      const { fit, tilt, float } = s.ex;
      // On phones the tower's five controls take two rows, so it stands smaller and higher.
      const crowded = phone() && st.slug === 'smart-hydro';
      const tall = st.stageH * (crowded ? 0.56 : phone() ? 0.68 : 0.71);
      shot.dist = Math.max(
        fit.h / (VIEW * tall),
        fit.w / (VIEW * (w / h) * st.stageW * (phone() ? 0.8 : 0.72)),
      );
      shot.z = float * s.lift;
      shot.tilt = tilt * s.lift;
      shot.aimX = st.stageX;
      shot.aimY = st.stageY + (crowded ? 0.17 : phone() ? 0.09 : 0.1);
    }

    const target = new Vector3();
    const eye = new Vector3();
    function moveCamera(f: Frame): void {
      const j = clamp(f.smooth, 0, STOPS.length - 1.0001);
      const k = Math.floor(j);
      const t = j - k;
      const e = t * t * t * (t * (t * 6 - 15) + 10);
      const a = shots[k];
      const b = shots[k + 1];
      const hop = Math.sin(Math.PI * t) ** 1.5;
      const dist = lerp(a.dist, b.dist, e) * (1 + 0.55 * hop);
      const tilt = lerp(lerp(a.tilt, b.tilt, e), FLIGHT_TILT, hop) + f.pointerY * -0.025;
      const pan = f.pointerX * 0.05 * (1 - hop);
      target.set(lerp(a.x, b.x, e), lerp(a.y, b.y, e), lerp(a.z, b.z, e));
      eye.set(Math.sin(pan) * Math.cos(tilt), -Math.sin(tilt), Math.cos(tilt) * Math.cos(pan));
      camera.position.copy(target).addScaledVector(eye.normalize(), dist);
      camera.up.set(0, 1, 0);
      camera.lookAt(target);
      aimAt(camera, w, h, lerp(a.aimX, b.aimX, e), lerp(a.aimY, b.aimY, e));
      camera.updateMatrixWorld();
      (shared.uFog.value as Vector2).set(dist + 24, dist + 62);
    }

    const lean = new Quaternion();
    const turn = new Quaternion();
    const euler = new Euler();
    const v = new Vector3();
    function pose(i: number, f: Frame): void {
      const s = stations[i];
      const { ex } = s;
      const st = f.stations[i];
      const away = f.smooth - (2 + i);
      const near = Math.abs(away) < 1.15;
      s.art.visible = near;
      ex.model.group.visible = near;
      if (!near) {
        s.lift = away > 0 ? s.lift : 0;
        ex.model.ghost.visible = false;
        for (const { light } of s.lamps) light.intensity = 0;
        s.labels.update(0, camera, w, h, AREA, false);
        return;
      }
      const want = smoothstep(0.03, 0.3, st.local) * (1 - smoothstep(0.12, 0.6, Math.abs(away)));
      s.lift = ctx.reduced ? want : damp(s.lift, want, 7, f.dt);
      const l = s.lift < 0.0005 ? 0 : s.lift;
      s.spin += s.spinV * f.dt;
      s.spinV = damp(s.spinV, 0, ctx.reduced ? 60 : 2.6, f.dt);
      if (l < 0.05) s.spin = damp(s.spin, 0, 6, f.dt);

      const rise = smoothstep(0.12, 1, l);
      const [x, y] = STOPS[i + 2];
      const g = ex.model.group;
      g.position.set(x, y, 0.01 + ex.float * rise);
      lean.setFromEuler(euler.set(ex.lean * rise, 0, 0));
      const idle = ctx.reduced ? 0 : Math.sin(f.time * 0.4) * 0.035;
      const a = (ex.yaw + s.spin + (ex.turn?.() ?? 0) + idle) * rise;
      turn.setFromEuler(ex.up === 'y' ? euler.set(0, a, 0) : euler.set(0, 0, a));
      g.quaternion.copy(lean).multiply(turn);
      ex.model.setDepth(l, smoothstep(0.1, 0.5, l) * 0.55);
      s.art.alpha.value = 1 - 0.45 * l;
      ex.update(f.dt, f.time, l);
      ex.model.sync();
      g.updateMatrixWorld(true);
      for (const { light, at } of s.lamps) g.localToWorld(light.position.copy(at));
    }

    const AREA: Area = { cx: 0, half: 0, top: 0, bottom: 0, left: 0, right: 0 };
    const ray = new Raycaster();
    let last: Frame | null = null;

    return {
      controls,
      hints,
      update(f) {
        last = f;
        shared.uTime.value = f.time;
        const active = clamp(Math.round(f.smooth) - 2, 0, stations.length - 1);
        stations.forEach((_, i) => pose(i, f));
        stations.forEach((_, i) => frameStation(i, f));
        for (const s of scenery) {
          const near = Math.abs(f.smooth - s.stop) < 1.2;
          s.objects.forEach((o) => (o.visible = near));
          if (!near) continue;
          s.update(f.dt, f.time, f.smooth, [f.pointerX, f.pointerY]);
          s.models.forEach((m) => m.sync());
          Object.assign(shots[s.stop], s.shot(phone()));
          // Upright tablets: step back until the scene fits beside the words
          if (!phone()) shots[s.stop].dist *= Math.max(1, (1.42 * h) / w);
        }
        moveCamera(f);

        // The lamp and its shadow follow whatever you are looking at
        const s = stations[active];
        const shot = shots[clamp(Math.round(f.smooth), 0, STOPS.length - 1)];
        lamp.target.position.set(shot.x, shot.y, 0);
        lamp.position.set(shot.x - 7, shot.y - 1.5, 15);
        shade.position.set(shot.x, shot.y, 0.004);

        const st = f.stations[active];
        if (s && st) {
          s.ex.model.group.worldToLocal((s.ex.model.u.uEye.value as Vector3).copy(camera.position));
          const dpr = renderer.getPixelRatio();
          v.setFromMatrixPosition(s.ex.model.group.matrixWorld).project(camera);
          (s.ex.model.u.uOrigin.value as Vector2).set(
            (v.x * 0.5 + 0.5) * w * dpr,
            (v.y * 0.5 + 0.5) * h * dpr,
          );
          const pxPerUnit = h / (VIEW * shots[active + 2].dist);
          AREA.cx = (st.stageX * 0.5 + 0.5) * w;
          AREA.half = ((s.ex.clear ?? s.ex.fit.w) / 2) * pxPerUnit + (phone() ? 4 : 18);
          AREA.top = phone() ? 84 : 104;
          AREA.bottom = phone() ? h * 0.44 : h - 190;
          // Labels may lean out of the stage, but never over the words beside it
          const wide = (st.stageW * w) / 2 + 18;
          AREA.left = Math.max(phone() ? 10 : 34, AREA.cx - wide - (st.stageX < 0 ? 200 : 0));
          AREA.right = Math.min(
            w - (phone() ? 10 : 34),
            AREA.cx + wide + (st.stageX > 0 ? 200 : 0),
          );
          s.labels.update(smoothstep(0.6, 0.95, s.lift) * st.focus, camera, w, h, AREA, phone());
        }
      },
      render: () => renderer.render(scene, camera),
      resize(nw, nh) {
        w = nw;
        h = nh;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.getDrawingBufferSize(shared.uView.value as Vector2);
        shared.uDpr.value = renderer.getPixelRatio();
        lamp.shadow.camera.left = lamp.shadow.camera.bottom = -7;
        lamp.shadow.camera.right = lamp.shadow.camera.top = 7;
        lamp.shadow.camera.near = 4;
        lamp.shadow.camera.far = 34;
        lamp.shadow.camera.updateProjectionMatrix();
        stations.forEach((s) => s.labels.remeasure());
      },
      pointer(p) {
        if (p.zone === 'principles' && p.type === 'tap') scenery[1].tap?.();
        const i = slugs.indexOf(p.zone as (typeof slugs)[number]);
        const s = stations[i];
        if (!s || s.lift < 0.3) return false;
        if (p.type === 'drag') {
          if (s.ex.drag) s.ex.drag(p.dx, p.dy);
          else {
            const k = p.dx * 0.0085;
            s.spin += k;
            s.spinV = last && last.dt > 0 ? (k / Math.max(last.dt, 0.008)) * 0.6 : 0;
          }
        }
        if (p.type === 'tap' && s.ex.tap) {
          ray.setFromCamera(new Vector2(p.x, p.y), camera);
          s.ex.tap(ray);
        }
        return true;
      },
      dispose() {
        stations.forEach((s) => {
          s.ex.dispose?.();
          s.ex.model.dispose();
        });
        scenery.forEach((s) => s.models.forEach((m) => m.dispose()));
        lamp.dispose();
        disposeTree(scene);
        letters.texture.dispose();
        env.dispose();
      },
    };
  },
};
export default world;
