// The runner: jointed by hand and driven by a gait table, so the feet meet the ground, the arms
// counter the legs and the whole body answers to how fast you scroll.
import { Group, MathUtils, type Material } from 'three';
import { clamp, damp, lerp, smoothstep } from '../kit';
import { Bench, P, along, ball, box, loft, tube } from './build';

const HIP = 0.93;
const THIGH = 0.43;
const SHIN = 0.42;

// Joint angles in degrees through one stride, starting at foot strike.
type Track = readonly (readonly [number, number])[];
const HIP_T: Track = [
  [0, 30],
  [0.12, 14],
  [0.24, -8],
  [0.36, -24],
  [0.5, -4],
  [0.64, 34],
  [0.78, 52],
  [0.9, 42],
];
const KNEE_T: Track = [
  [0, 14],
  [0.12, 38],
  [0.24, 30],
  [0.36, 14],
  [0.5, 74],
  [0.64, 112],
  [0.78, 82],
  [0.9, 24],
];
const ANKLE_T: Track = [
  [0, 4],
  [0.12, 20],
  [0.24, 16],
  [0.36, -28],
  [0.5, -26],
  [0.64, -6],
  [0.78, 6],
  [0.9, 8],
];

/** Smooth, looping interpolation through a track. */
function sample(t: Track, phase: number): number {
  const p = phase - Math.floor(phase);
  const n = t.length;
  let i = n - 1;
  while (i > 0 && t[i][0] > p) i--;
  const g = (k: number) => {
    const w = Math.floor(k / n);
    const e = t[k - w * n];
    return [e[0] + w, e[1]] as const;
  };
  const [x0, y0] = g(i - 1);
  const [x1, y1] = g(i);
  const [x2, y2] = g(i + 1);
  const [x3, y3] = g(i + 2);
  const u = (p - x1) / (x2 - x1);
  const m1 = ((y2 - y0) / (x2 - x0)) * (x2 - x1);
  const m2 = ((y3 - y1) / (x3 - x1)) * (x2 - x1);
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * y2 + (u3 - u2) * m2
  );
}

interface Leg {
  hip: Group;
  knee: Group;
  ankle: Group;
}
interface Arm {
  shoulder: Group;
  elbow: Group;
}

export class Runner {
  readonly root = new Group();
  /** Where bags and jackets hang from. */
  readonly chest = new Group();
  readonly head = new Group();
  readonly wrist = new Group();
  readonly waist = new Group();
  private body = new Group();
  private pelvis = new Group();
  private legs: Leg[] = [];
  private arms: Arm[] = [];
  private phase = 0.05;
  private go = 0;
  private still = 0;
  /** 0 standing or running, 1 seated. */
  sit = 0;
  /** 0..1: turns the head towards the sea. */
  gaze = 0;
  /** Counts down through a side-arm throw. */
  throwing = 0;

