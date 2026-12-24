// The broadcast: crane, spider-cam, pitch-side and behind-the-goal shots, one for each stop.
import { PerspectiveCamera, Vector3 } from 'three';
import { aimAt, clamp, lerp, smoothstep } from '../kit';
import type { StationState } from '../types';

interface Shot {
  pos: Vector3;
  to: Vector3;
  fov: number;
  /** Portrait screens: wider lens, and sometimes a different spot. */
  tall?: { pos?: Vector3; to?: Vector3; fov?: number };
  /** Where the subject sits when there is no stage: desktop, then phone. */
  aim: [number, number];
  tallAim: [number, number];
  /** Lifts the path between this shot and the next, like a crane move. */
  arc?: Vector3;
  /** Raises the picture to clear the controls. */
  lift?: number;
  /** Handheld sway in metres. */
  sway: number;
}
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export const SHOTS: Shot[] = [
  {
    // Crane, high behind the near goal.
    pos: v(-7, 21, 64),
    to: v(0, 14.6, -34),
    fov: 44,
    aim: [0.17, 0],
    tall: { pos: v(-3, 25, 74), fov: 54 },
    tallAim: [0, 0.3],
    arc: v(6, -4, -4),
    sway: 0,
  },
  {
    // On the grass behind the ball at kick-off.
    pos: v(-3.6, 0.85, 11.4),
    to: v(-0.6, 2.1, -8),
    fov: 40,
    aim: [0.1, 0.32],
    tallAim: [0, 0.62],
    arc: v(-3, 3, -2),
    sway: 0.03,
  },
  {
    // Touchline.
    pos: v(-31, 2.3, 3.6),
    to: v(-34.9, 3.9, -13),
    fov: 38,
    tall: { pos: v(-30.2, 2.5, 7.4), fov: 50 },
    aim: [0, 0],
    tallAim: [0, 0],
    arc: v(6, 11, 6),
    sway: 0.03,
  },
  {
    // Spider-cam, level with the upper tier.
    pos: v(-19, 13, -20),
    to: v(56, 16.4, -18),
    fov: 40,
    tall: { pos: v(-27, 14, -19), fov: 58 },
    aim: [0, 0],
    tallAim: [0, 0],
    arc: v(-4, -5, 2),
    sway: 0.06,
  },
  {
    // Low and long, looking up at the screen across the grass.
    pos: v(-1, 0.85, -24),
    to: v(0, 17.2, -84),
    fov: 45,
    tall: { pos: v(-1, 1.3, 14), fov: 54 },
    aim: [0, 0],
    tallAim: [0, 0],
    arc: v(12, 5, 8),
    sway: 0.02,
  },
  {
    // Steadicam in the technical area; orbits when the ends change.
    pos: v(23.5, 2.6, 12.2),
    to: v(23.5, 2.1, 1.5),
    fov: 45,
    lift: -0.03,
    aim: [0, 0],
    tallAim: [0, 0],
    tall: { fov: 56 },
    arc: v(-10, 16, 8),
    sway: 0.02,
  },
  {
    // Spider-cam, straight down the pitch.
    pos: v(-3, 37, 21),
    to: v(-1, 0, -20),
    fov: 50,
    lift: 0.12,
    aim: [0, 0],
    tallAim: [0, 0],
    tall: { pos: v(-2, 50, 30), fov: 60 },
    arc: v(8, -8, -6),
    sway: 0.05,
  },
  {
    // Corner camera.
    pos: v(30.2, 0.95, -45.4),
    to: v(34.4, 2.5, -52.9),
    fov: 42,
    aim: [0.34, -0.12],
    tallAim: [0, -0.5],
    arc: v(-8, 6, 5),
    sway: 0.03,
  },
  {
    // Over the cannon's shoulder at the free kick.
    pos: v(-2.2, 3, -20),
    to: v(0, 1.9, -52.5),
    fov: 28,
    aim: [0.34, 0.1],
    tall: { pos: v(-1.1, 3.2, -19), fov: 37 },
    tallAim: [0, 0.42],
    sway: 0.018,
  },
];

