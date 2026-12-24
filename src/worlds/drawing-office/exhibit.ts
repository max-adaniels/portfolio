import type { IUniform, Raycaster, Vector3 } from 'three';
import { clamp, smoothstep } from '../kit';
import type { Control, WorldContext, Zone } from '../types';
import type { InkModel, Part } from './ink';
import type { Lettering, Pen } from './pen';

/** What every model gets to build with. */
export interface Studio {
  shared: Record<string, IUniform>;
  letters: Lettering;
  low: boolean;
  ctx: WorldContext;
  sync: WorldContext['syncControl'];
}

/** A label outside the model with a leader line to a part. */
export interface Callout {
  text: string | (() => string);
  side: 'left' | 'right';
  part: Part;
  at: Vector3;
  /** Also shown on phones. */
  phone?: boolean;
  /** 0..1; labels can come and go with the toy. */
  show?: () => number;
}

export interface Exhibit {
  model: InkModel;
  /** Space to keep clear round the model, in sheet units. */
  fit: { w: number; h: number };
  /** Width the part names keep clear of, if wider than `fit`. */
  clear?: number;
  /** The model's own upright: 'y' stands up off the page, 'z' grows out of it (plans). */
  up: 'y' | 'z';
  /** Resting turn, and how far it leans up off the page, in radians. */
  yaw: number;
  lean: number;
  /** How far the camera tips over once the model is up. */
  tilt: number;
  /** Height above the paper once lifted. */
  float: number;
  /** Dimension lines, notes and title drawn on the paper round the model. */
  annotate(pen: Pen): void;
  /** `lift` is 0 for a flat drawing, 1 for a solid model. */
  update(dt: number, time: number, lift: number): void;
  controls: Control[];
  hint: string;
  callouts: Callout[];
  /** Extra turn wanted by the toy itself (added to what the visitor drags). */
  turn?: () => number;
  drag?(dx: number, dy: number): void;
  tap?(ray: Raycaster): void;
  dispose?(): void;
}

/** Staggers one 0..1 slider across several parts, so an assembly comes apart in order. */
export const stagger = (e: number, i: number, n: number, overlap = 0.55) =>
  smoothstep(0, 1, clamp((e * (1 + overlap) - (i / Math.max(1, n - 1)) * overlap) / 1));

export const percent = (v: number) => `${Math.round(v * 100)}%`;

export const TINT = {
  white: '#f3f6fb',
  pale: '#d9e1ec',
  steel: '#aebbce',
  slate: '#5b6c88',
  navy: '#22304f',
  cobalt: '#2f4ed8',
  sky: '#a9bbf5',
  leaf: '#7fae8c',
  leafDark: '#5a9170',
  wood: '#e6d3b3',
  red: '#d0452b',
};

export type ZoneControls = Partial<Record<Zone, Control[]>>;
