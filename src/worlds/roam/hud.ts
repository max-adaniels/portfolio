// Everything drawn over a world you move about in that isn't a toy: a button and a sign for each
// place, the thumb pad, and which part of the page is showing. The page's sections are the panels.
import { Vector3, type PerspectiveCamera } from 'three';
import { clamp } from '../kit';
import type { Slug, WorldContext } from '../types';
import type { Place, Stop } from './stops';

export interface Spot {
  at: Vector3;
  /** How high its sign hangs, if not just above the spot. */
  top?: number;
  /** Metres from the middle that still count as pointing at it. */
  r: number;
}

/** The world's own words, for what people see and for screen readers. */
export interface Wording {
  /** What the empty layer is, and what the list of buttons is. */
  field: string;
  list: string;
  back: string;
  /** Said after the name of a place that has been visited. */
  found: string;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
};

/** The part of the page that belongs to each stop, and what takes the focus when it opens. */
function panelFor(stop: Stop): { panel: HTMLElement | null; focus: HTMLElement | null } {
  const section = (sel: string, focus: string) => {
    const panel = document.querySelector<HTMLElement>(sel);
    return { panel, focus: panel?.querySelector<HTMLElement>(focus) ?? null };
  };
  if (stop === 'roam') return { panel: null, focus: null };
  if (stop === 'intro') return section('.hero', 'h1');
  if (stop === 'principles') return section('.principles', 'h2');
  if (stop === 'about') return section('.about-teaser', 'h2');
  if (stop === 'contact') return section('#contact', 'h2');
  return section(`.waypoint-row[data-slug="${stop}"]`, '.waypoint');
}

/** Room for one sign, in CSS pixels. */
const SIGN_H = 38;

export interface Seen {
  place: Place;
  /** On screen, in CSS pixels. */
  x: number;
  y: number;
  r: number;
}

