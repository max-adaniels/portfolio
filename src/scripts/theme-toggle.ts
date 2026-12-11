import { writePref } from './prefs';

const root = document.documentElement;
const media = window.matchMedia('(prefers-color-scheme: dark)');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

function isDark(): boolean {
  const t = root.dataset.theme;
  return t ? t === 'dark' : media.matches;
}

function sync(): void {
  const pressed = String(isDark());
  document.querySelectorAll<HTMLButtonElement>('.theme-toggle').forEach((b) => {
    b.setAttribute('aria-pressed', pressed);
  });
}

document.querySelectorAll<HTMLButtonElement>('.theme-toggle').forEach((b) => {
  b.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    const apply = () => {
      root.dataset.theme = next;
      writePref('theme', next);
      sync();
    };
    // Crossfade the whole page between themes; base.css shortens it via .theme-switching.
    const vt = (
      document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      }
    ).startViewTransition;
    if (!vt || reduce.matches) return apply();
    root.classList.add('theme-switching');
    vt.call(document, apply).finished.finally(() => root.classList.remove('theme-switching'));
  });
});
media.addEventListener('change', sync);
sync();
