// Keys and the thumb pad, read as one stick, and the keys that open and close places.
import { clamp } from '../kit';
import type { Stop } from './stops';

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

export function buildStick() {
  const held = new Set<string>();
  const pad = { forward: 0, turn: 0 };
  return {
    /** Set by the thumb pad, -1..1 each way. Turning left is positive. */
    pad,
    key(code: string, down: boolean) {
      if (!(code in KEYS)) return;
      if (down) held.add(code);
      else held.delete(code);
    },
    /** Let go of everything: a key released while the page is not listening never says so. */
    release() {
      held.clear();
      pad.forward = pad.turn = 0;
    },
    read(): { forward: number; turn: number } {
      let { forward, turn } = pad;
      for (const code of held) {
        forward += KEYS[code][0];
        turn += KEYS[code][1];
      }
      return { forward: clamp(forward, -1, 1), turn: clamp(turn, -1, 1) };
    },
  };
}
export type Stick = ReturnType<typeof buildStick>;

export function listenForKeys(
  signal: AbortSignal,
  stick: Stick,
  on: {
    stop: () => Stop;
    enter: (stop: Stop, focus?: boolean) => void;
    /** A steering key went down. */
    steer: () => void;
    /** Space. */
    act: () => void;
  },
): void {
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const roaming = on.stop() === 'roam' || on.stop() === 'intro';
      if (e.code === 'Escape' && !roaming) return on.enter('roam');
      const target = e.target instanceof Element ? e.target : document.body;
      if (!roaming || target.closest('input, select, textarea')) return;
      if (e.code in KEYS) {
        e.preventDefault();
        // Repeats would press a key again that the world has let go of, and call off a sprint.
        if (e.repeat) return;
        stick.key(e.code, true);
        on.steer();
        if (on.stop() === 'intro') {
          // Setting off lets go of every key, so press this one again.
          on.enter('roam', false);
          stick.key(e.code, true);
        }
      } else if (e.code === 'Space' && !target.closest('a, button, summary')) {
        e.preventDefault();
        if (!e.repeat) on.act();
      }
    },
    { signal },
  );
  window.addEventListener('keyup', (e) => stick.key(e.code, false), { signal });
  window.addEventListener('blur', () => stick.release(), { signal });
}
