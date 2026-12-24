import { readPref, writePref } from '../scripts/prefs';
import { isWorldId, worldInfo, type WorldId } from './registry';

const root = document.documentElement;

/** Fired on `document` after the world changes. */
export const WORLD_CHANGE = 'worldchange';
/** Fired on `document` after 3D is switched on or off. */
export const THREE_D_CHANGE = 'world3dchange';
/** Fired on `document` to hold or resume the page's own scene: detail is a boolean. */
export const WORLD_PAUSE = 'worldpause';

/** The inline boot script has already put a valid world on <html> before first paint. */
export function currentWorld(): WorldId {
  const t = root.dataset.theme;
  return isWorldId(t) ? t : 'simple';
}

export function setWorld(id: WorldId): void {
  if (id === currentWorld()) return;
  root.dataset.theme = id;
  writePref('theme', id);
  // A ?world= link has done its job; left in place it would undo this choice on reload.
  const url = new URL(location.href);
  if (url.searchParams.has('world')) {
    url.searchParams.delete('world');
    history.replaceState(history.state, '', url);
  }
  document.dispatchEvent(new CustomEvent(WORLD_CHANGE, { detail: worldInfo(id) }));
}

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

/** `?3d=force` skips the capability checks (tests and screenshots); `?3d=off` turns 3D off. */
export function threeDParam(): string | null {
  return new URLSearchParams(location.search).get('3d');
}

/** An explicit choice wins; otherwise 3D is on unless motion or data should be reduced. */
export function wants3d(): boolean {
  const param = threeDParam();
  if (param) return param !== 'off';
  const pref = readPref('3d');
  if (pref) return pref === 'on';
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    ?.saveData;
  return !reduce.matches && !saveData;
}

export function set3d(on: boolean): void {
  writePref('3d', on ? 'on' : 'off');
  document.dispatchEvent(new CustomEvent(THREE_D_CHANGE, { detail: on }));
}

export function pauseWorld(paused: boolean): void {
  document.dispatchEvent(new CustomEvent(WORLD_PAUSE, { detail: paused }));
}
