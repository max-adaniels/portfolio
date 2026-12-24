// What every pick-up in the room has in common: a place it lives, a place it is held, a toy.
import { Group, type Material, type Vector3 } from 'three';
import type { Control, WorldContext } from '../types';
import { Spring, type Shared } from './build';

export interface Bench {
  ctx: WorldContext;
  /** The shared surface material. */
  mat: Material;
  shared: Shared;
}

export interface ToyFrame {
  time: number;
  dt: number;
  /** 0 in its place, 1 in the hand. */
  held: number;
  /** 0→1 while the station is pinned. */
  local: number;
}

export interface Toy {
  /** Sits at the item's home; `body` is what lifts and turns. */
  root: Group;
  body: Group;
  home: Vector3;
  hand: Vector3;
  /** Height of the item's middle above its base. */
  mid: number;
  /** Turn when put away, and when held. */
  rest: number;
  face: number;
  /** Rough radius when held, for framing. */
  size: number;
  /** Direction from the item to the camera. */
  view: Vector3;
  controls: Control[];
  hint: string;
  update: (f: ToyFrame) => void;
  /** Return true to take over dragging from the default turntable spin. */
  drag?: (dx: number, dy: number) => boolean;
  /** Tapping the stage does the toy's obvious thing. */
  tap?: () => void;
}

/** Turntable: drag to spin, let go and it drifts back to face you. */
export class Turntable {
  angle = 0;
  vel = 0;
  private idle = 9;
  drag(dx: number): void {
    this.vel = dx * 0.55;
    this.angle += dx * 0.009;
    this.idle = 0;
  }
  step(dt: number): number {
    this.idle += dt;
    this.angle += this.vel * dt;
    this.vel *= Math.exp(-3 * dt);
    if (this.idle > 2.5) {
      const turn = Math.PI * 2;
      const near = Math.round(this.angle / turn) * turn;
      this.angle += (near - this.angle) * (1 - Math.exp(-1.6 * dt));
    }
    return this.angle;
  }
}

export const spring = (x = 0, k?: number, d?: number) => new Spring(x, x, k, d);

export function groups(home: Vector3): { root: Group; body: Group } {
  const root = new Group();
  const body = new Group();
  root.position.copy(home);
  root.add(body);
  return { root, body };
}
