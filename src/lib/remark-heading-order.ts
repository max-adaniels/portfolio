import type { Heading, Root } from 'mdast';
import { toString } from 'mdast-util-to-string';
import { visit } from 'unist-util-visit';

export const REQUIRED_H2 = [
  'The person and the problem',
  'What I built',
  'What changed',
  "The detail I'm proud of",
] as const;

/** Errors for missing or out-of-order required H2s. Extra H2s between them are allowed. */
export function checkHeadingOrder(h2s: string[]): string[] {
  const errors: string[] = [];
  const normal = h2s.map((h) => h.replace(/[‘’]/g, "'"));
  const positions = REQUIRED_H2.map((title) => normal.indexOf(title));
  REQUIRED_H2.forEach((title, i) => {
    if (positions[i] === -1) errors.push(`Missing required section "${title}"`);
  });
  const present = positions.filter((p) => p !== -1);
  const inOrder = present.every((p, i) => i === 0 || p > present[i - 1]);
  if (!inOrder) errors.push(`Sections are out of order; expected: ${REQUIRED_H2.join(' → ')}`);
  return errors;
}

/** Remark plugin: fails the build when a case study's H2s don't follow REQUIRED_H2. */
export function remarkHeadingOrder() {
  return (tree: Root | { type: string }, file: { path?: string; history?: string[] }) => {
    const path = (file.path ?? file.history?.[0] ?? '').replace(/\\/g, '/');
    if (!path.includes('src/content/case-studies/')) return;
    const h2s: string[] = [];
    visit(tree as Root, 'heading', (node: Heading) => {
      if (node.depth === 2) h2s.push(toString(node).trim());
    });
    const errors = checkHeadingOrder(h2s);
    if (errors.length) throw new Error(`${path}:\n  ${errors.join('\n  ')}`);
  };
}
