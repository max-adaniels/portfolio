// Runs one world behind the home page: owns the canvas, the clock, scroll and pointer input,
// the on-screen controls and quality. Worlds only build and animate their scene.
import { ShaderChunk, WebGLRenderer } from 'three';
import { clamp, damp } from './kit';
import { worldInfo } from './registry';
import { currentWorld, threeDParam, THREE_D_CHANGE, WORLD_CHANGE, WORLD_PAUSE } from './state';
import type {
  Control,
  Frame,
  PointerInput,
  Slug,
  StationState,
  World,
  WorldContext,
  Zone,
} from './types';

// three writes its lighting code out once per light, which only shadows need. Without them a real
// loop looks the same, and takes a quarter less time to prepare.
for (const [kind, shadows] of [
  ['pointLight', 'NUM_POINT_LIGHT_SHADOWS'],
  ['directionalLight', 'NUM_DIR_LIGHT_SHADOWS'],
]) {
  ShaderChunk.lights_fragment_begin = ShaderChunk.lights_fragment_begin.replace(
    /#pragma unroll_loop_start([\s\S]+?)#pragma unroll_loop_end/g,
    (unrolled, loop: string) =>
      loop.includes(`${kind} = ${kind}s[ i ]`)
        ? `#if ${shadows} > 0\n${unrolled}\n#else\n${loop.replace(/#if[\s\S]+?#endif/, '')}\n#endif`
        : unrolled,
  );
}

const root = document.documentElement;
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

interface Anchor {
  at: number;
  journey: number;
}

let stop: (() => void) | null = null;

/** The page is much taller with a world running: stay on the same section when that changes. */
function keepPlace(change: () => void): void {
  const parts = [
    ...document.querySelectorAll<HTMLElement>(
      '.principles, .waypoint-row, .about-teaser, .contact',
    ),
  ];
  const middle = window.innerHeight / 2;
  const here = window.scrollY > 0 && parts.findLast((p) => p.getBoundingClientRect().top <= middle);
  change();
  if (!here) return;
  const b = here.getBoundingClientRect();
  window.scrollTo({
    top: window.scrollY + b.top + b.height / 2 - middle,
    behavior: 'instant',
  });
}