export function buildHud(
  ctx: WorldContext,
  targets: Record<Place, Spot>,
  words: Wording,
  on: { choose: (place: Place) => void; back: () => void; pad: (x: number, y: number) => void },
  /** `range`: how many metres off a sign still shows. `along`: buttons in the order you meet the
      places, rather than the work first. */
  { range = Infinity, along = false } = {},
) {
  const root = document.documentElement;
  const main = document.querySelector('main')!;
  const titles = new Map(
    [...document.querySelectorAll<HTMLElement>('.waypoint-row')].map(
      (r) => [r.dataset.slug as Slug, r.dataset.title ?? ''] as const,
    ),
  );
  const nameOf = (place: Place) =>
    place === 'principles'
      ? 'Simple, for real people'
      : place === 'about'
        ? 'How I work'
        : place === 'contact'
          ? "Let's talk"
          : (titles.get(place) ?? place);
  /** Reading order: the work, in the page's order, then the person. Or in the order you meet them. */
  const order: Place[] = along
    ? ['principles', ...titles.keys(), 'about', 'contact']
    : [...titles.keys(), 'principles', 'about', 'contact'];

  // ---- The field: an empty layer that takes pointing, looking and tapping ----
  const field = el('div', 'roam-field');
  field.dataset.zone = 'field';
  field.tabIndex = -1;
  field.setAttribute('role', 'group');
  field.setAttribute('aria-label', words.field);

  // ---- Every place as a button, for anyone who would rather not hunt for them ----
  const sheet = el('nav', 'roam-sheet');
  sheet.setAttribute('aria-label', words.list);
  const list = el('ul', '');
  const buttons = new Map<Place, HTMLButtonElement>();
  for (const place of order) {
    const b = el('button', 'roam-pick', nameOf(place));
    b.type = 'button';
    b.dataset.place = place;
    b.addEventListener('click', () => on.choose(place));
    buttons.set(place, b);
    const item = el('li', '');
    item.append(b);
    list.append(item);
  }
  sheet.append(list);

  // ---- While something is open ----
  const bar = el('div', 'roam-bar');
  const back = el('button', 'roam-back', words.back);
  const next = el('button', 'roam-next');
  back.type = next.type = 'button';
  back.addEventListener('click', on.back);
  const after = (place: Place) => order[(order.indexOf(place) + 1) % order.length];
  let following: Place = order[0];
  next.addEventListener('click', () => on.choose(following));
  bar.append(back, next);

  // ---- Signs over the targets ----
  const signs = new Map<Place, HTMLElement>();
  for (const place of order) {
    const s = el('span', 'roam-sign', nameOf(place));
    signs.set(place, s);
    ctx.overlay.append(s);
  }
  /** Measured whenever a sign or the screen changes size, not every frame. */
  const widths = new Map<Element, number>();
  /** The overlay may have a border, which its contents are placed inside. */
  let inX = 0;
  let inY = 0;
  const sizes = new ResizeObserver((entries) => {
    inX = ctx.overlay.clientLeft;
    inY = ctx.overlay.clientTop;
    for (const e of entries)
      if (e.borderBoxSize[0].inlineSize) widths.set(e.target, e.borderBoxSize[0].inlineSize);
  });
  sizes.observe(ctx.overlay);
  for (const s of signs.values()) sizes.observe(s);

  // ---- Thumb pad ----
  const pad = el('div', 'roam-pad');
  pad.setAttribute('aria-hidden', 'true');
  const knob = el('span', 'roam-knob');
  pad.append(knob);
  let thumb = -1;
  const steer = (e: PointerEvent) => {
    const b = pad.getBoundingClientRect();
    const reach = b.width / 2;
    let x = (e.clientX - b.left - reach) / reach;
    let y = (e.clientY - b.top - reach) / reach;
    const d = Math.hypot(x, y);
    if (d > 1) {
      x /= d;
      y /= d;
    }
    knob.style.transform = `translate(${x * reach * 0.6}px, ${y * reach * 0.6}px)`;
    // A little slack in the middle, so going straight is easy.
    const ease = (n: number) => Math.sign(n) * clamp((Math.abs(n) - 0.16) / 0.74);
    on.pad(ease(x), ease(y));
  };
  const lift = (e?: PointerEvent) => {
    if (e && e.pointerId !== thumb) return;
    thumb = -1;
    knob.style.transform = '';
    on.pad(0, 0);
  };
  pad.addEventListener('pointerdown', (e) => {
    if (thumb >= 0) return;
    thumb = e.pointerId;
    pad.setPointerCapture(thumb);
    steer(e);
  });
  pad.addEventListener('pointermove', (e) => e.pointerId === thumb && steer(e));
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);

  main.prepend(sheet, bar);
  if (ctx.isTouch) main.prepend(pad);
  main.prepend(field);

  let open: HTMLElement | null = null;
  /** Whether the open panel was picked from the buttons with the keyboard. */
  let keyed = false;
  const at = new Vector3();
  const edge = new Vector3();
  const seen: Seen[] = [];

  return {
    order,
    nameOf,
    /** Every place that is in front of the camera, where the visitor sees it. */
    seen,
    /** The place under a point on screen, given in device coordinates. */
    under(x: number, y: number): Place | null {
      const px = (x * 0.5 + 0.5) * ctx.width;
      const py = (0.5 - y * 0.5) * ctx.height;
      let best: Place | null = null;
      let near = 1;
      for (const s of seen) {
        const d = Math.hypot(s.x - px, s.y - py) / (s.r * 1.15);
        if (d < near) [near, best] = [d, s.place];
      }
      return best;
    },
    show(stop: Stop, focus: boolean) {
      const before = root.dataset.roamStop as Stop | undefined;
      const next_ = panelFor(stop);
      if (stop !== 'intro' && stop !== 'roam')
        keyed = !!document.activeElement?.matches(
          '.roam-pick:focus-visible, .roam-next:focus-visible',
        );
      open?.removeAttribute('data-open');
      open = next_.panel;
      open?.setAttribute('data-open', '');
      root.dataset.roamStop = stop;
      if (stop !== 'intro' && stop !== 'roam') {
        following = after(stop);
        next.textContent = `Next: ${nameOf(following)}`;
      }
      lift();
      if (!focus) return;
      if (stop === 'roam') {
        // Back to the button for whoever is using them; otherwise the field, so Space acts there.
        const from = keyed && before !== 'intro' && before !== 'roam' ? before : undefined;
        (from ? buttons.get(from)! : field).focus({ preventScroll: true });
      } else if (next_.focus) {
        if (next_.focus.tabIndex < 0) next_.focus.tabIndex = -1;
        next_.focus.focus({ preventScroll: true });
      }
    },
    /** Lets go of the thumb pad, even with a thumb still on it. */
    letGo: () => lift(),
    /** Moving off: Space should act on the world, not press the button that was used last. */
    leaveSheet() {
      if (sheet.contains(document.activeElement)) field.focus({ preventScroll: true });
    },
    found(place: Place) {
      const b = buttons.get(place)!;
      if ('found' in b.dataset) return false;
      field.dataset.learned = '';
      b.dataset.found = '';
      b.append(el('span', 'visually-hidden', `, ${words.found}`));
      return true;
    },
    /** Puts the signs over their targets. */
    step(camera: PerspectiveCamera, roaming: boolean, locked: Place | null) {
      seen.length = 0;
      if (!roaming) {
        for (const sign of signs.values()) sign.hidden = true;
        return;
      }
      const up: { sign: HTMLElement; x: number; y: number; far: number }[] = [];
      const aside: Partial<Record<'left' | 'right', { sign: HTMLElement; turn: number }>> = {};
      for (const place of order) {
        const { at: centre, r, top: height } = targets[place];
        const sign = signs.get(place)!;
        if (centre.distanceTo(camera.position) > range) {
          sign.hidden = true;
          continue;
        }
        at.copy(centre).project(camera);
        const x = (at.x * 0.5 + 0.5) * ctx.width;
        const y = (0.5 - at.y * 0.5) * ctx.height;
        const visible = at.z < 1 && x > 0 && x < ctx.width && y > 0 && y < ctx.height;
        sign.hidden = !visible;
        delete sign.dataset.side;
        if (!visible) {
          // Out of sight: remember the nearest on each side that is still to be hit.
          if ('found' in buttons.get(place)!.dataset) continue;
          edge.copy(centre).applyMatrix4(camera.matrixWorldInverse);
          const turn = Math.atan2(edge.x, -edge.z);
          const side = turn < 0 ? 'left' : 'right';
          if (Math.abs(turn) < Math.abs(aside[side]?.turn ?? 9)) aside[side] = { sign, turn };
          continue;
        }
        edge.copy(centre);
        edge.y += r;
        edge.project(camera);
        const size = (0.5 - edge.y * 0.5) * ctx.height;
        edge.copy(centre).setY(height ?? centre.y + r);
        edge.project(camera);
        // Never off the top of the screen, where nobody would see it.
        const top = Math.max(
          ctx.width < 768 || ctx.isTouch ? 262 : 210,
          (0.5 - edge.y * 0.5) * ctx.height,
        );
        seen.push({ place, x, y, r: Math.max(26, y - size) });
        up.push({ sign, x, y: top - 8, far: centre.distanceTo(camera.position) });
        sign.toggleAttribute('data-locked', place === locked);
      }
      // Nearest first; one that would cover another hangs above it instead.
      up.sort((a, b) => a.far - b.far);
      up.forEach((s, i) => {
        const wide = (o: HTMLElement) => widths.get(o) ?? 0;
        for (const o of up.slice(0, i).sort((a, b) => b.y - a.y))
          if (
            Math.abs(o.x - s.x) < (wide(o.sign) + wide(s.sign)) / 2 + 6 &&
            Math.abs(o.y - s.y) < SIGN_H
          )
            s.y = o.y - SIGN_H;
        s.sign.style.transform = `translate(${(s.x - inX).toFixed(1)}px, ${(s.y - inY).toFixed(1)}px) translate(-50%, -100%)`;
      });
      // Pin those to the edges, pointing the way.
      for (const side of ['left', 'right'] as const) {
        const sign = aside[side]?.sign;
        if (!sign) continue;
        sign.hidden = false;
        sign.dataset.side = side;
        sign.removeAttribute('data-locked');
        const x = side === 'left' ? 8 : ctx.width - 8 - inX * 2;
        sign.style.transform = `translate(${x}px, ${(ctx.height * 0.56 - inY).toFixed(1)}px) translate(${side === 'left' ? 0 : -100}%, -50%)`;
      }
    },
    dispose() {
      sizes.disconnect();
      open?.removeAttribute('data-open');
      delete root.dataset.roamStop;
      for (const n of [field, sheet, bar, pad]) n.remove();
    },
  };
}
