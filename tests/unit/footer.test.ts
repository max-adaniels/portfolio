import { expect, test } from 'vitest';
import { pickFooterLine } from '../../src/lib/footer';

test('picks by the random number', () => {
  expect(pickFooterLine(['a', 'b', 'c'], () => 0.99)).toBe('c');
  expect(pickFooterLine(['a', 'b', 'c'], () => 0)).toBe('a');
  expect(pickFooterLine(['a', 'b', 'c'], () => 0.5)).toBe('b');
});

test('empty list throws', () => {
  expect(() => pickFooterLine([])).toThrow();
});
