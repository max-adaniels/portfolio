import { afterEach, expect, test, vi } from 'vitest';
import { readPref, writePref } from '../../src/scripts/prefs';

afterEach(() => vi.unstubAllGlobals());

const throwing = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

test('readPref returns null when localStorage.getItem throws', () => {
  vi.stubGlobal('localStorage', throwing);
  expect(readPref('theme')).toBeNull();
});

test('writePref does not throw when setItem throws', () => {
  vi.stubGlobal('localStorage', throwing);
  expect(() => writePref('view', 'simple')).not.toThrow();
});

test('round-trips a value when storage works', () => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
  writePref('theme', 'dark');
  expect(readPref('theme')).toBe('dark');
});

test('readPref returns null when localStorage is missing', () => {
  vi.stubGlobal('localStorage', undefined);
  expect(readPref('view')).toBeNull();
});
