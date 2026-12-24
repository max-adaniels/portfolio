// Odyssey: a lookout with a brass coin telescope and a signpost that can't agree with itself.
// Spin the arms, or send a paper boat out over the bay and watch its route glow behind it.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  QuadraticBezierCurve3,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { clamp, damp, rng, smoothstep } from '../kit';
import { Bench, P, ball, box, cyl, label, lathe, loft, plane, tube, type, v } from './build';
import { U, ink } from './ink';
import type { Landmark, Tick } from './landmark';

/** A folded paper boat, facing +z. */
function paperBoat(colour: string, mat: Material): Mesh {
  // Two hull sides, two raised ends and the peak in the middle: the classic newspaper fold.
  const tri = (pts: number[][]) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts.flat()), 3));
    g.computeVertexNormals();
    return g;
  };
  const b = new Bench();
  const L = 1;
  for (const s of [1, -1]) {
    const keel = [0, 0, L * 0.5];
    const keel2 = [0, 0, -L * 0.5];
    const lip = [s * 0.34, 0.3, L * 0.55];
    const lip2 = [s * 0.34, 0.3, -L * 0.55];
    const bow = [0, 0.52, L];
    const stern = [0, 0.52, -L];
    b.add(tri([keel, lip, lip2, keel, lip2, keel2]), s > 0 ? '#ffffff' : '#ffe9d2');
    b.add(tri([keel, bow, lip, keel2, lip2, stern]), s > 0 ? '#ffe2c4' : '#fff6ea');
    b.add(
      tri([
        [s * 0.04, 0.1, 0.5],
        [0, 0.86, 0],
        [s * 0.04, 0.1, -0.5],
      ]),
      s > 0 ? colour : '#fff3df',
    );
  }
  return b.mesh(mat);
}

interface Voyage {
  boat: Mesh;
  line: Mesh;
  pin: Mesh;
  curve: QuadraticBezierCurve3;
  t: number;
  progress: { value: number };
}

const ROUTES: [number, number, string][] = [
  [-9, -46, P.coral],
  [10, -52, P.sun],
  [-22, -62, '#ff8fa3'],
  [2, -76, '#ffd98a'],
  [23, -66, P.coral],
  [-13, -88, P.sun],
];

