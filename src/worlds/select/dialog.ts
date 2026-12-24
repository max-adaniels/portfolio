// The world picker: a modal dialog with a radio button and a marble for each world, and the
// hand-off to the page behind. Everything works without the 3D stage, which is loaded on top.
import { currentWorld, pauseWorld, set3d, setWorld, threeDParam, wants3d } from '../state';
import { WORLDS, worldInfo, type WorldId } from '../registry';
import { marbleArt } from './art';
import './dialog.css';
import type { Stage } from './scene/index';

const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const frames = (n: number): Promise<void> =>
  new Promise((r) => {
    const step = () => (n-- > 0 ? requestAnimationFrame(step) : r());
    step();
  });

/** The stage has this long to arrive before the drawn marbles stand in for it. */
const PATIENCE = 8000;
/** The page's world has this long to get ready before we go through anyway. */
const LIMIT = 12_000;

const loadStage = () => import('./scene/index');
const stageWanted = (on: boolean) => on && !reduce.matches;

export function fetchStage(): void {
  if (stageWanted(wants3d())) loadStage().catch(() => {});
}

/** Someone is about to press the button: get the models ready too. */
export function warmUp(): void {
  if (stageWanted(wants3d()))
    loadStage()
      .then((m) => m.prepare())
      .catch(() => {});
}

let isOpen = false;

