export function pickFooterLine(lines: string[], random: () => number = Math.random): string {
  if (lines.length === 0) throw new Error('pickFooterLine needs at least one line');
  return lines[Math.min(lines.length - 1, Math.floor(random() * lines.length))];
}
