// On every page, so kept tiny: the dialog, its art and three.js only download when wanted.
const load = () => import('./dialog');
const trigger = (e: Event) =>
  e.target instanceof Element ? e.target.closest<HTMLElement>('[data-world-open]') : null;

document.addEventListener('click', (e) => {
  const t = trigger(e);
  if (!t || t.ariaBusy === 'true') return;
  t.ariaBusy = 'true';
  load()
    .then((m) => m.openWorlds(t))
    .catch((err) => console.warn('The world picker could not be loaded', err))
    .finally(() => t.removeAttribute('aria-busy'));
});

// Get a head start when someone looks like they are about to press it.
for (const type of ['pointerover', 'focusin', 'touchstart'])
  document.addEventListener(
    type,
    (e) => {
      if (trigger(e))
        load().then(
          (m) => m.warmUp(),
          () => {},
        );
    },
    { passive: true },
  );

// The home page already has three.js by now, so the rest is small enough to fetch in advance.
document.addEventListener(
  'worldready',
  () =>
    setTimeout(
      () =>
        void load().then(
          (m) => m.fetchStage(),
          () => {},
        ),
      2000,
    ),
  { once: true },
);
