import { expect, test } from 'vitest';
import { nextSliderValue, percentFromPointer } from '../../src/lib/slider';

test.each([
  [50, 'ArrowRight', 55],
  [50, 'ArrowUp', 55],
  [98, 'ArrowRight', 100],
  [3, 'ArrowLeft', 0],
  [50, 'ArrowDown', 45],
  [40, 'Home', 0],
  [40, 'End', 100],
  [40, 'PageUp', 50],
  [40, 'PageDown', 30],
  [5, 'PageDown', 0],
])('nextSliderValue(%i, %s) → %i', (current, key, expected) => {
  expect(nextSliderValue(current, key)).toBe(expected);
});

test('unknown key → null', () => {
  expect(nextSliderValue(40, 'a')).toBeNull();
});

test('percentFromPointer clamps and rounds to one decimal', () => {
  expect(percentFromPointer(150, 100, 200)).toBe(25);
  expect(percentFromPointer(50, 100, 200)).toBe(0);
  expect(percentFromPointer(400, 100, 200)).toBe(100);
  expect(percentFromPointer(133.333, 100, 300)).toBe(11.1);
});

test('percentFromPointer handles a zero-width box', () => {
  expect(percentFromPointer(10, 0, 0)).toBe(0);
});
