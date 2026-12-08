// Before/after slider (F10). The value is how much of the new site shows, from the left.
import { nextSliderValue, percentFromPointer } from '../lib/slider';

function setup(root: HTMLElement): void {
  const stage = root.querySelector<HTMLElement>('.ba-stage')!;
  const handle = root.querySelector<HTMLElement>('.ba-handle')!;

  const set = (value: number) => {
    stage.style.setProperty('--ba-pos', `${value}%`);
    const rounded = Math.round(value);
    handle.setAttribute('aria-valuenow', String(rounded));
    handle.setAttribute('aria-valuetext', `${rounded}% showing the new site`);
  };

  handle.addEventListener('keydown', (e) => {
    const next = nextSliderValue(Number(handle.getAttribute('aria-valuenow')), e.key);
    if (next === null) return;
    e.preventDefault();
    set(next);
  });

  const fromPointer = (e: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    set(percentFromPointer(e.clientX, box.left, box.width));
  };
  // Mouse and pen: the press itself sets the value. Touch: a press may be the start of a
  // page scroll, so only a mostly-horizontal move of a few pixels starts a drag.
  let start: { x: number; y: number } | null = null;
  const begin = (e: PointerEvent) => {
    start = null;
    stage.dataset.dragging = '';
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone; the drag still works without capture */
    }
    fromPointer(e);
    handle.focus({ preventScroll: true });
  };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // Stops the browser's native image drag, which would cancel the pointer stream.
    if (e.pointerType !== 'touch') {
      e.preventDefault();
      begin(e);
    } else {
      start = { x: e.clientX, y: e.clientY };
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (stage.hasAttribute('data-dragging')) return fromPointer(e);
    if (!start) return;
    const dx = Math.abs(e.clientX - start.x);
    const dy = Math.abs(e.clientY - start.y);
    if (dx > 6 && dx > dy) begin(e);
  });
  const stop = () => {
    start = null;
    delete stage.dataset.dragging;
  };
  stage.addEventListener('pointerup', stop);
  stage.addEventListener('pointercancel', stop);

  handle.hidden = false;
  root.dataset.ready = '';
}

document.querySelectorAll<HTMLElement>('[data-before-after]').forEach(setup);

export {};
