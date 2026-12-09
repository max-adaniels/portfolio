import { writePref } from './prefs';

const root = document.documentElement;
const media = window.matchMedia('(prefers-color-scheme: dark)');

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
    root.dataset.theme = next;
    writePref('theme', next);
    sync();
  });
});
media.addEventListener('change', sync);
sync();
