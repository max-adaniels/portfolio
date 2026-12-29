// Running: keys or a thumb pad take the runner anywhere on the sand, and a sprint takes them
// straight to a stop. Positions are (s, d), like the rest of the coast.
import { clamp, damp, lerp, smoothstep } from '../kit';
import type { Stick } from '../roam/stick';
import { FINISH, LEG, PIN, WALL_START, px, shore } from './coast';

const TOP_SPEED = 10;
const TURN = 1.9;
const START = -12;
/** The line a sprint keeps to: sea side of the lamps, clear of every landmark. */
const CRUISE = 2.3;

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Bearing of the path itself, running up the beach. */
const alongPath = (s: number) => Math.atan2(px(s + 0.5) - px(s - 0.5), -1);

/** Where a distance along the run falls on the day's timeline: 0 before dawn, 8 full morning. */
export function hourAt(s: number): number {
  if (s <= 2 * LEG) return Math.max(0, s / LEG);
  const i = Math.min(4, Math.floor((s - 2 * LEG) / (LEG + PIN)));
  const into = s - 2 * LEG - i * (LEG + PIN);
  return Math.min(8, 2 + i + Math.max(0, into - PIN) / LEG);
}

export interface Obstacle {
  s: number;
  d: number;
  r: number;
}
export interface Mark {
  s: number;
  d: number;
  /** Which way to face there; along the path if not given. */
  face?: number;
}

export function buildRun(stick: Stick, obstacles: Obstacle[]) {
  let s = 0;
  let d = 0;
  let yaw = Math.PI;
  let speed = 0;
  let turning = 0;
  let wasBack = false;
  /** A heading to come round to: about turns, and facing something. */
  let seek: number | null = null;
  let trip: {
    s: number;
    d: number;
    to: Mark;
    t: number;
    long: number;
    then: () => void;
  } | null = null;

  /** Keeps to the beach: not through a landmark, up the dunes, over the wall or out to sea. */
  function keepClear(): void {
    for (const o of obstacles) {
      const ds = s - o.s;
      const dd = d - o.d;
      const far = Math.hypot(ds, dd);
      if (far >= o.r) continue;
      const push = far > 0.001 ? o.r / far : 0;
      s = o.s + ds * push;
      d = o.d + (push ? dd * push : o.r);
    }
    s = clamp(s, START, FINISH);
    const edge = lerp(shore(s) - px(s) + 0.4, 1.5, smoothstep(WALL_START - 8, WALL_START + 1, s));
    d = clamp(d, -11, edge);
  }

  return {
    get s() {
      return s;
    },
    get d() {
      return d;
    },
    get yaw() {
      return yaw;
    },
    get speed() {
      return speed;
    },
    get sprinting() {
      return trip !== null;
    },
    /** Straight there, without the run. */
    place(to: Mark) {
      ({ s, d } = to);
      yaw = to.face ?? alongPath(s);
      speed = turning = 0;
      seek = trip = null;
    },
    /** Sprints to a mark, turns to face it, then calls back. Steering calls it off. */
    sprint(to: Mark, then: () => void) {
      const far = Math.hypot(to.s - s, to.d - d);
      seek = null;
      trip = { s, d, to, t: 0, long: clamp(far / 17, 0.7, 4), then };
    },
    halt() {
      trip = null;
    },
    /** Comes round to a heading while standing still. */
    face(to: number) {
      if (Math.abs(speed) < 1.5) seek = to;
    },
    step(dt: number, active: boolean) {
      const { forward, turn } = active ? stick.read() : { forward: 0, turn: 0 };
      if (forward || turn) trip = null;
      if (trip) {
        const { to } = trip;
        const before = { s, d };
        trip.t = Math.min(1, trip.t + dt / trip.long);
        const e = smoothstep(0, 1, trip.t);
        s = lerp(trip.s, to.s, e);
        // Out to the running line, along it, and in again; a short hop goes straight across.
        const total = Math.abs(to.s - trip.s);
        const out = smoothstep(0, 9, Math.abs(s - trip.s));
        const away = smoothstep(0.2, 9, Math.abs(to.s - s));
        const line = lerp(lerp(trip.d, CRUISE, out), to.d, 1 - away);
        d = lerp(lerp(trip.d, to.d, e), line, smoothstep(14, 24, total));
        keepClear();
        const dx = px(s) + d - px(before.s) - before.d;
        const ds = s - before.s;
        const moved = Math.hypot(dx, ds);
        if (dt > 0) speed = damp(speed, Math.min(24, moved / dt), 14, dt);
        if (moved > 0.02) yaw += wrap(Math.atan2(dx, -ds) - yaw) * (1 - Math.exp(-12 * dt));
        if (trip.t >= 1) {
          const { then } = trip;
          trip = null;
          speed = 0;
          seek = to.face ?? alongPath(s);
          then();
        }
        return;
      }

      // Pulling back turns the runner round, then they run that way for as long as it is held.
      const back = forward < -0.35;
      if (back && !wasBack) seek = wrap(yaw + Math.PI);
      wasBack = back;
      if (!back && (forward || turn)) seek = null;
      const go = back ? 1 : Math.max(0, forward);
      // A thumb pulled straight back is never quite straight, so it doesn't steer until he's round.
      turning = damp(turning, seek === null ? turn * TURN : 0, 9, dt);
      yaw += turning * dt;
      if (seek !== null) {
        const left = wrap(seek - yaw);
        yaw += left * (1 - Math.exp(-6.5 * dt));
        if (Math.abs(left) < 0.03) seek = null;
      } else if (go && !turn) {
        // Left alone, the run bends with the beach.
        const up = alongPath(s);
        for (const way of [up, up + Math.PI]) {
          const off = wrap(way - yaw);
          if (Math.abs(off) < 0.6) yaw += off * (1 - Math.exp(-1.4 * dt));
        }
      }
      const turningBack = seek !== null && back ? 0.25 : 1;
      speed = damp(speed, go * TOP_SPEED * turningBack, go ? 2.6 : 5, dt);
      if (speed < 0.02) speed = 0;
      const was = { s, d };
      const x = px(s) + d + Math.sin(yaw) * speed * dt;
      s -= Math.cos(yaw) * speed * dt;
      d = x - px(s);
      keepClear();
      // Held up by something: the legs slow down with the body.
      if (dt > 0 && speed > 1) {
        const real = Math.hypot(px(s) + d - px(was.s) - was.d, s - was.s) / dt;
        if (real < speed * 0.5) speed = damp(speed, real, 10, dt);
      }
    },
  };
}
