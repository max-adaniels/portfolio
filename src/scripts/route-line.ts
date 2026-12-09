// Draws the route (F2) as you scroll. One measurement drives both the line and the dots:
// the line is drawn down to a point 60% of the way down the viewport, and a dot fills the
// moment that point touches it. Without this script, or with reduced motion, the line stays
// fully drawn and every waypoint dot is filled.
const root = document.documentElement;
const route = document.querySelector<HTMLElement>('#work .route');
const svg = route?.querySelector<SVGSVGElement>('.route-line');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

function start(): void {
  if (!route || !svg || reduce.matches) return;
  root.dataset.routeAnimate = 'scroll';
  const dots = [...route.querySelectorAll<HTMLElement>('.waypoint-dot')];

  let queued = false;
  const update = () => {
    queued = false;
    const tip = window.innerHeight * 0.6;
    const box = svg.getBoundingClientRect();
    const shown = Math.min(Math.max(tip - box.top, 0), box.height);
    svg.style.clipPath = `inset(0 -20px ${box.height - shown}px -20px)`;
    for (const d of dots) d.classList.toggle('is-reached', d.getBoundingClientRect().top <= tip);
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
}

start();

export {};
