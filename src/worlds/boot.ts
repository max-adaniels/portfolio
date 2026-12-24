// Home page entry. The page is complete without this: the 3D is downloaded only on devices that
// want it, in a world that has any, and started once the page has loaded and gone quiet.
import { worldInfo } from './registry';
import { currentWorld, THREE_D_CHANGE, wants3d, WORLD_CHANGE } from './state';

const wanted = () => wants3d() && worldInfo(currentWorld()).load !== undefined;

async function start(): Promise<void> {
  let running = false;
  try {
    if (wanted()) {
      const { startEngine } = await import('./engine');
      // The visitor may have picked the simple world while that downloaded.
      running = wanted() && startEngine();
    }
  } finally {
    // The boot script made room for a scene that isn't coming: back to the plain page.
    if (!running && !document.querySelector('.world-canvas'))
      delete document.documentElement.dataset.worldOn;
  }
}

const whenIdle = () =>
  'requestIdleCallback' in window
    ? requestIdleCallback(() => void start(), { timeout: 1500 })
    : setTimeout(() => void start(), 200);

// Whoever is in a 3D world picked it, so fetch its files now, side by side, and build it when idle.
if (wanted()) {
  import('./engine').catch(() => {});
  worldInfo(currentWorld())
    .load?.()
    .catch(() => {});
}
if (document.readyState === 'complete') whenIdle();
else window.addEventListener('load', whenIdle, { once: true });

document.addEventListener(THREE_D_CHANGE, () => void start());
// Coming from the simple world. Already running, this does nothing: the engine changes scene itself.
document.addEventListener(WORLD_CHANGE, () => void start());
