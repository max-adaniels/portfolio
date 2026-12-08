import { writePref } from './prefs';

// Simple view (F6): one attribute on <html>; simple.css does the rest.
const root = document.documentElement;

function sync(): void {
  const on = String(root.dataset.view === 'simple');
  document
    .querySelectorAll('.simple-view-toggle')
    .forEach((b) => b.setAttribute('aria-pressed', on));
}

document.querySelectorAll<HTMLButtonElement>('.simple-view-toggle').forEach((b) => {
  b.addEventListener('click', () => {
    const next = root.dataset.view === 'simple' ? 'standard' : 'simple';
    if (next === 'simple') root.dataset.view = 'simple';
    else delete root.dataset.view;
    writePref('view', next);
    sync();
  });
});
sync();
