// Click-to-play (F9): no video bytes load until the visitor asks for them.
function load(player: HTMLElement): void {
  const frame = player.querySelector<HTMLElement>('.video-frame')!;
  const button = player.querySelector<HTMLButtonElement>('.video-play')!;
  const error = player.querySelector<HTMLElement>('.video-error')!;
  const { mp4, webm, captions, title } = player.dataset;

  const video = document.createElement('video');
  video.controls = true;
  video.preload = 'none';
  video.playsInline = true;
  video.setAttribute('aria-label', title ?? 'Project video');
  if (webm)
    video.append(
      Object.assign(document.createElement('source'), { src: webm, type: 'video/webm' }),
    );
  if (mp4)
    video.append(Object.assign(document.createElement('source'), { src: mp4, type: 'video/mp4' }));
  if (captions) {
    video.append(
      Object.assign(document.createElement('track'), {
        kind: 'captions',
        src: captions,
        srclang: 'en',
        label: 'English',
        default: true,
      }),
    );
  }

  const fail = () => {
    video.remove();
    button.hidden = false;
    button.disabled = true;
    error.hidden = false;
  };
  // The watchdog and the play() rejection below are guesses, and iPhone WebKit trips both for
  // a file that loads fine (slow start, NETWORK_NO_SOURCE before source selection). Only
  // give up on a guess if the file really is unreachable.
  const failIfMissing = () => {
    const src = mp4 ?? webm;
    if (!src) return fail();
    fetch(src, { method: 'HEAD' })
      .then((r) => {
        if (!r.ok) fail();
      })
      .catch(fail);
  };
  // A <video> with <source> children reports failure on the last source, not the element.
  video.querySelector('source:last-of-type')?.addEventListener('error', fail);
  video.addEventListener('error', fail);

  // Some engines (WebKit on Windows) never fire an error for a missing file: the network just
  // goes idle with no data. Treat "nothing loaded and nothing loading" as a failure.
  let checks = 0;
  const watchdog = window.setInterval(() => {
    checks += 1;
    if (!video.isConnected || video.readyState > 0) return window.clearInterval(watchdog);
    const idle =
      video.networkState === HTMLMediaElement.NETWORK_IDLE ||
      video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE;
    if (idle && checks >= 2) {
      window.clearInterval(watchdog);
      failIfMissing();
    } else if (checks >= 30) {
      window.clearInterval(watchdog);
    }
  }, 1000);

  button.hidden = true;
  frame.append(video);
  video.play().catch((e: unknown) => {
    // WebKit reports a missing/unplayable source by rejecting play() instead of firing
    // the source error event. A refused autoplay (NotAllowedError) leaves the controls.
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'NotSupportedError' || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      failIfMissing();
    }
  });
  video.focus();
}

document.querySelectorAll<HTMLElement>('.video-player').forEach((player) => {
  player
    .querySelector('.video-play')
    ?.addEventListener('click', () => load(player), { once: true });
});

export {};
