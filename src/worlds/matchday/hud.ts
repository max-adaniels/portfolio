// Everything drawn over the ground that isn't a toy: the team sheet, the signs over each target,
// the thumb pad, and which part of the page is showing. The page's own sections are the panels.
import { Vector3, type PerspectiveCamera } from 'three';
import { clamp } from '../kit';
import type { Slug, WorldContext } from '../types';
import type { Place, Stop } from './camera';
import type { Target } from './cannon';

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

export interface Seen {
  place: Place;
  /** On screen, in CSS pixels. */
  x: number;
  y: number;
  r: number;
}

export function buildHud(
  ctx: WorldContext,
  targets: Record<Place, Target>,
  on: { choose: (place: Place) => void; back: () => void; pad: (x: number, y: number) => void },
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
  /** Reading order: the work, in the page's order, then the person. */
  const order: Place[] = [...titles.keys(), 'principles', 'about', 'contact'];

  // ---- The pitch: an empty layer that takes aiming, looking and firing ----
  const pitch = el('div', 'md-pitch');
  pitch.dataset.zone = 'pitch';
  pitch.tabIndex = -1;
  pitch.setAttribute('role', 'group');
  pitch.setAttribute('aria-label', 'The pitch');

  // ---- Team sheet: every target as a button, for anyone who would rather not hunt for them ----
  const sheet = el('nav', 'md-sheet');
  sheet.setAttribute('aria-label', 'Targets');
  const list = el('ul', '');
  const buttons = new Map<Place, HTMLButtonElement>();
  for (const place of order) {
    const b = el('button', 'md-pick', nameOf(place));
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
  const bar = el('div', 'md-bar');
  const back = el('button', 'md-back', 'Back to the cannon');
  const next = el('button', 'md-next');
  back.type = next.type = 'button';
  back.addEventListener('click', on.back);
  const after = (place: Place) => order[(order.indexOf(place) + 1) % order.length];
  let following: Place = order[0];
  next.addEventListener('click', () => on.choose(following));
  bar.append(back, next);

  // ---- Signs over the targets ----
  const signs = new Map<Place, HTMLElement>();
  for (const place of order) {
    const s = el('span', 'md-sign', nameOf(place));
    signs.set(place, s);
    ctx.overlay.append(s);
  }

  // ---- Thumb pad ----
  const pad = el('div', 'md-pad');
  pad.setAttribute('aria-hidden', 'true');
  const knob = el('span', 'md-knob');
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
  main.prepend(pitch);

  let open: HTMLElement | null = null;
  /** Whether the open panel was picked from the buttons with the keyboard. */
  let keyed = false;
  const at = new Vector3();
  const edge = new Vector3();
  const seen: Seen[] = [];

  return {
    order,
    nameOf,
    button: (place: Place) => buttons.get(place)!,
    /** Every target that is in front of the camera, where the visitor sees it. */
    seen,
    show(stop: Stop, focus: boolean) {
      const before = root.dataset.matchStop as Stop | undefined;
      const next_ = panelFor(stop);
      if (stop !== 'intro' && stop !== 'roam')
        keyed = !!document.activeElement?.matches('.md-pick:focus-visible, .md-next:focus-visible');
      open?.removeAttribute('data-open');
      open = next_.panel;
      open?.setAttribute('data-open', '');
      root.dataset.matchStop = stop;
      if (stop !== 'intro' && stop !== 'roam') {
        following = after(stop);
        next.textContent = `Next: ${nameOf(following)}`;
      }
      lift();
      if (!focus) return;
      if (stop === 'roam') {
        // Back to the button for whoever is using them; otherwise the pitch, so Space fires.
        const from = keyed && before !== 'intro' && before !== 'roam' ? before : undefined;
        (from ? buttons.get(from)! : pitch).focus({ preventScroll: true });
      } else if (next_.focus) {
        if (next_.focus.tabIndex < 0) next_.focus.tabIndex = -1;
        next_.focus.focus({ preventScroll: true });
      }
    },
    /** Driving off: Space should fire the cannon, not press the button that was used last. */
    leaveSheet() {
      if (sheet.contains(document.activeElement)) pitch.focus({ preventScroll: true });
    },
    found(place: Place) {
      const b = buttons.get(place)!;
      if ('found' in b.dataset) return false;
      pitch.dataset.learned = '';
      b.dataset.found = '';
      b.append(el('span', 'visually-hidden', ', hit'));
      return true;
    },
    /** Puts the signs over their targets. */
    step(camera: PerspectiveCamera, roaming: boolean, locked: Place | null) {
      seen.length = 0;
      if (!roaming) {
        for (const sign of signs.values()) sign.hidden = true;
        return;
      }
      const aside: Partial<Record<'left' | 'right', { sign: HTMLElement; turn: number }>> = {};
      for (const place of order) {
        const { at: centre, r, top: height } = targets[place];
        const sign = signs.get(place)!;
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
          ctx.width < 768 || ctx.isTouch ? 262 : 180,
          (0.5 - edge.y * 0.5) * ctx.height,
        );
        seen.push({ place, x, y, r: Math.max(26, y - size) });
        sign.style.transform = `translate(${x.toFixed(1)}px, ${(top - 8).toFixed(1)}px) translate(-50%, -100%)`;
        sign.toggleAttribute('data-locked', place === locked);
      }
      // Pin those to the edges, pointing the way.
      for (const side of ['left', 'right'] as const) {
        const sign = aside[side]?.sign;
        if (!sign) continue;
        sign.hidden = false;
        sign.dataset.side = side;
        sign.removeAttribute('data-locked');
        const x = side === 'left' ? 8 : ctx.width - 8;
        sign.style.transform = `translate(${x}px, ${(ctx.height * 0.56).toFixed(1)}px) translate(${side === 'left' ? 0 : -100}%, -50%)`;
      }
    },
    dispose() {
      open?.removeAttribute('data-open');
      delete root.dataset.matchStop;
      for (const n of [pitch, sheet, bar, pad]) n.remove();
    },
  };
}
