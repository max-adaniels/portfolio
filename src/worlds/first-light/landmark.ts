import type { Group, PerspectiveCamera } from 'three';
import type { Control, WorldContext } from '../types';

export interface Tick {
  dt: number;
  time: number;
  /** 1 while this landmark's station is pinned. */
  focus: number;
  /** 0..1 through the pinned stretch. */
  local: number;
  reduced: boolean;
  camera: PerspectiveCamera;
}

/** One project's object on the route. Built around its own origin, facing +z. */
export interface Landmark {
  group: Group;
  /** The box the camera must fit on the stage, in metres. */
  frame: { w: number; h: number; centre: [number, number, number] };
  /** Compass bearing the camera looks along: 0 is up the path, positive is out to sea. */
  look: number;
  /** How far the camera looks down, in radians. */
  rise: number;
  hint: string;
  update(f: Tick): void;
  drag?(dx: number, dy: number): void;
  tap?(x: number, y: number): void;
  /** Extra turn of the camera around the landmark. */
  orbit?(): number;
  controls(ctx: WorldContext): Control[];
}