  constructor(mat: Material) {
    const joint = (parent: Group, x: number, y: number, z: number) => {
      const g = new Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    this.root.add(this.body);
    this.body.add(this.pelvis);
    this.pelvis.position.y = HIP;

    this.pelvis.add(
      new Bench()
        .add(
          loft(
            [
              { y: -0.12, rx: 0.13, rz: 0.115 },
              { y: -0.05, rx: 0.172, rz: 0.135, z: -0.012 },
              { y: 0.05, rx: 0.165, rz: 0.125, z: -0.008 },
              { y: 0.12, rx: 0.145, rz: 0.105 },
            ],
            20,
          ),
          P.indigo,
        )
        .add(
          loft(
            [
              { y: 0.09, rx: 0.152, rz: 0.112 },
              { y: 0.125, rx: 0.15, rz: 0.11 },
            ],
            20,
          ),
          P.cream,
        )
        .mesh(mat),
    );
    this.waist = joint(this.pelvis, 0, 0.1, 0);

    // Torso: a singlet, loose at the hem.
    this.chest = joint(this.waist, 0, 0, 0);
    this.chest.add(
      new Bench()
        .add(
          loft(
            [
              { y: -0.045, rx: 0.168, rz: 0.13 },
              { y: 0.03, rx: 0.15, rz: 0.112 },
              { y: 0.13, rx: 0.152, rz: 0.108, z: 0.004 },
              { y: 0.25, rx: 0.182, rz: 0.122, z: 0.008 },
              { y: 0.35, rx: 0.19, rz: 0.118, z: 0 },
              { y: 0.4, rx: 0.182, rz: 0.104, z: -0.005 },
              { y: 0.435, rx: 0.15, rz: 0.095, z: -0.008 },
              { y: 0.455, rx: 0.095, rz: 0.07, z: -0.008 },
            ],
            22,
          ),
          P.coral,
        )
        // Sun-yellow sash, printed slightly off, like everything else here.
        .add(
          loft(
            [
              { y: 0.225, rx: 0.183, rz: 0.125, z: 0.007 },
              { y: 0.285, rx: 0.192, rz: 0.127, z: 0.006 },
            ],
            22,
          ),
          P.sun,
        )
        .add(
          loft(
            [
              { y: 0.44, rx: 0.062 },
              { y: 0.5, rx: 0.052 },
              { y: 0.56, rx: 0.054, z: 0.012 },
            ],
            12,
          ),
          P.skin,
        )
        .mesh(mat),
    );

    this.head = joint(this.chest, 0, 0.54, 0.01);
    this.head.add(
      new Bench()
        .add(
          loft(
            [
              { y: 0, rx: 0.045, rz: 0.05, z: 0.03 },
              { y: 0.03, rx: 0.062, rz: 0.078, z: 0.022 },
              { y: 0.09, rx: 0.076, rz: 0.094, z: 0.01 },
              { y: 0.15, rx: 0.081, rz: 0.099, z: 0.002 },
              { y: 0.2, rx: 0.073, rz: 0.09, z: -0.004 },
              { y: 0.235, rx: 0.045, rz: 0.055, z: -0.008 },
            ],
            18,
          ),
          P.skin,
        )
        // Hair: a cropped shell, heavier at the crown.
        .add(
          loft(
            [
              { y: 0.075, rx: 0.074, rz: 0.066, z: -0.036 },
              { y: 0.13, rx: 0.088, rz: 0.088, z: -0.022 },
              { y: 0.185, rx: 0.088, rz: 0.1, z: -0.008 },
              { y: 0.23, rx: 0.068, rz: 0.084, z: -0.002 },
              { y: 0.262, rx: 0.03, rz: 0.04, z: 0 },
            ],
            16,
          ),
          P.plum,
        )
        .add(
          loft(
            [
              { y: 0, rx: 0.011 },
              { y: 0.035, rx: 0.014, z: 0.01 },
              { y: 0.06, rx: 0.006 },
            ],
            8,
          ),
          P.skin,
          { p: [0, 0.08, 0.1] },
        )
        .add(ball(0.021, 8), P.skin, { p: [0.079, 0.105, -0.004], s: [0.5, 1.2, 0.9] })
        .add(ball(0.021, 8), P.skin, { p: [-0.079, 0.105, -0.004], s: [0.5, 1.2, 0.9] })
        .add(box(0.02, 0.006, 0.008, 0.002), P.plum, { p: [0.032, 0.125, 0.093] })
        .add(box(0.02, 0.006, 0.008, 0.002), P.plum, { p: [-0.032, 0.125, 0.093] })
        .add(
          tube(
            [
              [-0.02, 0.052, 0.094],
              [0, 0.047, 0.1],
              [0.02, 0.052, 0.094],
            ],
            0.003,
            6,
            4,
          ),
          P.plum,
        )
        .mesh(mat),
    );

    for (const side of [1, -1] as const) {
      const hip = joint(this.pelvis, 0.088 * side, -0.02, 0);
      hip.add(
        new Bench()
          .add(
            loft(
              [
                { y: 0.02, rx: 0.076, rz: 0.088 },
                { y: -0.12, rx: 0.077, rz: 0.088, z: 0.008 },
                { y: -0.28, rx: 0.061, rz: 0.068, z: 0.006 },
                { y: -THIGH, rx: 0.05, rz: 0.054 },
              ],
              14,
            ),
            P.skin,
          )
          .add(
            loft(
              [
                { y: 0.045, rx: 0.088, rz: 0.108 },
                { y: -0.08, rx: 0.095, rz: 0.112 },
                { y: -0.2, rx: 0.1, rz: 0.115, z: 0.002 },
              ],
              16,
            ),
            P.indigo,
          )
          .add(
            loft(
              [
                { y: -0.178, rx: 0.1, rz: 0.1155 },
                { y: -0.203, rx: 0.1025, rz: 0.1175 },
              ],
              16,
            ),
            P.sun,
          )
          .mesh(mat),
      );
      const knee = joint(hip, 0, -THIGH, 0);
      knee.add(
        new Bench()
          .add(
            loft(
              [
                { y: 0.045, rx: 0.044, rz: 0.048, z: 0.004 },
                { y: 0, rx: 0.05, rz: 0.055, z: 0.004 },
                { y: -0.1, rx: 0.052, rz: 0.06, z: -0.014 },
                { y: -0.2, rx: 0.043, rz: 0.05, z: -0.012 },
                { y: -0.33, rx: 0.03, rz: 0.034 },
                { y: -SHIN, rx: 0.032, rz: 0.038 },
              ],
              12,
            ),
            P.skin,
          )
          .add(
            loft(
              [
                { y: -0.3, rx: 0.036, rz: 0.04 },
                { y: -0.32, rx: 0.035, rz: 0.038 },
                { y: -SHIN, rx: 0.037, rz: 0.044 },
              ],
              12,
            ),
            P.white,
          )
          .mesh(mat),
      );
      const ankle = joint(knee, 0, -SHIN, 0);
      ankle.add(shoe(mat));
      this.legs.push({ hip, knee, ankle });

      const shoulder = joint(this.chest, 0.186 * side, 0.392, -0.005);
      shoulder.add(
        new Bench()
          .add(
            loft(
              [
                { y: 0.052, rx: 0.026, rz: 0.034, x: -0.03 * side },
                { y: 0.03, rx: 0.047, rz: 0.052, x: -0.008 * side },
                { y: 0.0, rx: 0.052, rz: 0.056 },
                { y: -0.12, rx: 0.044, rz: 0.049 },
                { y: -0.28, rx: 0.034, rz: 0.037 },
              ],
              12,
            ),
            P.skin,
          )
          .mesh(mat),
      );
      const elbow = joint(shoulder, 0, -0.28, 0);
      elbow.add(
        new Bench()
          .add(
            loft(
              [
                { y: 0.03, rx: 0.03, rz: 0.032 },
                { y: -0.05, rx: 0.039, rz: 0.041 },
                { y: -0.16, rx: 0.031, rz: 0.03 },
                { y: -0.235, rx: 0.023, rz: 0.021 },
              ],
              10,
            ),
            P.skin,
          )
          // A loose fist.
          .add(
            loft(
              [
                { y: -0.225, rx: 0.02, rz: 0.024 },
                { y: -0.265, rx: 0.026, rz: 0.04, z: 0.006 },
                { y: -0.31, rx: 0.026, rz: 0.038, z: 0.008 },
                { y: -0.33, rx: 0.014, rz: 0.022, z: 0.008 },
              ],
              10,
            ),
            P.skin,
          )
          .add(
            loft(
              [
                { y: 0, rx: 0.011 },
                { y: 0.05, rx: 0.009 },
              ],
              6,
            ),
            P.skin,
            { p: [-0.012 * side, -0.255, 0.034], r: [2.5, 0, 0] },
          )
          .mesh(mat),
      );
      if (side === -1) this.wrist = joint(elbow, 0, -0.21, 0);
      this.arms.push({ shoulder, elbow });
    }
  }

  /** Poses the body for a speed in metres per second. */
  update(dt: number, time: number, speed: number, reduced: boolean): void {
    const v = Math.abs(speed);
    this.go = damp(this.go, smoothstep(0.12, 2.6, v) * (1 - this.sit), v > 0.5 ? 9 : 4.5, dt);
    this.still =
      this.go < 0.08 ? Math.min(1, this.still + dt * 0.8) : Math.max(0, this.still - dt * 5);
    const cadence = clamp(1.05 + v * 0.085, 1.05, 1.85);
    if (v > 0.05) this.phase += dt * cadence * smoothstep(0.05, 1.4, v);
    const g = this.go;
    const rest = smoothstep(0, 1, this.still) * (1 - this.sit);
    const breath = reduced ? 0 : Math.sin(time * 2.6);
    const D = MathUtils.degToRad;

    // Legs, and how low the lowest shoe reaches below the hips.
    let reach = 0;
    this.legs.forEach((leg, i) => {
      const p = this.phase + i * 0.5;
      const stretch = lerp(0.62, 1.08, smoothstep(1, 9, v));
      const stand = i ? -5 : 7;
      let h = lerp(stand, sample(HIP_T, p) * stretch, g);
      let k = lerp(i ? 4 : 9, sample(KNEE_T, p) * lerp(0.7, 1.05, smoothstep(1, 9, v)), g);
      let a = lerp(i ? 9 : 2, sample(ANKLE_T, p), g);
      const swing = reduced ? 0 : Math.sin(time * 1.3 + i * 2.1) * 9;
      h = lerp(h, 84, this.sit);
      k = lerp(k, 74 + swing, this.sit);
      a = lerp(a, -14, this.sit);
      leg.hip.rotation.x = -D(h);
      leg.hip.rotation.z = D(lerp(i ? -4 : 4, i ? 1.5 : -1.5, g));
      leg.knee.rotation.x = D(k);
      leg.ankle.rotation.x = -D(a);
      const shin = D(h - k);
      const foot = D(h - k + a);
      const ankleY = -0.02 - THIGH * Math.cos(D(h)) - SHIN * Math.cos(shin);
      const heel = ankleY - 0.085 * Math.cos(foot) - 0.06 * Math.sin(foot);
      const toe = ankleY - 0.085 * Math.cos(foot) + 0.17 * Math.sin(foot);
      reach = Math.min(reach, heel, toe);
    });
    // Both feet leave the ground just before each strike.
    const half = (this.phase * 2) % 1;
    const flight = g * smoothstep(0.72, 0.84, half) * smoothstep(1, 0.9, half) * 0.055;
    this.pelvis.position.y = lerp(-reach + flight, 0.115, this.sit);

    const w = Math.PI * 2 * this.phase;
    const lean = lerp(0.02, 0.09 + 0.05 * smoothstep(3, 14, v), g);
    this.pelvis.rotation.set(0, -Math.cos(w + 0.5) * 0.1 * g, Math.cos(w) * 0.05 * g);
    this.waist.rotation.set(
      lean + rest * (0.06 + breath * 0.018) + this.sit * 0.1,
      Math.cos(w + 0.5) * 0.24 * g - this.throwing * 0.7,
      -Math.cos(w) * 0.045 * g,
    );
    const puff = 1 + breath * 0.022 * lerp(0.35, 1, rest);
    this.chest.scale.set(1, 1 + (puff - 1) * 0.3, puff);
    this.head.rotation.set(
      -lean * 0.8 - rest * 0.05,
      -Math.cos(w + 0.5) * 0.12 * g + this.gaze * 0.8,
      0,
    );

    this.arms.forEach((arm, i) => {
      const side = i ? -1 : 1;
      const s = -Math.sin(w + 2.1) * side;
      const amp = lerp(0.45, 0.85, smoothstep(1, 9, v));
      // Running, then hands on hips to get the breath back, then hands on the wall.
      let sx = lerp(0.05, 0.18 - s * amp, g);
      let sz = lerp(0.09, 0.13, g);
      let el = lerp(0.25, 1.62 - s * 0.32, g);
      let ey = lerp(0, 0.35, g);
      sx = lerp(sx, 0.42 + breath * 0.02, rest);
      sz = lerp(sz, 0.86, rest);
      el = lerp(el, 1.55, rest);
      ey = lerp(ey, 1.75, rest);
      sx = lerp(sx, 0.38, this.sit);
      sz = lerp(sz, 0.2, this.sit);
      el = lerp(el, 0.18, this.sit);
      ey = lerp(ey, 0, this.sit);
      if (side === -1 && this.throwing !== 0) {
        sx -= this.throwing * 0.6;
        sz += Math.abs(this.throwing) * 0.8;
        el += Math.max(0, this.throwing) * 1.1;
      }
      arm.shoulder.rotation.set(sx, 0, sz * side, 'ZXY');
      arm.elbow.rotation.set(-el, -ey * side, 0, 'YXZ');
    });
  }
}

/** The one thing that never gets left behind, so it gets the brightest ink. */
function shoe(mat: Material) {
  const len = [
    { y: -0.085, rx: 0.026, rz: 0.012, z: 0.052 },
    { y: -0.07, rx: 0.036, rz: 0.018, z: 0.056 },
    { y: 0, rx: 0.04, rz: 0.019, z: 0.058 },
    { y: 0.09, rx: 0.049, rz: 0.018, z: 0.06 },
    { y: 0.15, rx: 0.043, rz: 0.015, z: 0.055 },
    { y: 0.185, rx: 0.022, rz: 0.009, z: 0.046 },
  ];
  return new Bench()
    .add(along(loft(len, 14)), P.white, { p: [0, -0.006, 0] })
    .add(
      along(
        loft(
          [
            { y: -0.08, rx: 0.026, rz: 0.03, z: 0.02 },
            { y: -0.055, rx: 0.036, rz: 0.05, z: 0.002 },
            { y: 0, rx: 0.038, rz: 0.052, z: 0.002 },
            { y: 0.055, rx: 0.042, rz: 0.036, z: 0.02 },
            { y: 0.115, rx: 0.042, rz: 0.022, z: 0.034 },
            { y: 0.165, rx: 0.028, rz: 0.012, z: 0.042 },
          ],
          14,
        ),
      ),
      P.sun,
    )
    .add(box(0.084, 0.03, 0.02, 0.006), P.coral, { p: [0, -0.012, -0.03], r: [0.5, 0, 0] })
    .add(box(0.04, 0.008, 0.012, 0.003), P.white, { p: [0, 0.002, 0.06], r: [0.6, 0, 0] })
    .add(box(0.044, 0.008, 0.012, 0.003), P.white, { p: [0, -0.008, 0.08], r: [0.6, 0, 0] })
    .mesh(mat);
}
