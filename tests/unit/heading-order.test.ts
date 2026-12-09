import { expect, test } from 'vitest';
import {
  REQUIRED_H2,
  checkHeadingOrder,
  remarkHeadingOrder,
} from '../../src/lib/remark-heading-order';

const [problem, built, changed, detail] = REQUIRED_H2;

test('all four in order → no errors', () => {
  expect(checkHeadingOrder([problem, built, changed, detail])).toEqual([]);
});

test('missing "What changed" → one error naming it', () => {
  const errors = checkHeadingOrder([problem, built, detail]);
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain('What changed');
});

test('"What I built" before "The person and the problem" → order error', () => {
  const errors = checkHeadingOrder([built, problem, changed, detail]);
  expect(errors).toHaveLength(1);
  expect(errors[0]).toMatch(/order/i);
});

test('extra H2 between required ones is allowed', () => {
  expect(checkHeadingOrder([problem, 'A note', built, changed, detail])).toEqual([]);
});

const tree = (titles: string[]) => ({
  type: 'root',
  children: titles.map((t) => ({
    type: 'heading',
    depth: 2,
    children: [{ type: 'text', value: t }],
  })),
});

test('plugin throws for a case study with headings out of order', () => {
  const run = remarkHeadingOrder();
  expect(() =>
    run(tree([built, problem, changed, detail]), {
      path: 'C:/x/src/content/case-studies/odyssey.mdx',
    }),
  ).toThrow(/odyssey\.mdx/);
});

test('plugin ignores files outside case-studies', () => {
  const run = remarkHeadingOrder();
  expect(() => run(tree(['Anything']), { path: 'C:/x/src/content/pages/about.mdx' })).not.toThrow();
});

test('curly apostrophes from smart quotes still match', () => {
  expect(checkHeadingOrder([problem, built, changed, 'The detail I’m proud of'])).toEqual([]);
});
