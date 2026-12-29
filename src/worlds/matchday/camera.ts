// The broadcast: rides behind the cannon while it is being driven, and flies to a set shot of
// whatever has been hit.
import { PerspectiveCamera, Vector3 } from 'three';
import { aimAt, clamp, damp, lerp, smoothstep } from '../kit';
import type { StationState } from '../types';

/** Everywhere the camera can be. The order matches SHOTS, with the two behind the cannon last. */
export const STOPS = [
  'principles',
  'smart-hydro',
  'odyssey',
  'beautiful-you',
  'wishwreath',
  'stride',
  'about',
  'contact',
  'intro',
  'roam',
] as const;
export type Stop = (typeof STOPS)[number];
/** The stops that are something to hit. */
export type Place = Exclude<Stop, 'intro' | 'roam'>;

interface Shot {
  pos: Vector3;
  to: Vector3;
  fov: number;
  /** Portrait screens: wider lens, and sometimes a different spot. */
  tall?: { pos?: Vector3; fov?: number };
  /** Where the subject sits when there is no stage: desktop, then phone. */
  aim?: [number, number];
  tallAim?: [number, number];
  /** Raises the picture to clear the controls. */
  lift?: number;
  /** Handheld sway in metres. */
  sway: number;
}
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

const SHOTS: Record<Place, Shot> = {
  // On the grass in front of the near goal.
  principles: {
    pos: v(-6.4, 1.5, 36.5),
    to: v(0, 1.5, 52.5),
    fov: 40,
    aim: [0, 0.34],
    tallAim: [0, 0.6],
    sway: 0.03,
  },
  // Touchline.
  'smart-hydro': {
    pos: v(-31, 2.3, 3.6),
    to: v(-34.9, 3.9, -13),
    fov: 38,
    tall: { pos: v(-30.2, 2.5, 7.4), fov: 50 },
    sway: 0.03,
  },
  // Spider-cam, level with the upper tier.
  odyssey: {
    pos: v(-19, 13, -20),
    to: v(56, 16.4, -18),
    fov: 40,
    tall: { pos: v(-27, 14, -19), fov: 58 },
    sway: 0.06,
  },
  // Low and long, looking up at the screen across the grass.
  'beautiful-you': {
    pos: v(-1, 0.85, -24),
    to: v(0, 17.2, -84),
    fov: 45,
    tall: { pos: v(-1, 1.3, 14), fov: 54 },
    sway: 0.02,
  },
  // Steadicam in the technical area; orbits when the ends change.
  wishwreath: {
    pos: v(23.5, 2.6, 12.2),
    to: v(23.5, 2.1, 1.5),
    fov: 45,
    lift: -0.03,
    tall: { fov: 56 },
    sway: 0.02,
  },
  // Spider-cam, straight down the pitch.
  stride: {
    pos: v(-3, 37, 21),
    to: v(-1, 0, -20),
    fov: 50,
    lift: 0.12,
    tall: { pos: v(-2, 50, 30), fov: 60 },
    sway: 0.05,
  },
  // Corner camera.
  about: {
    pos: v(30.2, 0.95, -45.4),
    to: v(34.4, 2.5, -52.9),
    fov: 42,
    aim: [0.34, -0.12],
    tallAim: [0, 0.4],
    sway: 0.03,
  },
  // Over the cannon's shoulder at the free kick.
  contact: {
    pos: v(-2.2, 3, -20),
    to: v(0, 1.9, -52.5),
    fov: 28,
    aim: [0.34, 0.1],
    tall: { pos: v(-1.1, 3.2, -19), fov: 37 },
    tallAim: [0, 0.42],
    sway: 0.018,
  },
};

