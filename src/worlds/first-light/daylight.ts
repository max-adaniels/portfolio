// The clock: seven printed skies, from half an hour before sunrise to a full golden morning.
import { Color, type DirectionalLight, type Vector3 } from 'three';
import { lerp, smoothstep } from '../kit';
import { U } from './ink';

/** Bearing of the sun from the direction you run in. The sea, and the east, are on the right. */
export const SUN_AZ = 0.54;

type Ink =
  | 'uTop'
  | 'uMid'
  | 'uHor'
  | 'uAway'
  | 'uGlow'
  | 'uShade'
  | 'uHalf'
  | 'uSun'
  | 'uSeaDeep'
  | 'uSeaShallow';
const NAMES: Ink[] = [
  'uTop',
  'uMid',
  'uHor',
  'uAway',
  'uGlow',
  'uShade',
  'uHalf',
  'uSun',
  'uSeaDeep',
  'uSeaShallow',
];

interface Hour {
  at: number;
  /** Degrees above the horizon: the sun you see, and the light it throws. */
  sun: number;
  light: number;
  inks: string[];
}
const HOURS: Hour[] = [
  {
    at: 0,
    sun: -2.6,
    light: 13,
    inks: [
      '#17123f',
      '#43296f',
      '#f2694c',
      '#3a2763',
      '#ffab55',
      '#443a86',
      '#5c458f',
      '#8d6294',
      '#1f1c55',
      '#5b4688',
    ],
  },
  {
    at: 0.55,
    sun: -1.4,
    light: 12,
    inks: [
      '#2a2362',
      '#7a3f85',
      '#fb7852',
      '#8a4a80',
      '#ffb75c',
      '#51448f',
      '#8c62a4',
      '#bd7d94',
      '#2d2a6b',
      '#7a5c96',
    ],
  },
  {
    at: 1,
    sun: 1.1,
    light: 11,
    inks: [
      '#4d4a96',
      '#c26e93',
      '#ff8e5c',
      '#dc8d93',
      '#ffcb6a',
      '#6154a0',
      '#ab7fae',
      '#ffbf98',
      '#40408a',
      '#a77fa6',
    ],
  },
  {
    at: 2,
    sun: 4.2,
    light: 13,
    inks: [
      '#7b86c4',
      '#f3a49c',
      '#ffb16c',
      '#f6bfae',
      '#ffdc82',
      '#7465ae',
      '#c897b0',
      '#ffd6a6',
      '#4a62a4',
      '#a7b3cb',
    ],
  },
  {
    at: 4,
    sun: 8,
    light: 17,
    inks: [
      '#83abd6',
      '#f9cdb2',
      '#ffcf86',
      '#f8d6c0',
      '#ffeaa6',
      '#7f74ba',
      '#d6aebb',
      '#ffe8c2',
      '#3579ad',
      '#94cdd2',
    ],
  },
  {
    at: 6,
    sun: 11,
    light: 21,
    inks: [
      '#6cb6d6',
      '#dbe3d3',
      '#ffdc92',
      '#f3e3cb',
      '#fff2b6',
      '#817bc0',
      '#dcbac0',
      '#fff0cd',
      '#1f85a8',
      '#83d6cf',
    ],
  },
  {
    at: 8,
    sun: 11.8,
    light: 25,
    inks: [
      '#5cbcd0',
      '#cfe9d8',
      '#ffe59a',
      '#eff0d6',
      '#fff8c9',
      '#8481c2',
      '#e2c4c3',
      '#fff5d8',
      '#148aa3',
      '#79dccf',
    ],
  },
].map((h) => h);

const PARSED = HOURS.map((h) => h.inks.map((c) => new Color(c)));

const dir = (out: Vector3, degrees: number) => {
  const e = (degrees * Math.PI) / 180;
  return out.set(Math.sin(SUN_AZ) * Math.cos(e), Math.sin(e), -Math.cos(SUN_AZ) * Math.cos(e));
};

export function setHour(j: number, light: DirectionalLight, focus: Vector3): void {
  let i = 0;
  while (i < HOURS.length - 2 && j > HOURS[i + 1].at) i++;
  const a = HOURS[i];
  const b = HOURS[i + 1];
  const t =
    smoothstep(0, 1, (j - a.at) / (b.at - a.at)) * 0.5 +
    0.5 * Math.min(1, Math.max(0, (j - a.at) / (b.at - a.at)));
  NAMES.forEach((n, k) => U[n].value.lerpColors(PARSED[i][k], PARSED[i + 1][k], t));
  dir(U.uSunDir.value, lerp(a.sun, b.sun, t));
  U.uNight.value = smoothstep(1.25, 0.1, j);
  U.uFog.value = lerp(0.0042, 0.0026, smoothstep(0, 5, j)) + 0.0022 * smoothstep(6.3, 7.2, j);
  dir(light.position, lerp(a.light, b.light, t))
    .multiplyScalar(70)
    .add(focus);
  light.target.position.copy(focus);
  light.target.updateMatrixWorld();
}

/** Summer sunrise on this coast is just after five. */
export function clock(j: number): string {
  const m = Math.round(4 * 60 + 46 + j * 15);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
