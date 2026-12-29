import type { WorldModule } from './types';

export const WORLD_IDS = [
  'drawing-office',
  'first-light',
  'matchday',
  'save-point',
  'simple',
] as const;
export type WorldId = (typeof WORLD_IDS)[number];

export interface WorldInfo {
  id: WorldId;
  name: string;
  tagline: string;
  /** Code-split: a world is only downloaded when it is chosen. Without this, there is no 3D. */
  load?: () => Promise<{ default: WorldModule }>;
}

export const WORLDS: readonly WorldInfo[] = [
  {
    id: 'drawing-office',
    name: 'The Drawing Office',
    tagline: 'Engineering drawings you can take apart.',
    load: () => import('./drawing-office/index'),
  },
  {
    id: 'first-light',
    name: 'First Light',
    tagline: 'Run up the beach, and the sun comes up with you.',
    load: () => import('./first-light/index'),
  },
  {
    id: 'matchday',
    name: 'Matchday',
    tagline: 'A floodlit ground to drive round. You are the cannon.',
    load: () => import('./matchday/index'),
  },
  {
    id: 'save-point',
    name: 'Save Point',
    tagline: 'A tiny frontier room, late at night, one more ride.',
    load: () => import('./save-point/index'),
  },
  {
    id: 'simple',
    name: 'Simple',
    tagline: 'Just the work, on a plain page. No 3D.',
  },
];

export function isWorldId(v: unknown): v is WorldId {
  return typeof v === 'string' && (WORLD_IDS as readonly string[]).includes(v);
}

export function worldInfo(id: WorldId): WorldInfo {
  return WORLDS.find((w) => w.id === id)!;
}