/** Starts the engine. Returns false when this device can't run it, leaving the plain page. */
export function startEngine(): boolean {
  if (stop) return true;
  // The boot script may have one ready, with the page already laid out for it.
  const early = window as { worldCanvas?: HTMLCanvasElement };
  const canvas = early.worldCanvas ?? document.createElement('canvas');
  delete early.worldCanvas;
  canvas.className = 'world-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  // Asked for here, not by three, so a device that says no does so without console errors.
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
    // Software rendering would crawl, so those devices keep the plain page.
    failIfMajorPerformanceCaveat: threeDParam() !== 'force',
  });
  if (!context) return false;
  const renderer = new WebGLRenderer({ canvas, context, antialias: true });

  // Reading shader logs stalls the page until the driver has finished; only do it in development.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const abort = new AbortController();
  const { signal } = abort;
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const quality = isTouch || small || (navigator.hardwareConcurrency ?? 8) <= 4 ? 'low' : 'high';

  const overlay = document.createElement('div');
  overlay.className = 'world-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  const live = document.createElement('p');
  live.className = 'visually-hidden';
  live.setAttribute('aria-live', 'polite');
  document.body.prepend(canvas, overlay);
  document.body.append(live);
  keepPlace(() => {
    root.dataset.worldOn = '';
  });

  const ctx: WorldContext = {
    renderer,
    width: window.innerWidth,
    // The canvas is as tall as the screen without the phone's address bar, not as the page area.
    height: canvas.clientHeight || window.innerHeight,
    quality,
    isTouch,
    reduced: reduceQuery.matches,
    overlay,
    syncControl,
    prepare,
    announce: (m) => {
      live.textContent = m;
    },
  };

  let world: World | null = null;
  let mountId = 0;
  let building = 0;
  let raf = 0;
  let last = 0;
  let paused = false;

  // ---- Layout: measured on resize only, so scrolling never forces a reflow ----
  const rows = [...document.querySelectorAll<HTMLElement>('.waypoint-row[data-slug]')];
  const stages = rows.map((r) => r.querySelector<HTMLElement>('.stage')!);
  let rowBox: { top: number; range: number }[] = [];
  let anchors: Anchor[] = [];
  let maxScroll = 1;
  const stations: StationState[] = rows.map((r, index) => ({
    slug: r.dataset.slug as Slug,
    index,
    title: r.dataset.title ?? '',
    local: -1,
    focus: 0,
    stageX: 0,
    stageY: 0,
    stageW: 1,
    stageH: 1,
  }));

  function measure(): void {
    const vw = ctx.width;
    const vh = ctx.height;
    const view = window.innerHeight;
    const y = window.scrollY;
    maxScroll = Math.max(1, root.scrollHeight - view);
    const centre = (sel: string, journey: number): Anchor[] => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return [];
      const b = el.getBoundingClientRect();
      return [{ at: clamp(b.top + y + b.height / 2 - view / 2, 0, maxScroll), journey }];
    };
    rowBox = rows.map((r) => {
      const b = r.getBoundingClientRect();
      return { top: b.top + y, range: Math.max(1, b.height - view) };
    });
    stages.forEach((s, i) => {
      const b = s.getBoundingClientRect();
      const st = stations[i];
      st.stageX = ((b.left + b.width / 2) / vw) * 2 - 1;
      // The stage is pinned to the viewport, so its resting place comes from its CSS `top`.
      const top = parseFloat(getComputedStyle(s).top) || 0;
      st.stageY = 1 - ((top + b.height / 2) / vh) * 2;
      st.stageW = b.width / vw;
      st.stageH = b.height / vh;
    });
    anchors = [
      { at: 0, journey: 0 },
      ...centre('.principles', 1),
      ...rowBox.flatMap((b, i) => [
        { at: b.top, journey: 2 + i },
        { at: b.top + b.range, journey: 2 + i },
      ]),
      ...centre('.about-teaser', 7),
      { at: maxScroll, journey: 8 },
    ];
    // Short pages can clamp neighbours onto the same spot; keep the timeline increasing.
    for (let i = 1; i < anchors.length; i++)
      anchors[i].at = Math.max(anchors[i].at, anchors[i - 1].at + 1);
  }

  function journeyAt(y: number): number {
    for (let i = 1; i < anchors.length; i++) {
      const a = anchors[i - 1];
      const b = anchors[i];
      if (y <= b.at) return a.journey + (b.journey - a.journey) * clamp((y - a.at) / (b.at - a.at));
    }
    return 8;
  }

  // ---- Frame ----
  const frame: Frame = {
    time: 0,
    dt: 0,
    scroll: 0,
    journey: 0,
    smooth: 0,
    velocity: 0,
    stations,
    pointerX: 0,
    pointerY: 0,
  };
  let lastY = window.scrollY;
  let targetX = 0;
  let targetY = 0;
  let fresh = true;

  function readScroll(dt: number): void {
    const y = window.scrollY;
    frame.scroll = clamp(y / maxScroll);
    frame.journey = journeyAt(y);
    if (fresh || ctx.reduced) frame.smooth = frame.journey;
    else frame.smooth = damp(frame.smooth, frame.journey, 6, dt);
    const v = dt > 0 ? (y - lastY) / ctx.height / dt : 0;
    frame.velocity = fresh ? 0 : damp(frame.velocity, clamp(v, -8, 8), 8, dt);
    lastY = y;
    stations.forEach((s, i) => {
      const { top, range } = rowBox[i];
      s.local = (y - top) / range;
      const outside = y < top ? top - y : Math.max(0, y - top - range);
      const f = clamp(1 - outside / ctx.height);
      s.focus = f * f * (3 - 2 * f);
    });
    fresh = false;
  }

  // Resolution drops when frames run long. If a drop buys no speed, the limit is the screen or a
  // battery saver, not the drawing: undo it and stop trying.
  let ratio = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1.5 : 2);
  const minRatio = Math.min(ratio, 0.75);
  let times: number[] = [];
  let before: { ratio: number; ms: number } | null = null;
  let settled = false;
  function setRatio(next: number): void {
    ratio = next;
    renderer.setPixelRatio(ratio);
    world?.resize(ctx.width, ctx.height);
  }
  function watchSpeed(ms: number): void {
    if (settled || threeDParam() === 'force') return;
    times.push(ms);
    if (times.length < 90) return;
    const typical = times.sort((a, b) => a - b)[45];
    times = [];
    if (before && typical > before.ms * 0.93) {
      settled = true;
      setRatio(before.ratio);
    } else if (typical > 19 && ratio > minRatio) {
      before = { ratio, ms: typical };
      setRatio(Math.max(minRatio, ratio * 0.8));
    } else before = null;
  }

  function tick(now: number): void {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    last = now;
    if (!world || paused) return;
    frame.dt = Math.min(ms / 1000, 0.05);
    if (!ctx.reduced) frame.time += frame.dt;
    frame.pointerX = damp(frame.pointerX, targetX, 5, frame.dt);
    frame.pointerY = damp(frame.pointerY, targetY, 5, frame.dt);
    readScroll(frame.dt);
    world.update(frame);
    world.render();
    if (ms < 250) watchSpeed(ms);
  }

  function setRunning(on: boolean): void {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!on) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  // ---- Mounting ----
  /** Runs draw code with each draw turned into a request to compile the shaders it needs. */
  function prepare(draw: () => void): void {
    // The visitor left while this world was being built: don't make the next one wait for it.
    if (building !== mountId) return;
    const real = renderer.render;
    renderer.render = (scene, camera) => void renderer.compile(scene, camera);
    try {
      draw();
    } finally {
      renderer.render = real;
    }
  }

  /**
   * Compiles every shader before the first real frame. Left to the first draw, the browser
   * freezes for seconds while the graphics driver works through them.
   */
  async function warmUp(w: World, current: () => boolean): Promise<void> {
    prepare(() => {
      w.update(frame);
      w.render();
    });
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const nap = () => new Promise((done) => setTimeout(done, 16));
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    if (!parallel) {
      // Firefox: asking about a shader blocks until all of them are done, so wait for a marker
      // placed behind them in the graphics queue instead. That can be polled freely.
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!fence) return;
      while (current() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await nap();
      gl.deleteSync(fence);
      return;
    }
    for (const p of renderer.info.programs ?? []) {
      const program = (p as unknown as { program: WebGLProgram }).program;
      while (current() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))
        await nap();
      if (!current()) return;
    }
  }

  // One at a time: a world that was abandoned half-built is gone before the next one starts, so
  // it can't leave its signs or its renderer settings behind.
  let queue = Promise.resolve();
  function mount(): void {
    const id = ++mountId;
    root.dataset.worldReady = 'false';
    queue = queue.then(() => (id === mountId ? build(id) : undefined));
  }

  async function build(id: number): Promise<void> {
    const info = worldInfo(currentWorld());
    if (!info.load) return;
    try {
      const mod = (await info.load()).default;
      if (id !== mountId) return;
      unmount();
      // Each world gets its own speed check.
      times = [];
      before = null;
      settled = false;
      renderer.setPixelRatio(ratio);
      renderer.setSize(ctx.width, ctx.height, false);
      building = id;
      const next = await mod.create(ctx);
      if (id !== mountId) return next.dispose();
      next.resize(ctx.width, ctx.height);
      measure();
      fresh = true;
      frame.time = 0;
      readScroll(0);
      await warmUp(next, () => id === mountId);
      if (id !== mountId) return next.dispose();
      world = next;
      buildControls(next);
      // The visitor may have scrolled or resized while the shaders compiled.
      next.resize(ctx.width, ctx.height);
      measure();
      fresh = true;
      readScroll(0);
      next.update(frame);
      next.render();
      root.dataset.worldReady = 'true';
      document.dispatchEvent(new CustomEvent('worldready', { detail: info }));
    } catch (e) {
      if (id !== mountId) return;
      console.error(`World "${info.id}" failed to start`, e);
      shutDown();
    }
  }

  function unmount(): void {
    document.querySelectorAll('.stage-controls').forEach((n) => n.remove());
    synced.clear();
    world?.dispose();
    world = null;
    overlay.replaceChildren();
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = false;
    renderer.autoClear = true;
    renderer.toneMappingExposure = 1;
    renderer.setClearColor(0x000000, 1);
    renderer.info.reset();
  }

  // ---- Controls: real buttons and sliders, so every toy works from a keyboard ----
  const synced = new Map<string, (v: boolean | number) => void>();
  function syncControl(zone: Zone, id: string, value: boolean | number): void {
    synced.get(`${zone}/${id}`)?.(value);
  }

  function zoneElement(zone: Zone): HTMLElement | null {
    return document.querySelector<HTMLElement>(`[data-zone="${zone}"]`);
  }

  function buildControls(w: World): void {
    const zones = new Set([...Object.keys(w.controls ?? {}), ...Object.keys(w.hints ?? {})]);
    for (const zone of zones as Set<Zone>) {
      const host = zoneElement(zone);
      if (!host) continue;
      const box = document.createElement('div');
      box.className = 'stage-controls';
      box.setAttribute('role', 'group');
      const station = stations.find((s) => s.slug === zone);
      box.setAttribute('aria-label', station ? `Play with ${station.title}` : 'Play');
      const hint = w.hints?.[zone];
      if (hint) {
        const p = document.createElement('p');
        p.className = 'stage-hint';
        p.textContent = hint;
        box.append(p);
      }
      for (const c of w.controls?.[zone] ?? []) box.append(buildControl(zone, c));
      box.addEventListener('click', () => box.classList.add('is-used'));
      host.append(box);
    }
  }

  function buildControl(zone: Zone, c: Control): HTMLElement {
    if (c.kind === 'range') {
      const label = document.createElement('label');
      label.className = 'stage-range';
      const text = document.createElement('span');
      text.textContent = c.label;
      const input = document.createElement('input');
      input.type = 'range';
      Object.assign(input, { min: `${c.min}`, max: `${c.max}`, step: `${c.step}` });
      const show = (v: number) => {
        input.value = String(v);
        input.style.setProperty('--fill', `${((v - c.min) / (c.max - c.min)) * 100}%`);
        if (c.format) input.setAttribute('aria-valuetext', c.format(v));
      };
      show(c.value);
      input.addEventListener('input', () => {
        show(Number(input.value));
        c.onChange(Number(input.value));
      });
      synced.set(`${zone}/${c.id}`, (v) => show(Number(v)));
      label.append(text, input);
      return label;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `stage-button is-${c.kind}`;
    b.dataset.control = c.id;
    b.textContent = c.label;
    if (c.kind === 'button') b.addEventListener('click', c.onPress);
    else {
      const show = (v: boolean) => b.setAttribute('aria-pressed', String(v));
      show(c.value);
      b.addEventListener('click', () => {
        const next = b.getAttribute('aria-pressed') !== 'true';
        show(next);
        c.onChange(next);
      });
      synced.set(`${zone}/${c.id}`, (v) => show(Boolean(v)));
    }
    return b;
  }

  // ---- Pointer: only empty page areas talk to the world; links and text keep working ----
  let drag: { zone: Zone; id: number; x: number; y: number; moved: number } | null = null;

  function zoneOf(target: EventTarget | null): Zone | null {
    return target instanceof HTMLElement ? ((target.dataset.zone as Zone) ?? null) : null;
  }
  function send(type: PointerInput['type'], zone: Zone, e: PointerEvent, dx = 0, dy = 0) {
    if (paused) return false;
    return Boolean(
      world?.pointer?.({
        type,
        zone,
        x: (e.clientX / ctx.width) * 2 - 1,
        y: 1 - (e.clientY / ctx.height) * 2,
        dx,
        dy,
      }),
    );
  }

  window.addEventListener(
    'pointerdown',
    (e) => {
      const zone = zoneOf(e.target);
      if (!zone || e.button !== 0 || drag) return;
      drag = { zone, id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
      if (send('down', zone, e)) root.dataset.worldGrab = 'grabbing';
    },
    { signal },
  );
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!isTouch) {
        targetX = (e.clientX / ctx.width) * 2 - 1;
        targetY = 1 - (e.clientY / ctx.height) * 2;
      }
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (drag.moved > 6) {
          getSelection()?.removeAllRanges();
          zoneElement(drag.zone)?.querySelector('.stage-controls')?.classList.add('is-used');
        }
        send('drag', drag.zone, e, dx, dy);
        return;
      }
      if (e.pointerType === 'touch') return;
      const zone = zoneOf(e.target);
      const hit = zone ? send('hover', zone, e) : false;
      if (hit) root.dataset.worldGrab = 'grab';
      else delete root.dataset.worldGrab;
    },
    { signal, passive: true },
  );
  const end = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { zone, moved } = drag;
    drag = null;
    delete root.dataset.worldGrab;
    // A cancelled touch became a scroll: nobody let go of anything.
    if (e.type !== 'pointerup') return void send('cancel', zone, e);
    send('up', zone, e);
    if (moved < 8) send('tap', zone, e);
  };
  window.addEventListener('pointerup', end, { signal });
  window.addEventListener('pointercancel', end, { signal });

  // ---- Page events ----
  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const w = window.innerWidth;
      // Unlike the window's height, this holds still while a phone's address bar comes and goes.
      const h = canvas.clientHeight || window.innerHeight;
      if (w !== ctx.width || h !== ctx.height) {
        ctx.width = w;
        ctx.height = h;
        renderer.setSize(w, h, false);
        world?.resize(w, h);
      }
      measure();
    }, 120);
  };
  window.addEventListener('resize', onResize, { signal });
  const observer = new ResizeObserver(onResize);
  observer.observe(document.body);

  const refresh = () => setRunning(!document.hidden && !paused);
  document.addEventListener('visibilitychange', refresh, { signal });
  document.addEventListener(
    WORLD_PAUSE,
    (e) => {
      paused = (e as CustomEvent<boolean>).detail;
      refresh();
    },
    { signal },
  );
  document.addEventListener(
    WORLD_CHANGE,
    // The simple world has no scene: put the plain page back and let go of the graphics card.
    () => (worldInfo(currentWorld()).load ? mount() : shutDown()),
    { signal },
  );
  document.addEventListener(
    THREE_D_CHANGE,
    (e) => {
      if (!(e as CustomEvent<boolean>).detail) shutDown();
    },
    { signal },
  );
  reduceQuery.addEventListener(
    'change',
    () => {
      ctx.reduced = reduceQuery.matches;
    },
    { signal },
  );
  canvas.addEventListener('webglcontextlost', () => shutDown(), { signal });

  function shutDown(): void {
    mountId++;
    setRunning(false);
    abort.abort();
    observer.disconnect();
    clearTimeout(resizeTimer);
    unmount();
    renderer.dispose();
    canvas.remove();
    overlay.remove();
    live.remove();
    keepPlace(() => {
      delete root.dataset.worldOn;
    });
    delete root.dataset.worldReady;
    delete root.dataset.worldGrab;
    stop = null;
  }

  stop = shutDown;
  measure();
  mount();
  refresh();
  return true;
}