export function buildCamera(w: number, h: number) {
  const camera = new PerspectiveCamera(40, w / h, 0.1, 900);
  const pos = new Vector3();
  const to = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const offset = new Vector3();
  let shake = 0;

  return {
    camera,
    to,
    shake(amount: number) {
      shake = Math.max(shake, amount);
    },
    update(o: {
      w: number;
      h: number;
      smooth: number;
      time: number;
      dt: number;
      reduced: boolean;
      px: number;
      py: number;
      stations: readonly StationState[];
      /** Last word on the shot, for orbits and celebrations. */
      adjust: (pos: Vector3, to: Vector3, near: (i: number) => number) => number;
      drop: number;
    }) {
      const tall = o.w / o.h < 0.8;
      const i = clamp(Math.floor(o.smooth), 0, SHOTS.length - 2);
      const f = clamp(o.smooth - i);
      // Leave late, arrive early: the words and the object are both settled by then.
      const e = smoothstep(0.06, 0.94, f);
      const A = SHOTS[i];
      const B = SHOTS[i + 1];
      const get = (s: Shot, k: 'pos' | 'to') => (tall && s.tall?.[k]) || s[k];
      const fovOf = (s: Shot) => (tall && s.tall?.fov) || s.fov * (tall ? 1.25 : 1);
      pos.lerpVectors(get(A, 'pos'), get(B, 'pos'), e);
      if (A.arc) pos.addScaledVector(A.arc, Math.sin(Math.PI * e));
      to.lerpVectors(get(A, 'to'), get(B, 'to'), e);
      let fov = lerp(fovOf(A), fovOf(B), e);
      // The opening crane: starts down on the grass.
      if (o.drop > 0) {
        pos.lerp(a.set(-2, 1.4, 38), o.drop);
        to.lerp(b.set(0, 13, -40), o.drop);
      }
      const near = (n: number) => smoothstep(0.8, 0.1, Math.abs(o.smooth - n));
      const zoom = o.adjust(pos, to, near);
      fov *= zoom;
      if (!o.reduced) {
        const s = lerp(A.sway, B.sway, e);
        const t = o.time;
        pos.x += (Math.sin(t * 0.9) + Math.sin(t * 2.3 + 1) * 0.4) * s;
        pos.y += (Math.sin(t * 1.1 + 2) + Math.sin(t * 2.9) * 0.3) * s * 0.7;
        const reach = pos.distanceTo(to);
        offset.set(1, 0, 0).applyQuaternion(camera.quaternion);
        pos.addScaledVector(offset, o.px * Math.min(1.6, reach * 0.022));
        pos.y = Math.max(0.35, pos.y + o.py * Math.min(1, reach * 0.012));
        if (shake > 0.001) {
          to.x += Math.sin(t * 61) * shake * reach * 0.012;
          to.y += Math.sin(t * 53 + 1) * shake * reach * 0.012;
          shake *= Math.exp(-o.dt * 7);
        }
      }
      camera.position.copy(pos);
      camera.up.set(0, 1, 0);
      camera.lookAt(to);
      camera.fov = clamp(fov, 12, 80);
      camera.aspect = o.w / o.h;

      const place = (n: number, axis: 0 | 1) => {
        const st = o.stations[n - 2];
        if (n >= 2 && n <= 6 && st)
          return axis === 0 ? st.stageX : st.stageY + (tall ? -0.02 : 0.05) + (SHOTS[n].lift ?? 0);
        return (tall ? SHOTS[n].tallAim : SHOTS[n].aim)[axis];
      };
      aimAt(
        camera,
        o.w,
        o.h,
        lerp(place(i, 0), place(i + 1, 0), e),
        lerp(place(i, 1), place(i + 1, 1), e),
      );
      camera.updateMatrixWorld();
    },
  };
}
