// An artist's lay figure: the little wooden person every drawing office keeps on the shelf. One unit
// tall, feet at y = 0, facing z. The same figure stands in for "the person" all through this world.
import type { Object3D } from 'three';
import { TINT } from './exhibit';
import { ball, revolve, T } from './geo';
import type { InkBuilder, Part } from './ink';

export interface Figure {
  root: Part;
  chest: Part;
  head: Part;
  /** Left then right. */
  arm: Part[];
  fore: Part[];
  thigh: Part[];
  shin: Part[];
  foot: Part[];
}

const limb = (len: number, r0: number, r1: number, seg: number, belly = 1.12) =>
  revolve(
    [
      [0, -len],
      [r1 * 0.7, -len + r1 * 0.12],
      [r1, -len + r1 * 0.6],
      [((r0 + r1) / 2) * belly, -len * 0.55],
      [r0 * belly, -len * 0.25],
      [r0 * 0.9, -r0 * 0.4],
      [r0 * 0.55, 0],
      [0, 0.002],
    ],
    seg,
  );

export function buildFigure(
  b: InkBuilder,
  parent: Object3D,
  o: { seg?: number; wood?: string; joint?: string } = {},
): Figure {
  const seg = o.seg ?? 24;
  const wood = o.wood ?? TINT.wood;
  const joint = o.joint ?? '#c9ad84';
  const s = { rough: 0.55 };
  const root = b.part('figure', parent);

  // Hips
  b.add(
    root,
    revolve(
      [
        [0, -0.045],
        [0.05, -0.04],
        [0.078, -0.005],
        [0.07, 0.035],
        [0.04, 0.05],
        [0, 0.052],
      ],
      seg,
    ),
    wood,
    T(0, 0.52, 0).scale({ x: 1.05, y: 1, z: 0.78 } as never),
    s,
  );
  b.add(root, ball(0.04, seg * 0.7), joint, T(0, 0.585, 0), s);

  const chest = b.part('chest', root);
  chest.position.y = 0.6;
  b.add(
    chest,
    revolve(
      [
        [0, 0],
        [0.055, 0.004],
        [0.075, 0.05],
        [0.1, 0.13],
        [0.1, 0.18],
        [0.075, 0.215],
        [0.028, 0.23],
        [0, 0.232],
      ],
      seg,
    ),
    wood,
    T(0, 0, 0).scale({ x: 1.12, y: 1, z: 0.74 } as never),
    s,
  );
  b.add(chest, ball(0.024, seg * 0.6), joint, T(0, 0.243, 0), s);

  const head = b.part('head', chest);
  head.position.y = 0.255;
  b.add(
    head,
    revolve(
      [
        [0, 0],
        [0.026, 0.004],
        [0.045, 0.035],
        [0.056, 0.08],
        [0.05, 0.122],
        [0.026, 0.144],
        [0, 0.148],
      ],
      seg,
    ),
    wood,
    T(0, 0, 0.004).scale({ x: 0.92, y: 1, z: 1.06 } as never),
    s,
  );

  const fig: Figure = { root, chest, head, arm: [], fore: [], thigh: [], shin: [], foot: [] };
  for (const x of [-1, 1]) {
    const arm = b.part('arm', chest);
    arm.position.set(x * 0.135, 0.185, 0);
    b.add(arm, ball(0.03, seg * 0.6), joint, undefined, s);
    b.add(arm, limb(0.15, 0.027, 0.022, seg * 0.7), wood, T(0, -0.012, 0), s);
    const fore = b.part('fore', arm);
    fore.position.y = -0.175;
    b.add(fore, ball(0.022, seg * 0.5), joint, undefined, s);
    b.add(fore, limb(0.125, 0.023, 0.016, seg * 0.7), wood, T(0, -0.01, 0), s);
    b.add(fore, ball(0.015, seg * 0.5), joint, T(0, -0.145, 0), s);
    b.add(fore, limb(0.075, 0.017, 0.013, seg * 0.6, 1.25), wood, T(0, -0.15, 0).scale({ x: 0.7, y: 1, z: 1.1 } as never), s); // prettier-ignore

    const thigh = b.part('thigh', root);
    thigh.position.set(x * 0.047, 0.495, 0);
    b.add(thigh, ball(0.036, seg * 0.6), joint, undefined, s);
    b.add(thigh, limb(0.205, 0.041, 0.03, seg * 0.8), wood, T(0, -0.012, 0), s);
    const shin = b.part('shin', thigh);
    shin.position.y = -0.235;
    b.add(shin, ball(0.029, seg * 0.5), joint, undefined, s);
    b.add(shin, limb(0.195, 0.034, 0.02, seg * 0.8, 1.05), wood, T(0, -0.012, 0), s);
    const foot = b.part('foot', shin);
    foot.position.y = -0.225;
    b.add(foot, ball(0.02, seg * 0.5), joint, undefined, s);
    b.add(foot, limb(0.105, 0.024, 0.026, seg * 0.7), wood, T(0, -0.02, -0.028, -Math.PI / 2 + 0.06).scale({ x: 1.05, y: 1, z: 0.7 } as never), s); // prettier-ignore
    fig.arm.push(arm);
    fig.fore.push(fore);
    fig.thigh.push(thigh);
    fig.shin.push(shin);
    fig.foot.push(foot);
  }
  return fig;
}

/** Mid-stride at `phase` (radians). */
export function runPose(f: Figure, phase: number, amount = 1): void {
  f.chest.rotation.x = 0.16 * amount;
  f.head.rotation.x = -0.08 * amount;
  [0, 1].forEach((i) => {
    const p = phase + i * Math.PI;
    f.thigh[i].rotation.x = -(0.25 + Math.sin(p) * 0.85) * amount;
    f.shin[i].rotation.x = (0.55 + Math.max(0, -Math.cos(p)) * 1.25) * amount;
    f.foot[i].rotation.x = 0.1 * amount;
    f.arm[i].rotation.x = Math.sin(p) * 0.95 * amount;
    f.arm[i].rotation.z = (i ? 1 : -1) * 0.14;
    f.fore[i].rotation.x = -1.5 * amount;
  });
}
