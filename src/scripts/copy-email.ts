// Copy email (F12): clipboard when allowed, otherwise select the address and say how to copy.
function isMac(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? navigator.platform ?? '';
  return /mac/i.test(platform);
}

function selectText(el: HTMLElement): void {
  const range = document.createRange();
  range.selectNodeContents(el);
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

document.querySelectorAll<HTMLButtonElement>('button[data-copy]').forEach((button) => {
  const block = button.closest<HTMLElement>('.contact-email')!;
  const status = block.querySelector<HTMLElement>('.copy-status')!;
  const address = block.querySelector<HTMLElement>('.contact-address')!;
  let timer: number | undefined;

  const fallback = () => {
    selectText(address);
    status.textContent = `Press ${isMac() ? '⌘C' : 'Ctrl+C'} to copy`;
  };

  button.addEventListener('click', async () => {
    const email = button.dataset.copy ?? '';
    if (!navigator.clipboard?.writeText) return fallback();
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      return fallback();
    }
    status.textContent = 'Email copied';
    button.textContent = 'Copied ✓';
    button.classList.add('is-copied');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = 'Copy';
      button.classList.remove('is-copied');
    }, 2000);
  });
});

export {};
