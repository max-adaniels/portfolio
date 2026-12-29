// Driving the cannon: keys or a thumb pad to roll and turn it, dragging to look round.
import { Vector3 } from 'three';
import { clamp, damp } from '../kit';
import { turnTo } from './camera';
import { SUB } from './sub';

const TOP_SPEED = 11;
const TURN = 1.5;
/** How close to the edges the cannon can get, in metres from the centre spot. */
const EDGE = { x: 30.5, z: 45 };
/** Room to leave round the present. */
const ROOM = 2.6;

const KEYS: Record<string, [forward: number, turn: number]> = {
  KeyW: [1, 0],
  ArrowUp: [1, 0],
  KeyS: [-1, 0],
  ArrowDown: [-1, 0],
  KeyA: [0, 1],
  ArrowLeft: [0, 1],
  KeyD: [0, -1],
  ArrowRight: [0, -1],
};

export function buildDrive() {
  const pos = new Vector3(0, 0, 41);
  const held = new Set<string>();
  const pad = { forward: 0, turn: 0 };
  let yaw = 0;
  let tilt = 0.06;
  let speed = 0;
  let turning = 0;
  let seek: { yaw: number; then: () => void } | null = null;
  let parked: Vector3 | null = null;

  return {
    pos,
    pad,
    get yaw() {
      return yaw;
    },
    get tilt() {
      return tilt;
    },
    get speed() {
      return speed;
    },
    /** Returns true if the key is one that drives. */
    key(code: string, down: boolean): boolean {
      if (!(code in KEYS)) return false;
      if (down) held.add(code);
      else held.delete(code);
      return true;
    },
    /** Let go of everything: a key released while the page is not listening never says so. */
    release() {
      held.clear();
      pad.forward = pad.turn = 0;
    },
    /** Dragging pulls the ground round, like a map. */
    look(dx: number, dy: number) {
      seek = null;
      yaw += dx * 0.0042;
      tilt = clamp(tilt + dy * 0.0022, -0.12, 0.3);
    },
    /** Turns to face a point, then calls back. Steering calls it off. */
    face(at: Vector3, then: () => void) {
      seek = { yaw: Math.atan2(pos.x - at.x, pos.z - at.z), then };
      tilt = 0.06;
    },
    /** Rolls to a mark and stays there until it is given null. Calls off any shot being lined up. */
    park(at: Vector3 | null) {
      parked = at;
      seek = null;
    },
    step(dt: number, active: boolean, reduced: boolean) {
      let forward = 0;
      let turn = 0;
      if (active) {
        for (const code of held) {
          forward += KEYS[code][0];
          turn += KEYS[code][1];
        }
        forward = clamp(forward + pad.forward, -1, 1);
        turn = clamp(turn + pad.turn, -1, 1);
      }
      if (parked) {
        const k = reduced ? 1 : 1 - Math.exp(-dt * 4);
        pos.lerp(parked, k);
        yaw += turnTo(yaw, 0) * k;
        speed = turning = 0;
        return;
      }
      if (forward || turn) seek = null;
      if (seek) {
        const left = turnTo(yaw, seek.yaw);
        yaw += left * (reduced ? 1 : 1 - Math.exp(-dt * 6));
        if (reduced || Math.abs(left) < 0.05) {
          const { then } = seek;
          seek = null;
          then();
        }
      }
      turning = damp(turning, turn * TURN, 9, dt);
      yaw += turning * dt;
      speed = damp(speed, forward * TOP_SPEED * (forward < 0 ? 0.6 : 1), forward ? 2.4 : 4.5, dt);
      if (Math.abs(speed) < 0.01) speed = 0;
      pos.x = clamp(pos.x - Math.sin(yaw) * speed * dt, -EDGE.x, EDGE.x);
      pos.z = clamp(pos.z - Math.cos(yaw) * speed * dt, -EDGE.z, EDGE.z);
      // Round the present, not through it.
      const dx = pos.x - SUB.x;
      const dz = pos.z - SUB.z;
      const d = Math.hypot(dx, dz);
      if (d < ROOM) {
        const push = d > 0.001 ? ROOM / d : 0;
        pos.x = SUB.x + (push ? dx * push : ROOM);
        pos.z = SUB.z + dz * push;
      }
    },
  };
}