export function buildOdyssey(mat: Material, seaLevel: number): Landmark {
  const group = new Group();
  const b = new Bench();
  const r = rng(12);
  const deck = 0.55;

  // ---- Lookout deck ----
  for (let i = 0; i < 15; i++)
    b.add(
      box(0.29, 0.06, 3.1 + 0.05 * Math.sin(i * 7), 0.015),
      ['#d59a74', '#c98863', '#dda784'][i % 3],
      {
        p: [-2.1 + i * 0.3, deck, 0],
        r: [0, 0, (r() - 0.5) * 0.02],
      },
    );
  for (const z of [-1.3, 0, 1.3])
    b.add(box(4.5, 0.16, 0.12), P.woodDark, { p: [0, deck - 0.1, z] });
  for (const x of [-2.1, -0.7, 0.7, 2.1])
    for (const z of [-1.4, 1.4])
      b.add(cyl(0.07, 0.09, 1.6, 8), P.woodDark, { p: [x, deck - 0.8, z] });
  // Rope rail along the sea side.
  const posts = [-2.15, -1.05, 0.05, 1.15, 2.2];
  for (const x of posts) {
    b.add(cyl(0.05, 0.06, 1.05, 9), P.wood, { p: [x, deck + 0.5, -1.45] });
    b.add(ball(0.066, 9), P.white, { p: [x, deck + 1.05, -1.45] });
  }
  for (let i = 0; i < posts.length - 1; i++)
    for (const h of [0.88, 0.46]) {
      const mid = (posts[i] + posts[i + 1]) / 2;
      b.add(
        tube(
          [
            [posts[i], deck + h, -1.45],
            [mid, deck + h - 0.11, -1.45],
            [posts[i + 1], deck + h, -1.45],
          ],
          0.018,
          10,
          5,
        ),
        P.cream,
      );
    }
  // Two steps and a kitbag left on the boards.
  b.add(box(1.2, 0.07, 0.34), P.wood, { p: [-0.4, 0.34, 1.75] }).add(box(1.2, 0.07, 0.34), P.wood, {
    p: [-0.4, 0.12, 2.05],
  });
  b.add(
    loft(
      [
        { y: 0, rx: 0.2, rz: 0.15 },
        { y: 0.1, rx: 0.23, rz: 0.18 },
        { y: 0.36, rx: 0.2, rz: 0.15 },
        { y: 0.46, rx: 0.07, rz: 0.06 },
      ],
      14,
    ),
    P.teal,
    { p: [0.45, deck + 0.03, -0.85] },
  );
  b.add(
    loft(
      [
        { y: 0.02, rx: 0.13, rz: 0.05 },
        { y: 0.2, rx: 0.13, rz: 0.06 },
      ],
      12,
    ),
    '#2a7377',
    { p: [0.45, deck + 0.06, -0.69] },
  );
  b.add(
    tube(
      [
        [0.35, deck + 0.42, -0.85],
        [0.4, deck + 0.57, -0.85],
        [0.52, deck + 0.42, -0.85],
      ],
      0.014,
      10,
      5,
    ),
    P.sun,
  );
  // Folded map on the boards, crisp enough to read as a map.
  for (let i = 0; i < 4; i++)
    b.add(box(0.2, 0.008, 0.42, 0.002), i % 2 ? '#ffe5bd' : '#fff4dd', {
      p: [0.95 + i * 0.19, deck + 0.055, 0.35],
      r: [0, 0, i % 2 ? 0.2 : -0.2],
    });

  // Pedestal of the telescope.
  const TX = -1.05;
  const TZ = -0.35;
  b.add(
    lathe(
      [
        [0.001, 0],
        [0.24, 0],
        [0.24, 0.05],
        [0.16, 0.1],
        [0.09, 0.2],
        [0.075, 0.5],
        [0.1, 0.56],
        [0.075, 0.62],
        [0.065, 0.9],
        [0.12, 0.97],
        [0.001, 1],
      ],
      22,
    ),
    P.plum,
    { p: [TX, deck + 0.03, TZ] },
  );
  group.add(b.mesh(mat));

  // ---- The coin telescope: a fat brass viewer on a yoke ----
  const pan = new Group();
  pan.position.set(TX, deck + 1.05, TZ);
  const yoke = new Bench()
    .add(box(0.4, 0.05, 0.12, 0.02), P.brass, { p: [0, 0, 0] })
    .add(box(0.05, 0.36, 0.12, 0.02), P.brass, { p: [0.2, 0.17, 0] })
    .add(box(0.05, 0.36, 0.12, 0.02), P.brass, { p: [-0.2, 0.17, 0] })
    .add(cyl(0.05, 0.05, 0.48, 12), P.plum, { p: [0, 0.29, 0], r: [0, 0, Math.PI / 2] });
  pan.add(yoke.mesh(mat));
  const tilt = new Group();
  tilt.position.y = 0.3;
  pan.add(tilt);
  const scope = new Bench()
    .add(
      loft(
        [
          { y: -0.27, rx: 0.12, rz: 0.1 },
          { y: -0.24, rx: 0.155, rz: 0.13 },
          { y: 0.04, rx: 0.17, rz: 0.145 },
          { y: 0.2, rx: 0.165, rz: 0.14 },
          { y: 0.26, rx: 0.12, rz: 0.105 },
        ],
        24,
      ).rotateX(-Math.PI / 2),
      P.brass,
    )
    .add(new TorusGeometry(0.16, 0.012, 8, 30), '#fbd07a', { p: [0, 0, -0.05], s: [1.07, 0.92, 1] })
    .add(box(0.12, 0.1, 0.05, 0.015), P.plum, { p: [0, 0.02, 0.28] })
    // Coin slot and plate.
    .add(box(0.02, 0.09, 0.1, 0.008), '#fbd07a', { p: [0.17, -0.01, 0.02] })
    .add(box(0.012, 0.045, 0.012, 0.002), P.plum, { p: [0.182, -0.01, 0.02] });
  for (const s of [-1, 1]) {
    scope.add(cyl(0.062, 0.055, 0.2, 18), P.plum, {
      p: [s * 0.075, 0, -0.34],
      r: [Math.PI / 2, 0, 0],
    });
    scope.add(cyl(0.056, 0.056, 0.012, 18), '#a8e0e4', {
      p: [s * 0.075, 0, -0.443],
      r: [Math.PI / 2, 0, 0],
      emit: 0.5,
    });
    scope.add(
      lathe(
        [
          [0.03, 0],
          [0.034, 0.06],
          [0.044, 0.08],
          [0.044, 0.1],
          [0.026, 0.1],
        ],
        14,
      ),
      P.plum,
      { p: [s * 0.06, 0.02, 0.29], r: [Math.PI / 2, 0, 0] },
    );
  }
  tilt.add(scope.mesh(mat));
  group.add(pan);

  // ---- Signpost: each arm on its own bearing ----
  const POST: [number, number, number] = [1.2, deck, -0.35];
  const post = new Bench()
    .add(cyl(0.055, 0.075, 3.3, 10), P.wood, { p: [POST[0], POST[1] + 1.65, POST[2]], fade: 0.25 })
    .add(
      lathe(
        [
          [0.001, 0.16],
          [0.05, 0.12],
          [0.085, 0.04],
          [0.06, 0],
        ],
        14,
      ),
      P.coral,
      { p: [POST[0], POST[1] + 3.3, POST[2]] },
    );
  for (let i = 0; i < 5; i++)
    post.add(
      loft(
        [
          { y: -0.1, rx: 0.16 },
          { y: 0.03, rx: 0.13 },
          { y: 0.09, rx: 0.03 },
        ],
        7,
      ),
      i % 2 ? '#b99aa6' : '#cdb0b0',
      {
        p: [
          POST[0] + Math.cos(i * 1.26) * 0.18,
          POST[1] + 0.06,
          POST[2] + Math.sin(i * 1.26) * 0.18,
        ],
        r: [0, i, 0],
      },
    );
  group.add(post.mesh(mat));

  const words: [string, string, string, number][] = [
    ['VIENNA', P.coral, P.white, 0.35],
    ['ITHACA', '#34307a', '#ffe9c4', 3.45],
    ['LUNCH', P.sun, '#33123f', -0.5],
    ['THE LONG WAY', '#1b7577', P.white, 2.75],
    ['HOME', P.white, '#33123f', 0.05],
    ['ANYWHERE WARM', '#b8345a', P.white, 3.9],
  ];
  const atlas = label(1024, 1176, (g, w) => {
    words.forEach(([text, bg, fg], i) => {
      const y = i * 196;
      g.fillStyle = bg;
      g.fillRect(0, y, w, 196);
      g.globalAlpha = 0.14;
      g.fillStyle = '#33123f';
      for (let k = 0; k < 5; k++) g.fillRect(0, y + 20 + k * 40 + Math.sin(k * 9 + i) * 6, w, 2);
      g.globalAlpha = 1;
      type(g, text, w * 0.47, y + 104, w * 0.78, 128, fg);
    });
  });
  const armMat = ink({ map: atlas, side: DoubleSide, rim: 0.2, glow: 0.4 });
  const arms = words.map(([, bg, , yaw], i) => {
    const arm = new Group();
    arm.position.set(POST[0], POST[1] + 2.98 - i * 0.33, POST[2]);
    arm.rotation.y = yaw;
    const W = 1.3;
    const H = 0.26;
    // Board with a pointed end, and the lettering as a skin on both faces.
    const shape = new Bench()
      .add(box(W, H, 0.045, 0.012), bg, { p: [W / 2 - 0.12, 0, 0.09] })
      .add(cyl(0.165, 0.165, 0.045, 3), bg, {
        p: [W - 0.09, 0, 0.09],
        r: [Math.PI / 2, Math.PI / 2, 0],
        s: [0.92, 1, 0.8],
      });
    arm.add(shape.mesh(mat));
    for (const s of [1, -1]) {
      const face = plane(W * 0.98, H * 0.94);
      const uv = face.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - ((i + 1 - uv.getY(k)) * 196) / 1176);
      const skin = new Mesh(face, armMat);
      skin.position.set(W / 2 - 0.12, 0, 0.09 + s * 0.0245);
      if (s < 0) skin.rotation.y = Math.PI;
      arm.add(skin);
    }
    group.add(arm);
    return { arm, home: yaw, v: 0, loose: 0.75 + ((i * 37) % 10) / 18 };
  });

  // ---- Voyages ----
  const boatMat = ink({ side: DoubleSide, rim: 0.9, glow: 0.6 });
  const voyages: Voyage[] = ROUTES.map(([x, z, colour]) => {
    const a = v(0.2, seaLevel, -9);
    const c = v(x, seaLevel, z);
    const curve = new QuadraticBezierCurve3(a, v(x * -0.35, seaLevel, z * 0.55), c);
    const progress = { value: 0 };
    const line = new Mesh(
      ribbon(curve),
      new ShaderMaterial({
        uniforms: { ...U, uP: progress, uC: { value: new Color(colour) } },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        vertexShader: `attribute float t;attribute float e;varying float vT,vE;void main(){vT=t;vE=e;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform vec3 uC;uniform float uP,uTime;varying float vT,vE;void main(){
          if(vT>uP)discard; float dash=smoothstep(.62,.56,abs(fract(vT*26.)-.5)*1.6);
          float core=smoothstep(1.,.75,abs(vE)*2.2);
          float a=max(core*dash,.5*(1.-abs(vE)))*smoothstep(0.,.03,vT);
          vec3 c=mix(uC*vec3(1.,.8,.8),vec3(1.,.96,.8),core*dash*.8);
          gl_FragColor=vec4(c,a);
          #include <colorspace_fragment>
        }`,
      }),
    );
    line.renderOrder = 3;
    line.visible = false;
    const boat = paperBoat(colour, boatMat);
    boat.visible = false;
    boat.castShadow = false;
    const pin = new Bench()
      .add(
        lathe(
          [
            [0.001, 0],
            [0.2, 0.9],
            [0.5, 1.6],
            [0.52, 1.95],
            [0.36, 2.3],
            [0.001, 2.45],
          ],
          20,
        ),
        colour,
        { emit: 0.35 },
      )
      .add(ball(0.24, 12), P.white, { p: [0, 1.8, 0.36], emit: 0.6 })
      .mesh(mat, false);
    pin.position.copy(c);
    pin.visible = false;
    group.add(line, boat, pin);
    return { boat, line, pin, curve, t: -1, progress };
  });

  // Paper planes riding the updraught.
  const planes = [0, 1, 2].map((i) => {
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(
        new Float32Array([
          0, 0, 0.6, -0.34, 0.08, -0.4, -0.03, 0.02, -0.4, 0, 0, 0.6, 0.03, 0.02, -0.4, 0.34, 0.08,
          -0.4, 0, 0, 0.6, 0, -0.15, -0.4, 0, 0.02, -0.4,
        ]),
        3,
      ),
    );
    g.computeVertexNormals();
    const m = new Bench().add(g, [P.white, '#ffe1d2', '#fff1c9'][i]).mesh(boatMat);
    group.add(m);
    return m;
  });

  let next = 0;
  let follow: Voyage | null = null;
  const p = new Vector3();
  const q = new Vector3();
  const send = () => {
    const w = voyages[next];
    next = (next + 1) % voyages.length;
    w.t = 0;
    w.progress.value = 0;
    w.pin.visible = false;
    w.boat.visible = w.line.visible = true;
    follow = w;
  };

  return {
    group,
    frame: { w: 5.8, h: 4.5, centre: [0.05, 2.0, 0] },
    look: 1.22,
    rise: 0.16,
    hint: 'Drag to spin the signs',
    drag(dx) {
      for (const a of arms) a.v += dx * 0.045 * a.loose;
    },
    update(f: Tick) {
      for (const a of arms) {
        // Loose on the post: they spin freely, then a stiff breeze brings them home.
        const off = Math.sin(a.arm.rotation.y - a.home);
        if (Math.abs(a.v) < 5) a.v -= off * 7 * f.dt;
        a.v *= Math.exp(-1.15 * f.dt);
        a.arm.rotation.y += a.v * f.dt;
      }
      for (const w of voyages) {
        if (w.t < 0) continue;
        w.t = Math.min(1, w.t + f.dt / (8 - 4.5 * smoothstep(0.1, 0.6, w.t)));
        const e = w.t * w.t * (3 - 2 * w.t);
        w.curve.getPoint(e, p);
        w.curve.getPoint(Math.min(1, e + 0.01), q);
        const drop = Math.max(0, 1 - w.t * 14);
        const bob = f.reduced ? 0 : Math.sin(f.time * 2 + p.x) * 0.06;
        w.boat.position.copy(p).y += bob + drop * drop * 2.4 + 0.02;
        if (w.t < 0.99) w.boat.rotation.set(bob * 0.7, Math.atan2(q.x - p.x, q.z - p.z), bob * 1.6);
        w.boat.scale.setScalar(1.5 + 1.9 * e);
        w.progress.value = e;
        const pop = clamp((w.t - 0.94) / 0.06);
        w.pin.visible = pop > 0;
        w.pin.scale.setScalar(
          Math.max(0.01, 1.15 * pop * (1 + 0.5 * Math.sin(pop * 6.3) * (1 - pop))),
        );
      }
      // The telescope keeps an eye on the latest boat.
      const aim = follow && follow.t < 1 ? follow.boat.position : p.set(6, 1, -60);
      const yaw = Math.atan2(-(aim.x - TX), -(aim.z - TZ));
      pan.rotation.y = damp(pan.rotation.y, yaw, 3, f.dt);
      const flat = Math.hypot(aim.x - TX, aim.z - TZ);
      tilt.rotation.x = damp(tilt.rotation.x, Math.atan2(aim.y - 2, flat), 3, f.dt);
      planes.forEach((m, i) => {
        const a = f.time * (0.34 + i * 0.05) + i * 2.2;
        const R = 3.4 + i * 1.1;
        m.position.set(
          Math.sin(a) * R,
          3.6 + i * 0.55 + Math.sin(a * 2.3) * 0.3,
          -4.5 + Math.cos(a) * 2.2,
        );
        m.rotation.set(
          Math.sin(a * 2.3) * 0.18,
          Math.atan2(Math.cos(a) * R, -Math.sin(a) * 2.2),
          -0.45,
        );
      });
    },
    controls: (ctx) => [
      {
        kind: 'button',
        id: 'boat',
        label: 'Send a boat',
        onPress: () => {
          send();
          ctx.announce('A paper boat sets off across the bay.');
        },
      },
      {
        kind: 'button',
        id: 'spin',
        label: 'Spin the signs',
        onPress: () => arms.forEach((a) => (a.v += 11 * a.loose)),
      },
    ],
  };
}

/** A flat strip along a curve on the water. */
function ribbon(curve: QuadraticBezierCurve3): BufferGeometry {
  const n = 90;
  const pos: number[] = [];
  const t: number[] = [];
  const e: number[] = [];
  const idx: number[] = [];
  const p = new Vector3();
  const d = new Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    curve.getPoint(u, p);
    curve.getTangent(u, d);
    const w = 0.32 + u * 1.15;
    for (const s of [-1, 1]) {
      pos.push(p.x - d.z * s * w, p.y + 0.16, p.z + d.x * s * w);
      t.push(u);
      e.push(s);
    }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('t', new BufferAttribute(new Float32Array(t), 1));
  g.setAttribute('e', new BufferAttribute(new Float32Array(e), 1));
  g.setIndex(idx);
  return g;
}
