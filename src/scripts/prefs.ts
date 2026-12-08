export type PrefKey = 'theme' | 'view';

/** Reads a saved preference; null when absent or when storage is blocked. */
export function readPref(key: PrefKey): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Saves a preference; silently does nothing when storage is blocked. */
export function writePref(key: PrefKey, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
}
