const header = document.querySelector<HTMLElement>('.site-header');
const menuButton = document.querySelector<HTMLButtonElement>('.menu-button');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

if (header) {
  let lastY = window.scrollY;
  const update = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 8);
    const isStatic = reduce.matches || header.classList.contains('menu-open');
    if (isStatic || y < 64) header.classList.remove('is-hidden');
    else if (y > lastY + 2) header.classList.add('is-hidden');
    else if (y < lastY - 2) header.classList.remove('is-hidden');
    lastY = y;
  };
  window.addEventListener('scroll', update, { passive: true });
  header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
  update();
}

if (header && menuButton) {
  const setOpen = (open: boolean) => {
    header.classList.toggle('menu-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.querySelector('.menu-label')!.textContent = open ? 'Close' : 'Menu';
  };
  menuButton.addEventListener('click', () => setOpen(!header.classList.contains('menu-open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('menu-open')) {
      // Spent on the menu: Matchday also listens for Escape.
      e.preventDefault();
      setOpen(false);
      menuButton.focus();
    }
  });
  header
    .querySelectorAll('.header-nav a')
    .forEach((a) => a.addEventListener('click', () => setOpen(false)));
}

export {};
