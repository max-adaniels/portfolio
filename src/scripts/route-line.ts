// Turns on the scroll-drawn route (F2). Without this script, with reduced motion or in
// Simple view, the line stays fully drawn and every waypoint dot is filled.
const root = document.documentElement;
const route = document.querySelector<HTMLElement>('#work .route');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

function start(): void {
  if (!route || reduce.matches || root.dataset.view === 'simple') return;

  if (CSS.supports('animation-timeline: view()')) {
    root.dataset.routeAnimate = 'css';
    return;
  }

  root.dataset.routeAnimate = 'fallback';
  const dots = [...route.querySelectorAll<HTMLElement>('.waypoint-dot')];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) (e.target as HTMLElement).classList.add('is-reached');
      }
      const reached = dots.filter((d) => d.classList.contains('is-reached')).length;
      route.style.setProperty('--route-progress', String(reached / dots.length));
    },
    { rootMargin: '0px 0px -40% 0px' },
  );
  dots.forEach((d) => observer.observe(d));
}

start();

export {};
