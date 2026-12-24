// Beautiful You: an old monitor with a tiny clinic living inside it. One slider restores both.
import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { clamp, damp, rng, uNoise } from '../kit';
import {
  ball,
  box,
  Build,
  cbox,
  cyl,
  extrude,
  leaf,
  NOISE,
  PAT,
  roundRect,
  surface,
  tube,
  type Look,
} from './build';
import { groups, type Bench, type Toy } from './toy';

export function beauty({ ctx, shared }: Bench): Toy {
  const home = new Vector3(-2.06, 0.762, -0.74);
  const { root, body } = groups(home);
  const sweep = { value: 0.12 };
  // Everything here carries two coats of colour, so it needs its own copy of the material.
  const mat = surface(shared, sweep);

  const b = new Build(true);
  const shell: Look = { c: '#e9e0cc', old: '#a59d84', r: 0.5 };
  // Case: a deep bezel around the picture, a stepped back, vents, knobs and a foot.
  const front = roundRect(0.4, 0.335, 0.032);
  front.holes.push(roundRect(0.325, 0.245, 0.03));
  b.at(0, 0.055, 0, (d) => {
    d.add(extrude(front, 0.055, 0.007, 10), shell, 0, 0.168, 0.095);
    // Walls of the box behind the bezel, left open to the front.
    d.add(cbox(0.4, 0.024, 0.2, 0.01, 3), shell, 0, 0.324, 0.0);
    d.add(cbox(0.4, 0.04, 0.2, 0.01, 3), shell, 0, 0.02, 0.0);
    for (const s of [-1, 1]) d.add(cbox(0.036, 0.32, 0.2, 0.01, 3), shell, s * 0.182, 0.17, 0.0);
    const back = cbox(0.33, 0.28, 0.13, 0.03, 4);
    const p = back.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 - Math.max(0, 0.065 - p.getZ(i)) * 2.2;
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    d.add(back, { ...shell, c: '#ddd2ba', old: '#8d8670' }, 0, 0.17, -0.14);
    for (let i = 0; i < 9; i++)
      d.add(
        cbox(0.2, 0.004, 0.012, 0.001, 1),
        { c: '#57503f', old: '#3b3220', r: 0.8 },
        0,
        0.3375,
        -0.06 + i * 0.014,
      );
    d.add(
      cyl(0.012, 0.013, 0.012, 0.003, 24),
      { c: '#c9682f', old: '#5d5038', r: 0.4 },
      0.155,
      0.024,
      0.148,
      Math.PI / 2,
    );
    d.add(
      cyl(0.009, 0.01, 0.01, 0.002, 24),
      { c: '#d5c9ae', old: '#7f6c42', r: 0.4 },
      0.125,
      0.024,
      0.148,
      Math.PI / 2,
    );
    d.add(
      ball(0.0032, 12, 8),
      { c: '#8ff0c8', old: '#7a3d20', e: 2.4, r: 0.3 },
      -0.165,
      0.024,
      0.151,
    );
    for (let i = 0; i < 10; i++)
      d.add(
        cbox(0.0026, 0.016, 0.004, 0.001, 1),
        { c: '#6d6552', old: '#3f3520', r: 0.8 },
        -0.13 + i * 0.007,
        0.024,
        0.1495,
      );
    // The dark inside.
    d.add(
      cbox(0.33, 0.25, 0.004, 0.001, 1),
      { c: '#16302d', old: '#1c1a14', r: 1 },
      0,
      0.168,
      -0.085,
    );
    d.add(cbox(0.33, 0.004, 0.2, 0.001, 1), { c: '#16302d', old: '#1c1a14', r: 1 }, 0, 0.295, 0.0);
  });
  b.add(box(0.2, 0.03, 0.17, 0.012, 3), { ...shell, c: '#d5c9ae', old: '#857d66' }, 0, 0.03, -0.01);
  b.add(box(0.27, 0.032, 0.23, 0.012, 3), shell, 0, 0, 0.0);

  // The clinic. Floor of the scene is y = 0.105.
  const g0 = 0.102;
  const render: Look = { c: '#f4ead6', old: '#8c8a80', r: 0.9, p: PAT.plaster };
  const timber: Look = { c: '#a8713f', old: '#5b5348', r: 0.5, p: PAT.woodY };
  const sage: Look = { c: '#5f8a72', old: '#6a6a62', r: 0.5 };
  b.at(0, g0, 0, (d) => {
    // Pavement and step.
    for (let i = 0; i < 9; i++)
      for (let k = 0; k < 3; k++)
        d.add(
          cbox(0.034, 0.006, 0.033, 0.0015, 1),
          {
            c: ['#cdbb9a', '#d9c8a8', '#c2ae8b'][(i * 2 + k) % 3],
            old: ['#5f5e59', '#6b6963', '#55534d'][(i + k) % 3],
            r: 0.9,
          },
          -0.144 + i * 0.036,
          0,
          0.012 + k * 0.035,
        );
    d.add(
      box(0.066, 0.009, 0.026, 0.002),
      { c: '#e6d9bd', old: '#77756d', r: 0.8 },
      0.063,
      0.002,
      0.004,
    );
    // Shop wall around a window and a door.
    d.add(cbox(0.02, 0.15, 0.03, 0.002, 1), render, -0.135, 0.075, -0.03);
    d.add(cbox(0.022, 0.15, 0.03, 0.002, 1), render, 0.017, 0.075, -0.03);
    d.add(cbox(0.044, 0.15, 0.03, 0.002, 1), render, 0.123, 0.075, -0.03);
    d.add(cbox(0.15, 0.036, 0.03, 0.002, 1), render, -0.055, 0.018, -0.03);
    d.add(cbox(0.29, 0.05, 0.03, 0.002, 1), render, 0, 0.145, -0.03);
    d.add(
      cbox(0.3, 0.012, 0.042, 0.003, 2),
      { ...render, c: '#e4d5b6', old: '#77756b' },
      0,
      0.175,
      -0.026,
    );
    // Window: the light inside only comes on once it is restored.
    d.add(
      cbox(0.132, 0.086, 0.004, 0.001, 1),
      { c: '#ffcf8a', old: '#23241f', r: 0.5, e: 1.15 },
      -0.059,
      0.078,
      -0.046,
    );
    for (const x of [-0.124, -0.081, -0.037, 0.007])
      d.add(cbox(0.005, 0.088, 0.01, 0.001, 1), sage, x, 0.079, -0.016);
    d.add(cbox(0.134, 0.005, 0.01, 0.001, 1), sage, -0.059, 0.036, -0.016);
    d.add(cbox(0.142, 0.006, 0.018, 0.002, 1), { ...timber, p: PAT.woodX }, -0.059, 0.033, -0.01);
    // Shelves of bottles inside.
    const r = rng(8);
    for (const y of [0.052, 0.082]) {
      d.add(cbox(0.126, 0.002, 0.012, 0.0005, 1), timber, -0.059, y, -0.036);
      for (let i = 0; i < 11; i++) {
        const h = 0.009 + r() * 0.01;
        d.add(
          cyl(0.0024, 0.0032, h, 0.0006, 8),
          { c: ['#c9682f', '#f4ead6', '#5f8a72', '#d9a14a'][i % 4], old: '#45443c', r: 0.3 },
          -0.114 + i * 0.011,
          y + 0.001,
          -0.036,
        );
      }
    }
    // Door.
    d.add(
      cbox(0.07, 0.122, 0.006, 0.001, 1),
      { ...sage, c: '#4d7861', old: '#5d4a3a' },
      0.064,
      0.064,
      -0.034,
    );
    d.add(
      cbox(0.044, 0.062, 0.004, 0.001, 1),
      { c: '#ffd79a', old: '#1f201c', e: 0.95 },
      0.064,
      0.084,
      -0.031,
    );
    for (const s of [-1, 1])
      d.add(cbox(0.006, 0.128, 0.012, 0.001, 1), sage, 0.064 + s * 0.037, 0.064, -0.018);
    d.add(
      ball(0.0028, 10, 8),
      { c: '#d9a14a', old: '#4a4234', m: 0.8, r: 0.3 },
      0.041,
      0.058,
      -0.029,
    );
    // Awning, striped.
    for (let i = 0; i < 12; i++) {
      const x = -0.128 + i * 0.0125;
      const on = i % 2 === 0;
      d.at(
        x,
        0.128,
        -0.012,
        (a) => {
          a.add(
            cbox(0.0125, 0.003, 0.05, 0.0008, 1),
            {
              c: on ? '#c9682f' : '#f7ecd4',
              old: on ? '#5d5a52' : '#807d73',
              r: 0.85,
              p: PAT.cloth,
            },
            0,
            0,
            0.022,
          );
          a.add(
            cyl(0.00625, 0.00625, 0.003, 0.0004, 12),
            { c: on ? '#c9682f' : '#f7ecd4', old: on ? '#5d5a52' : '#807d73', r: 0.85 },
            0,
            -0.0015,
            0.047,
          );
        },
        0,
        0.5,
      );
    }
    // Lamp by the door.
    d.add(
      tube(
        [
          [0.112, 0.112, -0.012],
          [0.112, 0.12, 0.0],
          [0.112, 0.112, 0.009],
        ],
        0.0012,
        10,
        6,
      ),
      { c: '#23302d', old: '#3d3a33', r: 0.5 },
    );
    d.add(ball(0.0055, 14, 10), { c: '#ffdca3', old: '#3b3a34', e: 2.6 }, 0.112, 0.107, 0.009);
    // Bench.
    d.add(cbox(0.06, 0.004, 0.016, 0.001, 1), { ...timber, p: PAT.woodX }, -0.09, 0.022, 0.034);
    for (const x of [-0.112, -0.068])
      d.add(
        cbox(0.003, 0.02, 0.014, 0.0008, 1),
        { c: '#23302d', old: '#3d3a33', r: 0.5 },
        x,
        0.011,
        0.034,
      );
  });
  body.add(b.mesh(mat));

  // Sign: hangs off one nail until it is put right.
  const signB = new Build(true);
  signB.add(cbox(0.2, 0.03, 0.006, 0.002, 2), { c: '#28504a', old: '#4b483f', r: 0.5 });
  signB.text(
    'BEAUTIFUL YOU',
    0.0031,
    0.003,
    { c: '#ffe2ad', old: '#8b8674', e: 0.7, r: 0.5 },
    0,
    -0.002,
    0.0042,
  );
  signB.text(
    'SINCE 1989',
    0.0015,
    0.002,
    { c: '#d9a14a', old: '#77725f', r: 0.5 },
    0,
    -0.0118,
    0.0042,
  );
  const sign = new Group();
  const signMesh = signB.mesh(mat);
  signMesh.position.set(0.09, -0.008, 0);
  sign.add(signMesh);
  sign.position.set(-0.09, g0 + 0.158, -0.006);
  body.add(sign);

  // Planks nailed over the window, which drop off.
  const boards = [0, 1, 2].map(() => {
    const m = new Build(true)
      .add(cbox(0.146, 0.015, 0.004, 0.001, 1), {
        c: '#6b5a42',
        old: '#6b5a42',
        r: 0.9,
        p: PAT.woodX,
      })
      .add(ball(0.0018, 8, 6), { c: '#99958a', old: '#99958a', m: 0.8, r: 0.4 }, -0.066, 0, 0.0025)
      .add(ball(0.0018, 8, 6), { c: '#99958a', old: '#99958a', m: 0.8, r: 0.4 }, 0.066, 0, 0.0025)
      .mesh(mat);
    body.add(m);
    return m;
  });

  // Plants in pots and window boxes that grow back.
  const rand = rng(31);
  const grow: { g: Group; x: number; s: number }[] = [];
  const bush = (x: number, y: number, z: number, n: number, size: number, flower: string) => {
    const p = new Build(true);
    for (let i = 0; i < n; i++) {
      const c = ['#5f9a4e', '#4c8347', '#7bb05c'][i % 3];
      p.at(
        x,
        y,
        z,
        (d) => {
          d.add(leaf(size * (0.7 + rand() * 0.5), size * 0.42, 1.0, 0.3, 3), {
            c,
            old: '#6b5e3c',
            r: 0.6,
          });
        },
        i * 2.4,
        -0.5 - rand() * 0.7,
      );
      if (i % 2 === 0)
        p.add(
          ball(size * 0.11, 8, 6),
          { c: flower, old: '#5d5136', r: 0.6, e: 0.12 },
          x + Math.sin(i * 2.4) * size * 0.32,
          y + size * (0.55 + rand() * 0.35),
          z + Math.cos(i * 2.4) * size * 0.32,
        );
    }
    const g = new Group();
    // Built where it stands, so the restoring edge crosses it at the right moment.
    const m = p.mesh(mat);
    m.position.set(-x, -y, -z);
    g.add(m);
    g.position.set(x, y, z);
    body.add(g);
    grow.push({ g, x, s: 0 });
  };
  const pots = new Build(true);
  for (const x of [0.018, 0.112])
    pots.add(
      cyl(0.0105, 0.0075, 0.019, 0.002, 20),
      { c: '#c9682f', old: '#5f5549', r: 0.8 },
      x,
      g0 + 0.003,
      0.03,
    );
  pots.add(
    cbox(0.12, 0.012, 0.013, 0.002, 2),
    { c: '#a8713f', old: '#5b5348', r: 0.6, p: PAT.woodX },
    -0.059,
    g0 + 0.026,
    0.0,
  );
  body.add(pots.mesh(mat));
  bush(0.018, g0 + 0.021, 0.03, 13, 0.034, '#f2b04f');
  bush(0.112, g0 + 0.021, 0.03, 13, 0.034, '#e9784a');
  bush(-0.09, g0 + 0.03, 0.001, 8, 0.018, '#f7ecd4');
  bush(-0.03, g0 + 0.03, 0.001, 8, 0.018, '#e9784a');

  // Picture glass: curved, dusty and hissing on the side that has not been seen to yet.
  const glassGeo = new PlaneGeometry(0.33, 0.25, 24, 18);
  const gp = glassGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const [x, y] = [gp.getX(i) / 0.165, gp.getY(i) / 0.125];
    gp.setZ(i, -0.016 * (x * x + y * y));
  }
  glassGeo.computeVertexNormals();
  const glass = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uT: shared.time, uSweep: sweep, uLamp: shared.lamp, uNoise },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.);
      vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform float uT, uSweep, uLamp; ${NOISE} void main(){
      vec3 n = normalize(vN), v = normalize(vV); vec3 r = reflect(-v, n);
      float worn = 1. - smoothstep(-.01, .01, uSweep * .46 - .23 - (vUv.x - .5) * .33);
      float hiss = h21(floor(vUv * vec2(120., 92.)) + floor(uT * 14.));
      float line = .5 + .5 * sin(vUv.y * 92. * 3.1416);
      float dust = fbm(vUv * 9.) * fbm(vUv * 34. + 4.);
      vec3 c = vec3(.62, .58, .46) * dust * (.35 + uLamp * .5) + hiss * .1; float a = worn * (.14 + dust * .7 + .1 * line);
      float soft = smoothstep(.12, .0, abs(r.x * .55 + r.y - .95)) * .3 + pow(1. - abs(dot(n, v)), 4.) * .5;
      gl_FragColor = vec4(mix(c, vec3(1., .92, .8), soft / max(a + soft, .001)), a + soft * .5); }`,
  });
  const glassMesh = new Mesh(glassGeo, glass);
  glassMesh.position.set(0, 0.223, 0.128);
  glassMesh.renderOrder = 3;
  body.add(glassMesh);

  let want = 0.12;
  let last = -1;
  let swing = 0;
  let swingV = 0;

  return {
    root,
    body,
    home,
    hand: new Vector3(-1.42, 0.92, -0.5),
    mid: 0.21,
    rest: Math.PI / 2 - 0.15,
    face: 1.12,
    size: 0.26,
    view: new Vector3(1, 0.12, 0.5),
    hint: 'Slide to restore it',
    controls: [
      {
        kind: 'range',
        id: 'restore',
        label: 'Restore it',
        value: 12,
        min: 0,
        max: 100,
        step: 1,
        format: (v) => `${v}% restored`,
        onChange: (v) => (want = v / 100),
      },
    ],
    drag: (dx) => {
      want = clamp(want + dx / 320);
      ctx.syncControl('beautiful-you', 'restore', Math.round(want * 100));
      return true;
    },
    tap: () => {
      want = want > 0.5 ? 0 : 1;
      ctx.syncControl('beautiful-you', 'restore', want * 100);
    },
    update: ({ dt, held }) => {
      sweep.value = damp(sweep.value, want, 7, dt);
      if (Math.abs(sweep.value - want) < 0.0005) sweep.value = want;
      const at = sweep.value * 0.46 - 0.23;
      const past = (x: number, w: number) => clamp((at - x) / w);
      // The sign swings on its nail, then somebody finds the second one.
      const tilt = -0.42 * (1 - past(-0.1, 0.14));
      swingV += ((tilt - swing) * 120 - swingV * 5) * dt;
      swing += swingV * dt;
      sign.rotation.z = swing;
      boards.forEach((m, i) => {
        const k = past(-0.11 + i * 0.028, 0.05);
        const drop = k * k;
        m.position.set(-0.059, g0 + 0.052 + i * 0.026 - drop * 0.11, -0.004 + k * 0.02);
        m.rotation.set(k * 1.2, 0, [0.1, -0.14, 0.06][i] + k * 0.9);
        m.scale.setScalar(Math.max(0.001, 1 - smooth(k)));
      });
      for (const p of grow) {
        const k = past(p.x - 0.01, 0.06);
        p.s += (0.35 + k * 0.65 - p.s) * (1 - Math.exp(-7 * dt));
        p.g.scale.set(0.55 + p.s * 0.45, p.s, 0.55 + p.s * 0.45);
      }
      if (last !== want && held > 0.5) {
        if (want >= 0.995) ctx.announce('Restored. The lights are on.');
        last = want;
      }
    },
  };
}
const smooth = (k: number) => k * k * k;