export function openWorlds(trigger: HTMLElement): void {
  if (isOpen) return;
  isOpen = true;

  const here = currentWorld();
  const home = document.querySelector('[data-zone="hero"]') !== null;
  let focused: WorldId = here;
  let threeD = wants3d();
  let stage: Stage | null = null;
  let loading: AbortController | null = null;
  /** Set once a world has been picked; nothing can be picked twice. */
  let chosen: WorldId | null = null;
  let applied = false;
  let closed = false;

  // ---- Markup ----
  const dialog = document.createElement('dialog');
  dialog.className = 'ws';
  dialog.setAttribute('aria-labelledby', 'ws-title');
  dialog.innerHTML = `
    <div class="ws-space"></div>
    <div class="ws-hold"></div>
    <div class="ws-art" aria-hidden="true">${WORLDS.map(
      (w) => `<div class="ws-marble" data-world="${w.id}">${marbleArt(w.id)}</div>`,
    ).join('')}</div>
    <div class="ws-ui">
      <div class="ws-top">
        <h2 id="ws-title">Pick a world</h2>
        <button type="button" class="ws-switch" role="switch"><span>3D scenes</span><i aria-hidden="true"></i></button>
        <button type="button" class="ws-close" aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
      </div>
      <div class="ws-bottom">
        <div class="ws-now" aria-hidden="true">${WORLDS.map(
          (w) =>
            `<div data-world="${w.id}"><p class="ws-name">${w.name}</p><p class="ws-line">${w.tagline}</p></div>`,
        ).join('')}</div>
        <button type="button" class="ws-go"></button>
        <fieldset class="ws-list">
          <legend class="visually-hidden">Worlds</legend>
          ${WORLDS.map(
            (w) => `<label data-world="${w.id}">
              <input type="radio" name="ws-world" value="${w.id}" aria-describedby="ws-${w.id}" ${w.id === here ? 'checked' : ''} />
              <span class="world-emblem" data-world="${w.id}" aria-hidden="true"></span>
              <span class="ws-label">${w.name}</span>
              <span id="ws-${w.id}" class="visually-hidden">${w.tagline}${w.id === here ? ' You are here.' : ''}</span>
              ${w.id === here ? '<span class="ws-here" aria-hidden="true">You are here</span>' : ''}
            </label>`,
          ).join('')}
        </fieldset>
      </div>
    </div>
    <p class="visually-hidden" aria-live="polite"></p>`;
  const $ = <T extends HTMLElement>(sel: string) => dialog.querySelector<T>(sel)!;
  const go = $<HTMLButtonElement>('.ws-go');
  const toggle = $<HTMLButtonElement>('.ws-switch');
  const ui = $('.ws-ui');
  const live = $('[aria-live]');
  const radios = [...dialog.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  const drawn = [...dialog.querySelectorAll<HTMLElement>('.ws-marble')];

  const state = (s: 'loading' | 'live' | 'art' | 'diving' | 'leaving') => {
    dialog.dataset.state = s;
  };

  function show(id: WorldId): void {
    focused = id;
    dialog.dataset.focus = id;
    const i = WORLDS.findIndex((w) => w.id === id);
    radios[i].checked = true;
    drawn.forEach((m, k) => {
      const d = (k - i + WORLDS.length) % WORLDS.length;
      m.dataset.slot = ['front', 'right', 'back-right', 'back-left', 'left'][d];
    });
    go.textContent = id === here ? 'Stay here' : 'Step inside';
    go.setAttribute(
      'aria-label',
      id === here ? `Stay in ${worldInfo(id).name}` : `Step inside ${worldInfo(id).name}`,
    );
    stage?.focus(id);
  }
  function show3d(): void {
    toggle.setAttribute('aria-checked', String(threeD));
  }

  // ---- The 3D stage ----
  async function startStage(open: boolean): Promise<void> {
    const mine = new AbortController();
    loading = mine;
    const canvas = document.createElement('canvas');
    canvas.className = 'ws-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    dialog.querySelector('.ws-hold')!.after(canvas);
    let late = !open;
    const timer = setTimeout(() => {
      late = true;
      if (dialog.dataset.state === 'loading') state('art');
    }, PATIENCE);
    try {
      const { createStage } = await loadStage();
      // Get the closing rim on screen before the heavy lifting starts.
      await frames(3);
      if (mine.signal.aborted) throw new Error('closed');
      const made = await createStage({
        canvas,
        world: focused,
        force: threeDParam() === 'force',
        onFocus: (id) => {
          show(id);
          radios.find((r) => r.checked)?.focus({ preventScroll: true });
        },
        onEnter: () => void choose(focused),
        onLost: () => {
          stopStage();
          if (chosen) finish();
          else state('art');
        },
        signal: mine.signal,
      });
      if (mine.signal.aborted || chosen) {
        made.dispose();
        canvas.remove();
        return;
      }
      stage = made;
      if (late || focused !== here) {
        made.focus(focused);
        state('live');
        $('.ws-hold').classList.add('is-done');
      } else {
        const rim = $('.ws-hold');
        await Promise.all(rim.getAnimations().map((a) => a.finished)).catch(() => {});
        if (mine.signal.aborted || chosen) return;
        const opened = made.intro(here, rim.offsetHeight / window.innerHeight);
        dialog.dataset.opening = '';
        state('live');
        setTimeout(() => rim.classList.add('is-done'), 280);
        await opened;
      }
    } catch (e) {
      canvas.remove();
      if (mine.signal.aborted) return;
      // No WebGL, or a very slow one: the drawn marbles do the same job.
      console.info(
        'World picker: showing drawings instead of 3D.',
        e instanceof Error ? e.message : e,
      );
      state('art');
    } finally {
      clearTimeout(timer);
    }
  }

  function stopStage(): void {
    loading?.abort();
    loading = null;
    stage?.dispose();
    stage = null;
    dialog.querySelector('.ws-canvas')?.remove();
  }

  // ---- Choosing ----
  function apply(id: WorldId): void {
    if (applied) return;
    applied = true;
    if (id === currentWorld()) return;
    if (home) window.scrollTo({ top: 0, behavior: 'instant' });
    setWorld(id);
  }

  /** Resolves when the page behind is worth looking at, or has had long enough. */
  async function pageReady(): Promise<void> {
    if (!home || !threeD || !worldInfo(currentWorld()).load) return frames(2);
    const start = performance.now();
    let seen = false;
    while (!closed && performance.now() - start < LIMIT) {
      seen ||= 'worldOn' in root.dataset;
      if (root.dataset.worldReady === 'true') return frames(2);
      // It was running and gave up, or this device never started it.
      if (!('worldOn' in root.dataset) && (seen || performance.now() - start > 4000)) return;
      await wait(40);
    }
  }

  async function choose(id: WorldId): Promise<void> {
    if (chosen || closed) return;
    chosen = id;
    show(id);
    const same = id === here;
    live.textContent = same ? `Staying in ${worldInfo(id).name}` : `Going to ${worldInfo(id).name}`;
    if (!stage) {
      loading?.abort();
      apply(id);
      return leave();
    }
    const s = stage;
    // Focus stays inside the dialog while its controls fade out.
    dialog.focus({ preventScroll: true });
    ui.inert = true;
    state('diving');
    if (same) {
      pauseWorld(false);
      await Promise.race([s.plunge(id), wait(2500)]);
      return finish();
    }
    if (home && threeD)
      worldInfo(id)
        .load?.()
        .catch(() => {});
    const inside = s.dive(id);
    await Promise.race([inside, wait(5000)]);
    if (closed) return;
    // Let the ripple clear the screen before the next world starts making demands.
    await wait(420);
    if (closed) return;
    apply(id);
    drift(dialog.querySelector('.ws-canvas'));
    await pageReady();
    if (closed || !stage) return;
    pauseWorld(false);
    root.style.setProperty('--ws-y', `${window.scrollY + window.innerHeight / 2}px`);
    root.dataset.worldArriving = '';
    await Promise.race([s.release(), wait(4000)]);
    finish();
  }

  /**
   * Building the next world can hold up our frames. The browser's compositor keeps going, so a
   * slow push-in there means the picture never stops moving.
   */
  function drift(canvas: Element | null): void {
    canvas?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }], {
      duration: LIMIT,
      easing: 'cubic-bezier(0.1, 0.55, 0.3, 1)',
      fill: 'forwards',
    });
  }

  function leave(): void {
    if (closed) return;
    state('leaving');
    if (reduce.matches) return finish();
    setTimeout(finish, 220);
  }

  function finish(): void {
    if (!closed) dialog.close();
  }

  // The one place everything is put back, however the dialog was closed.
  dialog.addEventListener('close', () => {
    if (closed) return;
    closed = true;
    if (chosen) apply(chosen);
    watcher.disconnect();
    unlock();
    dialog.remove();
    pauseWorld(false);
    delete root.dataset.worldSelecting;
    setTimeout(() => delete root.dataset.worldArriving, 900);
    // The page gets its first clean frames before the old scene is thrown away.
    setTimeout(() => {
      stopStage();
      isOpen = false;
    }, 60);
    restoreFocus();
  });

  function restoreFocus(): void {
    let to = trigger;
    const menu = document.querySelector<HTMLElement>('.menu-button');
    const inMenu = trigger.closest('.header-nav') && menu?.getAttribute('aria-expanded') === 'true';
    if (chosen && chosen !== here && inMenu) {
      menu!.click();
      to = menu!;
    }
    to.focus({ preventScroll: true });
  }

  // ---- Page behind ----
  const bar = window.innerWidth - root.clientWidth;
  const old = { overflow: root.style.overflow, pad: document.body.style.paddingRight };
  function lock(): void {
    root.style.overflow = 'hidden';
    if (bar > 0) document.body.style.paddingRight = `${bar}px`;
  }
  function unlock(): void {
    root.style.overflow = old.overflow;
    document.body.style.paddingRight = old.pad;
  }
  // The page's scene may only start up once we are already open.
  const watcher = new MutationObserver(() => {
    if (!('worldArriving' in root.dataset) && !closed) pauseWorld(true);
  });
  watcher.observe(root, { attributeFilter: ['data-world-on'] });

  // ---- Events ----
  dialog.addEventListener('cancel', (e) => {
    if (closed || !e.cancelable) return;
    e.preventDefault();
    // Mid-dive, Escape means "just take me there".
    if (chosen) finish();
    else leave();
  });
  dialog.addEventListener('change', (e) => {
    if (e.target instanceof HTMLInputElement) show(e.target.value as WorldId);
  });
  dialog.addEventListener('keydown', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      void choose(focused);
      return;
    }
    // Safari stops at either end of the list, and everyone starts at the end of it.
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = radios[(radios.indexOf(e.target) + step + radios.length) % radios.length];
    show(next.value as WorldId);
    next.focus({ preventScroll: true });
  });
  // A mouse can double-click a name to go straight in.
  $('.ws-list').addEventListener('dblclick', () => void choose(focused));
  go.addEventListener('click', () => void choose(focused));
  $('.ws-close').addEventListener('click', leave);
  toggle.addEventListener('click', () => {
    threeD = !threeD;
    set3d(threeD);
    show3d();
    live.textContent = threeD ? '3D scenes on' : '3D scenes off';
    if (stageWanted(threeD)) {
      state('art');
      void startStage(false);
    } else {
      stopStage();
      state('art');
    }
  });

  // The drawings can be tapped and swiped too.
  const art = $('.ws-art');
  let downX: number | null = null;
  art.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    art.setPointerCapture(e.pointerId);
  });
  art.addEventListener('pointerup', (e) => {
    if (downX === null) return;
    const dx = e.clientX - downX;
    downX = null;
    const i = WORLDS.findIndex((w) => w.id === focused);
    if (Math.abs(dx) > 40) show(WORLDS[(i + (dx < 0 ? 1 : WORLDS.length - 1)) % WORLDS.length].id);
    else if (Math.abs(dx) < 8) {
      const at = document
        .elementsFromPoint(e.clientX, e.clientY)
        .find((n) => n.closest('.ws-marble'))
        ?.closest<HTMLElement>('.ws-marble');
      if (!at) return;
      if (at.dataset.slot === 'front') void choose(focused);
      else show(at.dataset.world as WorldId);
    }
  });

  // ---- Open ----
  show(here);
  show3d();
  const three = stageWanted(threeD);
  state(three ? 'loading' : 'art');
  dialog.tabIndex = -1;
  document.body.append(dialog);
  root.dataset.worldSelecting = '';
  lock();
  pauseWorld(true);
  dialog.showModal();
  radios.find((r) => r.checked)!.focus({ preventScroll: true });
  if (three) void startStage(true);
}
