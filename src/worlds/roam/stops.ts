// The places in a world you move about in, and how the address and the page's links map to them.
import type { Slug } from '../types';

const PLACES = [
  'principles',
  'smart-hydro',
  'odyssey',
  'beautiful-you',
  'wishwreath',
  'stride',
  'about',
  'contact',
] as const satisfies readonly (Slug | 'principles' | 'about' | 'contact')[];
/** Somewhere with a part of the page to open. */
export type Place = (typeof PLACES)[number];
/** `intro` is the opening screen; `roam` is moving about with nothing open. */
export type Stop = Place | 'intro' | 'roam';

/** The address keeps up, so Back from a case study returns to the same place. */
export function setAddress(stop: Stop): void {
  const hash = stop === 'intro' ? '' : stop === 'roam' ? '#work' : `#${stop}`;
  history.replaceState(history.state, '', location.pathname + location.search + hash);
}

/** Where the address asks to start: a link to contact, or Back from a case study. */
export function stopFromAddress(): Stop {
  const wanted = location.hash.slice(1);
  if (wanted === 'work') return 'roam';
  return PLACES.find((p) => p === wanted) ?? 'intro';
}

/** Links to parts of the page go to where those parts are in the world. */
export function followLinks(signal: AbortSignal, go: (stop: Stop) => void): void {
  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.origin !== location.origin || link.pathname !== location.pathname) return;
      const to = link.hash === '#contact' ? 'contact' : link.hash === '#work' ? 'roam' : null;
      if (!to) return;
      e.preventDefault();
      go(to);
    },
    { signal },
  );
}
