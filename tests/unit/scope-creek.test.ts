import { expect, test, vi } from 'vitest';
import { ScopeCreek } from '../../src/worlds/save-point/game';

/** What the game keeps to itself, for a rider with perfect timing. */
type Trail = { things: { kind: string; x: number }[]; speed: number; jumps: number };

test('everything on the trail can be jumped', () => {
  const game = new ScopeCreek(() => {});
  const trail = game as unknown as Trail;
  game.jump();
  for (let t = 0; t < 120 * 90 && game.mode === 'play'; t++) {
    game.step(1 / 120);
    const next = trail.things.find((o) => o.x > 41 && (o.kind === 'creep' || o.kind === 'tall'));
    if (next && next.x - 41 < trail.speed * 0.13 && !trail.jumps) game.jump();
  }
  expect(game.score).toBeGreaterThan(20);
});

test('riding into something ends the run, says so once, and Jump starts again', () => {
  const over = vi.fn();
  const game = new ScopeCreek(over);
  game.jump();
  for (let t = 0; t < 120 * 30; t++) game.step(1 / 120);
  expect(game.mode).toBe('over');
  expect(over).toHaveBeenCalledTimes(1);
  game.jump();
  expect(game.mode).toBe('play');
  expect(game.score).toBe(0);
});
