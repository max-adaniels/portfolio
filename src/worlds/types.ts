import type { WebGLRenderer } from 'three';

/** Project slugs, in the order the stations appear on the page. */
export type Slug = 'smart-hydro' | 'odyssey' | 'beautiful-you' | 'wishwreath' | 'stride';

/**
 * Page areas that pass pointer input to the world. A station's zone is its project slug.
 * `pitch` is Matchday's own: the whole screen while the cannon is being driven.
 */
export type Zone = 'hero' | 'principles' | 'about' | 'contact' | 'pitch' | Slug;

export interface StationState {
  slug: Slug;
  index: number;
  title: string;
  /** 0→1 while the station is pinned on screen; below 0 before it, above 1 after it. */
  local: number;
  /** 1 while pinned, easing to 0 one viewport height either side. */
  focus: number;
  /** Centre of the station's empty stage, in normalised device coordinates (-1..1). */
  stageX: number;
  stageY: number;
  /** Stage size as a fraction of the viewport. */
  stageW: number;
  stageH: number;
}

export interface Frame {
  /** Seconds since mount. Frozen when `ctx.reduced` is true. */
  time: number;
  /** Seconds since the last frame, clamped to 0.05. */
  dt: number;
  /** Page scroll, 0..1. */
  scroll: number;
  /**
   * Position along the page as a camera timeline:
   * 0 hero, 1 principles, 2..6 the five stations, 7 about, 8 contact.
   * It holds still while a station is pinned; use `stations[i].local` for movement there.
   */
  journey: number;
  /** `journey`, critically damped. Use this for cameras. */
  smooth: number;
  /** Smoothed scroll speed in viewport heights per second; signed. */
  velocity: number;
  stations: readonly StationState[];
  /** Pointer in normalised device coordinates, damped. (0,0) on touch devices. */
  pointerX: number;
  pointerY: number;
}

export interface PointerInput {
  /** 'cancel' ends a drag that turned into a page scroll: put things back, but don't act on it. */
  type: 'down' | 'drag' | 'up' | 'cancel' | 'tap' | 'hover';
  zone: Zone;
  /** Normalised device coordinates across the whole canvas: feed straight to a Raycaster. */
  x: number;
  y: number;
  /** Movement since the last event, in CSS pixels. */
  dx: number;
  dy: number;
}

interface ControlBase {
  id: string;
  /** Plain words, sentence case: "Run the pump". */
  label: string;
}
export type Control =
  | (ControlBase & { kind: 'button'; onPress: () => void })
  | (ControlBase & { kind: 'toggle'; value: boolean; onChange: (on: boolean) => void })
  | (ControlBase & {
      kind: 'range';
      value: number;
      min: number;
      max: number;
      step: number;
      /** Spoken and shown value, e.g. "62%". */
      format?: (v: number) => string;
      onChange: (v: number) => void;
    });

export interface WorldContext {
  renderer: WebGLRenderer;
  width: number;
  height: number;
  /** 'low' on phones and weaker machines: fewer instances, no heavy passes. */
  quality: 'high' | 'low';
  isTouch: boolean;
  /** The visitor prefers reduced motion but asked for 3D: no camera flights, shakes or loops. */
  reduced: boolean;
  /** Fixed, full-screen, aria-hidden and click-through layer for decorative DOM. */
  overlay: HTMLElement;
  /** Keep an on-screen control in step when the world changes a value itself. */
  syncControl: (zone: Zone, id: string, value: boolean | number) => void;
  /**
   * Call with the world's draw code after each piece is built. Nothing is drawn: the graphics driver
   * just starts on the shaders found so far, while the rest of the scene is still being made.
   * Have every light in place first (`holdLights` in kit.ts), or the shaders are the wrong ones.
   */
  prepare: (draw: () => void) => void;
  /** Say something to screen readers ("Pump running"). */
  announce: (message: string) => void;
}

export interface World {
  update(frame: Frame): void;
  render(): void;
  resize(width: number, height: number): void;
  /** Return true if the event was used (sets the grab cursor on hover). */
  pointer?(input: PointerInput): boolean | void;
  /** On-screen controls, built by the engine as real buttons and sliders. */
  controls?: Partial<Record<Zone, Control[]>>;
  /** One short line shown on a stage until it is first used: "Drag to spin". */
  hints?: Partial<Record<Zone, string>>;
  /** Free every geometry, material, texture, render target and listener. */
  dispose(): void;
}

export interface WorldModule {
  /** May be async, but must yield: never block the main thread for more than ~50 ms at a time. */
  create(ctx: WorldContext): World | Promise<World>;
}
