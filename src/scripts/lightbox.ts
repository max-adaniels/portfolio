// Project lightbox (F22). Opening pushes /work/<slug>; browsing replaces it; Back closes.
// Without <dialog>, without JS or on a modified click, cards stay plain links.
import type { LightboxItem } from '../lib/lightbox-data';

type State = { lightbox?: string } | null;

const dialog = document.querySelector<HTMLDialogElement>('#project-lightbox');
const dataEl = document.getElementById('lightbox-data');
const root = document.documentElement;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

if (dialog && dataEl && typeof HTMLDialogElement.prototype.showModal === 'function') {
  const items: LightboxItem[] = JSON.parse(dataEl.textContent ?? '[]');
  const $ = <T extends HTMLElement>(sel: string) => dialog.querySelector<T>(sel)!;
  const img = $<HTMLImageElement>('.lb-img');
  const fallback = $('.lb-image-fallback');
  const main = $<HTMLAnchorElement>('.lb-main');
  const story = $<HTMLAnchorElement>('.lb-story');
  const note = $('.lb-note');
  const prev = $<HTMLButtonElement>('.lb-prev');
  const next = $<HTMLButtonElement>('.lb-next');
  const content = $('.lb-content');

  let index = 0;
  let browseTarget = 0;
  let savedY = 0;
  const motionOK = () => !reduce.matches;
  const at = (i: number) => items[(i + items.length) % items.length];
  const pathFor = (item: LightboxItem) => item.href;

  function render(i: number): void {
    index = (i + items.length) % items.length;
    browseTarget = index;
    const item = items[index];
    img.hidden = false;
    fallback.hidden = true;
    img.alt = item.image.alt;
    img.width = item.image.width;
    img.height = item.image.height;
    img.sizes = item.image.sizes;
    img.srcset = item.image.srcset;
    img.src = item.image.src;
    fallback.textContent = `Image: ${item.image.alt}`;
    $('.lb-tags').textContent = item.tags.join(' · ');
    $('#lb-title').textContent = item.title;
    $('.lb-summary').textContent = item.summary;
    story.href = item.href;
    if (item.mainLink) {
      main.hidden = false;
      main.href = item.mainLink.url;
      main.textContent = item.mainLink.label;
      story.classList.remove('btn', 'btn-primary');
    } else {
      main.hidden = true;
      story.classList.add('btn', 'btn-primary');
    }
    note.textContent = item.note ?? '';
    note.hidden = !item.note || Boolean(item.mainLink);
    const p = at(index - 1);
    const n = at(index + 1);
    prev.setAttribute('aria-label', `Previous project: ${p.title}`);
    next.setAttribute('aria-label', `Next project: ${n.title}`);
    $('.lb-prev-name').textContent = p.title;
    $('.lb-next-name').textContent = n.title;
    $('.lb-pos').textContent = `${index + 1} / ${items.length}`;
    // Warm the cache for the next image so browsing feels instant.
    const warm = new Image();
    warm.sizes = n.image.sizes;
    warm.srcset = n.image.srcset;
  }

  img.addEventListener('error', () => {
    img.hidden = true;
    fallback.hidden = false;
  });

  const thumbFor = (slug: string) =>
    document.querySelector<HTMLImageElement>(`.waypoint[data-slug="${slug}"] img`);
  const viewTransition = () =>
    (
      document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      }
    ).startViewTransition;

  /** Every card thumb carries a view-transition-name (for page navigation). Left named, they
   *  paint above the dialog for a whole transition, so unname them all; returns the undo. The
   *  undo restores the names from page load, so overlapping transitions can't lose them. */
  const thumbs = [...document.querySelectorAll<HTMLImageElement>('.waypoint[data-slug] img')];
  const thumbNames = thumbs.map((t) => t.style.viewTransitionName);
  function unnameThumbs(): () => void {
    thumbs.forEach((t) => (t.style.viewTransitionName = 'none'));
    return () => thumbs.forEach((t, k) => (t.style.viewTransitionName = thumbNames[k]));
  }

  // True from the moment a close starts until the dialog has really closed.
  let closing = false;

  function openAt(i: number): void {
    savedY = window.scrollY;
    browseToken++;
    content.classList.remove('is-sliding');
    render(i);
    history.pushState({ lightbox: items[index].slug } satisfies State, '', pathFor(items[index]));
    const show = () => {
      root.classList.add('lb-open');
      dialog!.inert = false;
      dialog!.showModal();
    };
    const thumb = thumbFor(items[index].slug);
    const vt = viewTransition();
    if (vt && motionOK() && thumb) {
      const restore = unnameThumbs();
      thumb.style.viewTransitionName = 'lb-hero';
      // Snapshot the dialog only once its image is decoded, or the morph lands on an empty frame.
      const ready = Promise.race([
        img.decode().catch(() => {}),
        new Promise((r) => setTimeout(r, 300)),
      ]);
      const slug = items[index].slug;
      void ready.then(() => {
        // Back pressed during the wait: our history entry is gone, so don't open.
        if ((history.state as State)?.lightbox !== slug) return restore();
        const t = vt.call(document, () => {
          thumb.style.viewTransitionName = 'none';
          img.style.viewTransitionName = 'lb-hero';
          show();
        });
        t.finished.finally(() => {
          img.style.viewTransitionName = '';
          restore();
        });
      });
    } else {
      show();
    }
  }

  // Each browse bumps the token, so a slow image decode can't land an older project.
  let browseToken = 0;

  function go(step: number): void {
    if (closing) return;
    // Count from the project last asked for, not the one still on screen during the wait.
    const target = (browseTarget + step + items.length) % items.length;
    browseTarget = target;
    const token = ++browseToken;
    const swap = () => {
      // Stale, or the lightbox is closing: never touch the page's own history entry.
      if (token !== browseToken || closing || !(history.state as State)?.lightbox) return;
      render(target);
      history.replaceState(
        { lightbox: items[index].slug } satisfies State,
        '',
        pathFor(items[index]),
      );
      if (motionOK()) {
        content.dataset.dir = step > 0 ? 'next' : 'prev';
        content.classList.remove('is-sliding');
        void content.offsetWidth;
        content.classList.add('is-sliding');
      }
    };
    if (!motionOK()) return swap();
    // Decode the next image first so the slide never lands on an empty frame.
    const { image } = items[target];
    const pre = Object.assign(new Image(), { sizes: image.sizes, srcset: image.srcset });
    pre.src = image.src;
    void Promise.race([pre.decode().catch(() => {}), new Promise((r) => setTimeout(r, 300))]).then(
      swap,
    );
  }

  /** Close for real (popstate, or no history entry to pop); cleanup is in the close listener. */
  // One history.back() per close, however many close requests arrive meanwhile.
  let backPending = false;

  function finishClose(): void {
    if (!dialog!.open || closing) return;
    browseToken++;
    const thumb = thumbFor(items[index].slug);
    const vt = viewTransition();
    const r = thumb?.getBoundingClientRect();
    const onScreen = r && r.bottom > 0 && r.top < window.innerHeight;
    if (!vt || !motionOK() || !thumb || !onScreen) return dialog!.close();
    closing = true;
    // The reverse of the open: the image shrinks back into its card. The dialog is only hidden
    // during the transition and closed after it: closing a modal inside a view transition
    // crashes WebKit.
    const restore = unnameThumbs();
    img.style.viewTransitionName = 'lb-hero';
    const t = vt.call(document, () => {
      img.style.viewTransitionName = '';
      thumb.style.viewTransitionName = 'lb-hero';
      dialog!.classList.add('is-closing');
    });
    t.finished.finally(() => {
      restore();
      dialog!.close();
      dialog!.classList.remove('is-closing');
      closing = false;
    });
  }

  // Cleanup also runs on the dialog's own close event, so it happens when the browser closes
  // the dialog natively (Chrome does this on a repeated Esc or Android Back).
  dialog.addEventListener('close', cleanup);
  function cleanup(): void {
    if (!root.classList.contains('lb-open')) return;
    root.classList.remove('lb-open');
    dialog!.inert = false;
    window.scrollTo(0, savedY);
    document
      .querySelector<HTMLElement>(`.waypoint[data-slug="${items[index].slug}"]`)
      ?.focus({ preventScroll: true });
    // Closed without our Back: drop the lightbox entry so the URL matches the page again.
    if (!backPending && (history.state as State)?.lightbox) {
      backPending = true;
      history.back();
    }
  }
  window.addEventListener('popstate', () => (backPending = false));

  function requestClose(): void {
    browseToken++; // a browse still loading must not land after the close
    // No clicks on its links once a close is asked for; it still looks the same for the morph.
    dialog!.inert = true;
    if (backPending) return;
    if ((history.state as State)?.lightbox) {
      backPending = true;
      history.back();
    } else finishClose();
  }

  document.querySelectorAll<HTMLAnchorElement>('.waypoint[data-slug]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const i = items.findIndex((it) => it.slug === a.dataset.slug);
      if (i === -1) return;
      e.preventDefault();
      // A close may still be going: open once its popstate has landed and the dialog's
      // (async) close event has run its cleanup, or either would undo the open. The cleanup
      // can still be queued after the popstate, so this is checked on every click.
      const openWhenClosed = () => {
        if ((root.classList.contains('lb-open') && !dialog!.open) || closing)
          dialog!.addEventListener('close', () => openAt(i), { once: true });
        else openAt(i);
      };
      if (backPending) window.addEventListener('popstate', openWhenClosed, { once: true });
      else openWhenClosed();
    });
  });

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    requestClose();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) requestClose();
  });
  $('.lb-close').addEventListener('click', requestClose);
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  });
  window.addEventListener('popstate', finishClose);
}