interface Pose {
  pos: Vector3;
  yaw: number;
  pitch: number;
  /** How far away the thing being looked at is. */
  reach: number;
  fov: number;
  x: number;
  y: number;
}
const pose = (): Pose => ({ pos: v(0, 3, 50), yaw: 0, pitch: 0, reach: 30, fov: 50, x: 0, y: 0 });
/** The short way round from one heading to another. */
export const turnTo = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function buildCamera(w: number, h: number) {
  const camera = new PerspectiveCamera(50, w / h, 0.1, 900);
  const now = pose();
  const goal = pose();
  const start = pose();
  const to = new Vector3();
  const offset = new Vector3();
  let stop: Stop | null = null;
  let t = 1;
  let length = 1;
  let shake = 0;
  let trail = 0;

  const facing = (p: Pose, out: Vector3) =>
    out.set(
      -Math.sin(p.yaw) * Math.cos(p.pitch),
      Math.sin(p.pitch),
      -Math.cos(p.yaw) * Math.cos(p.pitch),
    );

  return {
    camera,
    /** The point in the middle of the shot. */
    to,
    /** True once the camera has got where it was going. */
    get settled() {
      return t >= 1;
    },
    shake(amount: number) {
      shake = Math.max(shake, amount);
    },
    update(o: {
      w: number;
      h: number;
      time: number;
      dt: number;
      reduced: boolean;
      px: number;
      py: number;
      stop: Stop;
      station?: StationState;
      /** The cannon: where it stands, which way it points and how far up the player is looking. */
      gun: { pos: Vector3; yaw: number; tilt: number; speed: number };
      /** Last word on a shot, for orbits and celebrations. Returns a zoom. */
      adjust: (pos: Vector3, to: Vector3) => number;
    }) {
      const tall = o.w / o.h < 0.8;
      if (o.stop !== stop) {
        Object.assign(start, now, { pos: start.pos.copy(now.pos) });
        t = stop === null || o.reduced ? 1 : 0;
        if (stop === null) trail = o.gun.yaw;
        stop = o.stop;
      }

      // Where the camera wants to be.
      let sway: number;
      if (stop === 'intro' || stop === 'roam') {
        const intro = stop === 'intro';
        trail += turnTo(trail, o.gun.yaw) * (o.reduced ? 1 : 1 - Math.exp(-o.dt * 9));
        const drift = intro && !o.reduced ? Math.sin(o.time * 0.16) * 0.1 : 0;
        const yaw = trail + drift + (intro ? -0.34 : 0);
        const back =
          (tall ? 7.4 : 6.2) + (intro ? (tall ? 2 : 0.4) : Math.max(0, o.gun.speed) * 0.07);
        goal.pos.set(
          clamp(o.gun.pos.x + Math.sin(yaw) * back, -37.5, 37.5),
          intro ? 1.9 : 3.1 - o.gun.tilt * 2.2,
          clamp(o.gun.pos.z + Math.cos(yaw) * back, -51, 51),
        );
        goal.yaw = yaw + (intro ? 0.1 : 0);
        goal.pitch = intro ? 0.09 : o.gun.tilt;
        goal.reach = 9;
        goal.fov = tall ? 64 : 54;
        goal.x = intro && !tall ? 0.42 : 0;
        goal.y = intro ? (tall ? 0.56 : 0.14) : tall ? 0.04 : 0;
        sway = intro ? 0.02 : 0;
      } else {
        const s = SHOTS[stop];
        goal.pos.copy((tall && s.tall?.pos) || s.pos);
        to.copy(s.to);
        const zoom = o.adjust(goal.pos, to);
        offset.subVectors(to, goal.pos);
        goal.reach = offset.length();
        goal.yaw = Math.atan2(-offset.x, -offset.z);
        goal.pitch = Math.asin(offset.y / goal.reach);
        goal.fov = ((tall && s.tall?.fov) || s.fov * (tall ? 1.25 : 1)) * zoom;
        const aim = (tall ? s.tallAim : s.aim) ?? [0, 0];
        goal.x = o.station?.stageX ?? aim[0];
        goal.y = o.station ? o.station.stageY + (tall ? -0.02 : 0.05) + (s.lift ?? 0) : aim[1];
        sway = s.sway;
      }

      // Fly there: turning by heading and height, never through the ground or upside down.
      if (t < 1) {
        const far = start.pos.distanceTo(goal.pos);
        length = clamp(far / 34, 0.9, 1.7);
        t = Math.min(1, t + o.dt / length);
        const e = smoothstep(0, 1, t);
        now.pos.lerpVectors(start.pos, goal.pos, e);
        now.pos.y += Math.sin(Math.PI * e) * Math.min(9, far * 0.12);
        now.yaw = start.yaw + turnTo(start.yaw, goal.yaw) * e;
        for (const k of ['pitch', 'reach', 'fov', 'x', 'y'] as const)
          now[k] = lerp(start[k], goal[k], e);
      } else Object.assign(now, goal, { pos: now.pos.copy(goal.pos) });

      camera.position.copy(now.pos);
      camera.rotation.set(now.pitch, now.yaw, 0, 'YXZ');
      if (!o.reduced) {
        const s = o.time;
        camera.position.x += (Math.sin(s * 0.9) + Math.sin(s * 2.3 + 1) * 0.4) * sway;
        camera.position.y += (Math.sin(s * 1.1 + 2) + Math.sin(s * 2.9) * 0.3) * sway * 0.7;
        if (stop !== 'roam') {
          // Leaning with the pointer, still looking at the same thing.
          const side = o.px * Math.min(1.6, now.reach * 0.022);
          const up = o.py * Math.min(1, now.reach * 0.012);
          offset.set(1, 0, 0).applyQuaternion(camera.quaternion);
          camera.position.addScaledVector(offset, side);
          camera.position.y = Math.max(0.35, camera.position.y + up);
          camera.rotation.y += Math.atan2(side, now.reach);
          camera.rotation.x -= Math.atan2(up, now.reach);
        }
        if (shake > 0.001) {
          camera.rotation.y += Math.sin(s * 61) * shake * 0.012;
          camera.rotation.x += Math.sin(s * 53 + 1) * shake * 0.012;
          shake = damp(shake, 0, 7, o.dt);
        }
      }
      to.copy(camera.position).addScaledVector(facing(now, offset), now.reach);
      camera.fov = clamp(now.fov, 12, 80);
      camera.aspect = o.w / o.h;
      aimAt(camera, o.w, o.h, now.x, now.y);
      camera.updateMatrixWorld();
    },
  };
}
