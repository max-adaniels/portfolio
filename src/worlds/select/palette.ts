// The space around the marbles, per world. dialog.css holds the matching text colours.
import type { WorldId } from '../registry';

export interface Mood {
  top: string;
  bottom: string;
  glow: string;
  /** Colour of the lip when this world opens. */
  rim: string;
  stars: number;
  grid: number;
}

export const MOODS: Record<WorldId, Mood> = {
  'drawing-office': {
    top: '#dbe2ed',
    bottom: '#eef1f6',
    glow: '#ffffff',
    rim: '#2442c9',
    stars: 0,
    grid: 1,
  },
  'first-light': {
    top: '#f2a18c',
    bottom: '#ffe6cf',
    glow: '#fff0d6',
    rim: '#ffb59a',
    stars: 0,
    grid: 0,
  },
  matchday: {
    top: '#04070a',
    bottom: '#070b0e',
    glow: '#33444f',
    rim: '#eef6ff',
    stars: 0,
    grid: 0,
  },
  'save-point': {
    top: '#070c0d',
    bottom: '#0d1516',
    glow: '#5a4020',
    rim: '#f5b455',
    stars: 0.55,
    grid: 0,
  },
  simple: {
    top: '#dfe3e9',
    bottom: '#f7f8fa',
    glow: '#ffffff',
    rim: '#141c2b',
    stars: 0,
    grid: 0,
  },
};
