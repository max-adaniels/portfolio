// SmartHydro: a desktop tower, its control board, the farm's router and a phone.
import {
  AdditiveBlending,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  Euler,
  Group,
} from 'three';
import { damp, rng } from '../kit';
import { ball, box, Build, cbox, cyl, lathe, PAT, ring, sheet, tube, type Look } from './build';
import { drawText, screen } from './pixel';
import { groups, spring, type Bench, type Toy } from './toy';

const TIERS = 4;
const COL_BASE = 0.125;
const tierY = (t: number) => COL_BASE + 0.055 + t * 0.082;

/** A dashed beam of light between two things that are talking. */
function link(points: [number, number, number][], colour: string) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const mat = new ShaderMaterial({
    transparent: true,
    blending: AdditiveBlending,
    uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uC: { value: new Color(colour) } },
    vertexShader: `varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying float vU; uniform float uT, uOn; uniform vec3 uC; void main(){
      float d = smoothstep(.42, .5, fract(vU * 11. - uT * 1.6)) * step(vU, uOn * 1.02);
      if (d * uOn < .02) discard;
      gl_FragColor = vec4(uC * (d * 2.6 + .12) * smoothstep(0., .06, vU) * smoothstep(1., .94, vU) * uOn, 1.); }`,
  });
  const mesh = new Mesh(new TubeGeometry(curve, 40, 0.0022, 6), mat);
  return { mesh, u: mat.uniforms };
}

export function hydro({ ctx, mat, shared }: Bench): Toy {
  const home = new Vector3(-0.42, 0.762, -1.6);
  const { root, body } = groups(home);
  const white: Look = { c: '#ece6d8', r: 0.35 };
  const b = new Build();
  // Tray that keeps it all one thing you can pick up.
  b.add(box(0.47, 0.014, 0.25, 0.007, 3), { c: '#94613a', r: 0.42, p: PAT.woodX }, 0.02, 0, 0.02);
  const tx = -0.075;
  // Reservoir with a sight window, lid, column with a collar at each tier.
  b.add(
    lathe(
      [
        [0, 0.014],
        [0.068, 0.014],
        [0.074, 0.02],
        [0.08, 0.1],
        [0.079, 0.106],
        [0.084, 0.107],
        [0.085, 0.112],
        [0.083, 0.118],
        [0.05, 0.123],
        [0.034, 0.127],
        [0, 0.127],
      ],
      48,
    ),
    white,
    tx,
    0,
    0,
  );
  b.add(
    cbox(0.02, 0.062, 0.006, 0.003, 2),
    { c: '#2b6d78', r: 0.12, e: 0.35 },
    tx,
    0.058,
    0.0755,
    -0.07,
  );
  for (let i = 0; i < 5; i++)
    b.add(
      cbox(0.006, 0.0012, 0.002, 0.0004, 1),
      { c: '#33413f', r: 0.8 },
      tx + 0.016,
      0.034 + i * 0.012,
      0.0745 + i * 0.0008,
    );
  b.add(cyl(0.03, 0.03, 0.335, 0.004, 36), white, tx, 0.12, 0);
  for (let t = 0; t < TIERS; t++) {
    b.add(
      ring(0.031, 0.0035, 36, 8),
      { ...white, c: '#d8d0bf' },
      tx,
      tierY(t) - 0.03,
      0,
      Math.PI / 2,
    );
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 + t * 1.05 + 0.5;
      b.at(
        tx,
        tierY(t),
        0,
        (d) => {
          d.add(cyl(0.021, 0.015, 0.046, 0.002, 22), white, 0, 0, 0.026, 0.85);
          d.add(
            cyl(0.0175, 0.012, 0.012, 0.002, 18),
            { c: '#1f2a28', r: 0.9 },
            0,
            0.026,
            0.054,
            0.85,
          );
        },
        a,
      );
    }
  }
  b.add(
    lathe(
      [
        [0.036, 0.45],
        [0.037, 0.456],
        [0.03, 0.472],
        [0.012, 0.482],
        [0, 0.483],
      ],
      36,
    ),
    { c: '#d9762f', r: 0.35 },
    tx,
    0,
    0,
  );
  // Breadboard, ESP32-style board: shield can, chip, headers, USB, antenna trace.
  b.at(0.1, 0.014, 0.075, (d) => {
    d.add(box(0.1, 0.009, 0.055, 0.002), { c: '#efe9da', r: 0.6 });
    for (let i = 0; i < 16; i++)
      for (const z of [-0.021, -0.017, 0.017, 0.021])
        d.add(
          new PlaneGeometry(0.0018, 0.0018).rotateX(-Math.PI / 2),
          { c: '#2a2f2e', r: 0.9 },
          -0.0435 + i * 0.0058,
          0.0092,
          z,
        );
    d.add(box(0.058, 0.0022, 0.028, 0.0006, 1), { c: '#17352c', r: 0.35 }, -0.004, 0.013, 0);
    d.add(
      box(0.02, 0.0034, 0.018, 0.0007, 2),
      { c: '#c9ccc8', r: 0.25, m: 0.9 },
      -0.019,
      0.0152,
      0,
    );
    d.add(box(0.008, 0.0016, 0.008, 0.0003, 1), { c: '#0f1313', r: 0.4 }, 0.004, 0.0152, 0.002);
    d.add(box(0.008, 0.003, 0.009, 0.0008, 2), { c: '#c9ccc8', r: 0.25, m: 0.9 }, 0.023, 0.0152, 0);
    for (let i = 0; i < 5; i++)
      d.add(
        cbox(0.0005, 0.0004, 0.013, 0.0001, 1),
        { c: '#d9b06a', r: 0.3, m: 0.9 },
        -0.0325 + i * 0.0008,
        0.0154,
        0,
      );
    for (let i = 0; i < 14; i++)
      for (const z of [-0.0125, 0.0125]) {
        d.add(
          cbox(0.0009, 0.006, 0.0009, 0.0002, 1),
          { c: '#d9b06a', r: 0.3, m: 0.9 },
          -0.029 + i * 0.0038,
          0.0125,
          z,
        );
      }
  });
  // Wires to the pump and the probes in the water.
  const wires: [string, number, number, number][] = [
    ['#c8402b', 0.075, 0.062, -0.03],
    ['#1b2223', 0.085, 0.058, -0.015],
    ['#e0a13c', 0.095, 0.058, 0.0],
    ['#3c7f6d', 0.105, 0.062, 0.018],
    ['#e9e2d2', 0.115, 0.058, 0.03],
  ];
  wires.forEach(([c, x, z, dz], i) => {
    b.add(
      tube(
        [
          [x, 0.026, z],
          [x - 0.008, 0.06 + i * 0.006, z - 0.004],
          [0.045, 0.1 + i * 0.008, 0.03 + dz * 0.6],
          [0.012, 0.128 + (i % 2) * 0.01, dz * 0.7],
          [-0.016, 0.119, dz * 0.6],
        ],
        0.0016,
        40,
        7,
      ),
      { c, r: 0.45 },
    );
  });
  // Router: the farm's gateway to everywhere else.
  b.at(
    0.1,
    0.014,
    -0.07,
    (d) => {
      d.add(box(0.085, 0.022, 0.052, 0.006, 3), { c: '#232b2b', r: 0.4 });
      for (let i = 0; i < 7; i++)
        d.add(
          cbox(0.05, 0.0012, 0.002, 0.0004, 1),
          { c: '#0d1212', r: 0.8 },
          0,
          0.0222,
          -0.015 + i * 0.005,
        );
    },
    -0.12,
  );
  // Phone, propped up where anyone can read it.
  b.at(
    0.197,
    0.014,
    0.075,
    (d) => {
      d.add(box(0.05, 0.007, 0.04, 0.003), { c: '#7c4e2c', r: 0.45, p: PAT.woodX });
      d.at(
        0,
        0.058,
        -0.004,
        (p) => {
          p.add(cbox(0.057, 0.112, 0.008, 0.0038, 3), { c: '#171c1d', r: 0.25, m: 0.4 });
        },
        0,
        -0.28,
      );
    },
    -0.2,
    0,
    0,
    1.45,
  );
  body.add(b.mesh(mat));

  // Antennas droop when the signal goes.
  const antennas = new Build()
    .add(cyl(0.0024, 0.0034, 0.07, 0.001, 10), { c: '#232b2b', r: 0.45 })
    .add(ball(0.0045, 12, 8), { c: '#232b2b', r: 0.45 })
    .geometry();
  const ants = new InstancedMesh(antennas, mat, 2);
  ants.castShadow = true;
  body.add(ants);

  // Lettuces: one head, twelve cups, each on its own spring.
  const rand = rng(4);
  const head = new Build();
  const LEAVES = 17;
  for (let i = 0; i < LEAVES; i++) {
    const outer = i / (LEAVES - 1);
    const len = 0.03 + outer * 0.016;
    const wide = 0.02 + outer * 0.012;
    head.at(
      0,
      0,
      0,
      (d) => {
        // A frilled leaf: narrow at the heart, wide and wavy at the rim.
        d.add(
          sheet(8, 6, (u, v, o) => {
            const s = (u - 0.5) * 2;
            const w = wide * (0.25 + 0.75 * Math.pow(v, 0.6)) * (1 - 0.25 * Math.pow(v, 6));
            const frill = Math.sin(s * 9 + i) * Math.pow(v, 1.5) * (0.3 + 0.7 * s * s) * 0.0042;
            o.set(
              s * w,
              frill + s * s * w * 0.35 - v * v * len * 0.28 * outer,
              v * len * (1 - s * s * 0.22),
            );
          }),
          {
            c: ['#86b84c', '#73a945', '#a0cc62', '#5f9a40'][i % 4],
            r: 0.5,
            shade: (x, _y, z) => (Math.abs(x) < 0.0008 ? 1.25 : 1) * (0.45 + z * 17),
          },
        );
      },
      i * 2.4,
      -1.35 + outer * 1.0,
    );
  }
  const plants = new InstancedMesh(head.geometry(), mat, TIERS * 3);
  plants.castShadow = true;
  plants.receiveShadow = true;
  const cups = Array.from({ length: TIERS * 3 }, (_, i) => {
    const t = Math.floor(i / 3);
    const a = ((i % 3) * Math.PI * 2) / 3 + t * 1.05 + 0.5;
    return { a, y: tierY(t), s: 0.86 + rand() * 0.3, perk: spring(0, 70, 6) };
  });
  body.add(plants);
  // Untinted, but saying so lets these share a shader with the room's tinted things.
  for (const m of [ants, plants])
    for (let i = 0; i < m.count; i++) m.setColorAt(i, new Color('#ffffff'));

  // Clear feed pipe up the outside, and what falls back down the tower.
  const pipe = new ShaderMaterial({
    transparent: true,
    uniforms: { uT: { value: 0 }, uFill: { value: 0 }, uLamp: shared.lamp },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.);
      vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uT, uFill, uLamp; void main(){
      float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.);
      float w = smoothstep(uFill, uFill - .03, vUv.x) * step(.001, uFill);
      float bub = smoothstep(.72, .95, sin(vUv.x * 90. - uT * 16.) * .5 + .5);
      vec3 c = mix(vec3(.75, .82, .8) * (.12 + uLamp * .3), vec3(.2, .62, .7) * (.35 + uLamp * .5) + bub * vec3(.5, .7, .7), w);
      gl_FragColor = vec4(c + f * .25, mix(.16, .8, w) + f * .4); }`,
  });
  const feed = new CatmullRomCurve3(
    [
      [tx - 0.05, 0.11, -0.03],
      [tx - 0.062, 0.2, -0.034],
      [tx - 0.06, 0.4, -0.032],
      [tx - 0.05, 0.5, -0.024],
      [tx - 0.02, 0.512, -0.008],
      [tx, 0.482, 0],
    ].map((p) => new Vector3(p[0], p[1], p[2])),
  );
  const pipeMesh = new Mesh(new TubeGeometry(feed, 60, 0.0048, 10), pipe);
  pipeMesh.renderOrder = 2;
  body.add(pipeMesh);

  const DROPS = 72;
  const dropMat = new MeshBasicMaterial({ color: new Color('#a9e4e6').multiplyScalar(1.15) });
  const drops = new InstancedMesh(new SphereGeometry(0.0021, 8, 6), dropMat, DROPS);
  drops.frustumCulled = false;
  body.add(drops);

  // Status lights: four on the router, one on the board.
  const leds = new InstancedMesh(new SphereGeometry(0.0021, 8, 6), new MeshBasicMaterial(), 5);
  const m4 = new Matrix4();
  for (let i = 0; i < 4; i++)
    leds.setMatrixAt(i, m4.makeTranslation(0.073 + i * 0.011, 0.026, -0.045 + i * 0.0013));
  leds.setMatrixAt(4, m4.makeTranslation(0.117, 0.03, 0.082));
  leds.frustumCulled = false;
  body.add(leds);

  // Phone.
  const phone = screen(new PlaneGeometry(0.0525, 0.106), 48, 96, 1.25, 0.25);
  const prop = new Group();
  prop.position.set(0.197, 0.014, 0.075);
  prop.rotation.y = -0.2;
  prop.scale.setScalar(1.45);
  const slab = new Group();
  slab.position.set(0, 0.058, -0.004);
  slab.rotation.x = -0.28;
  phone.mesh.position.z = 0.0044;
  slab.add(phone.mesh);
  prop.add(slab);
  body.add(prop);

  const wifi = link(
    [
      [0.105, 0.09, -0.08],
      [0.16, 0.225, -0.02],
      [0.2, 0.19, 0.045],
    ],
    '#ffb765',
  );
  const blue = link(
    [
      [0.075, 0.035, 0.075],
      [0.12, 0.205, 0.11],
      [0.19, 0.19, 0.05],
    ],
    '#7fe0c4',
  );
  body.add(wifi.mesh, blue.mesh);

  let pump = false;
  let online = true;
  let flow = 0;
  let fill = 0;
  const droop = spring(0, 60, 5);
  const e = new Euler();
  const q = new Quaternion();
  const v = new Vector3();
  const s3 = new Vector3();
  const col = new Color();
  let drawn = '';

  function drawPhone(blink: boolean): void {
    const key = `${pump}${online}${blink}`;
    if (key === drawn) return;
    drawn = key;
    const { g } = phone;
    g.fillStyle = '#12201e';
    g.fillRect(0, 0, 48, 96);
    g.fillStyle = '#e8743b';
    g.fillRect(0, 0, 48, 13);
    drawText(g, 'TOWER', 24, 4, '#fff6df', 1, 'centre');
    // A picture of the tower, because that is all most people need.
    g.fillStyle = '#efe6d2';
    g.fillRect(22, 20, 4, 24);
    g.fillRect(17, 44, 14, 7);
    g.fillStyle = '#7fc05a';
    for (let i = 0; i < 3; i++) {
      g.fillRect(15, 21 + i * 8, 6, 3);
      g.fillRect(27, 24 + i * 8, 6, 3);
    }
    if (pump) {
      g.fillStyle = '#7fd3dc';
      for (let i = 0; i < 4; i++) g.fillRect(blink ? 13 : 34, 20 + i * 7 + (blink ? 3 : 0), 1, 3);
    }
    g.fillStyle = pump ? '#4f9a83' : '#2b3f3b';
    g.fillRect(4, 56, 40, 13);
    drawText(g, pump ? 'PUMP ON' : 'PUMP OFF', 24, 60, '#fff6df', 1, 'centre');
    drawText(
      g,
      online ? 'ONLINE' : 'NO SIGNAL',
      24,
      75,
      online ? '#ffc45e' : '#ff8f6b',
      1,
      'centre',
    );
    drawText(g, online ? '' : 'BLUETOOTH', 24, 84, '#8fe8cc', 1, 'centre');
    phone.push();
  }
  drawPhone(false);

  const toy: Toy = {
    root,
    body,
    home,
    hand: new Vector3(-0.3, 0.98, -1.05),
    mid: 0.255,
    rest: 0.25,
    face: -0.05,
    size: 0.31,
    view: new Vector3(0.12, 0.2, 1),
    hint: 'Drag to turn it',
    controls: [
      {
        kind: 'toggle',
        id: 'pump',
        label: 'Run the pump',
        value: false,
        onChange: (on) => {
          pump = on;
          ctx.announce(on ? 'Pump running. Water is climbing the tower.' : 'Pump off.');
        },
      },
      {
        kind: 'toggle',
        id: 'signal',
        label: 'Cut the signal',
        value: false,
        onChange: (cut) => {
          online = !cut;
          droop.to = cut ? 1 : 0;
          ctx.announce(
            cut ? 'Signal gone. The phone still reaches the tower over Bluetooth.' : 'Signal back.',
          );
        },
      },
    ],
    tap: () => {
      pump = !pump;
      ctx.syncControl('smart-hydro', 'pump', pump);
      ctx.announce(pump ? 'Pump running.' : 'Pump off.');
    },
    update: ({ time, dt, held }) => {
      const near = held > 0.02;
      fill = damp(fill, pump ? 1.04 : 0, pump ? 1.9 : 3, dt);
      flow = damp(flow, pump && fill > 0.9 ? 1 : 0, 3, dt);
      pipe.uniforms.uFill.value = fill < 0.01 ? 0 : fill;
      pipe.uniforms.uT.value = time;
      cups.forEach((c, i) => {
        // Water reaches the top tier first.
        const reached = flow > 0.15 + (TIERS - 1 - Math.floor(i / 3)) * 0.2;
        c.perk.to = reached ? 1 : 0;
        const p = c.perk.step(dt);
        e.set(0.55 - p * 0.42 + Math.sin(time * 1.3 + i) * 0.025 * (1 + flow), c.a, 0, 'YXZ');
        v.set(0, 0.034, 0.06)
          .applyAxisAngle(up, c.a)
          .add(s3.set(tx, c.y, 0));
        const k = c.s * (0.86 + p * 0.22);
        m4.compose(v, q.setFromEuler(e), s3.set(k * (1 + p * 0.06), k * (0.9 + p * 0.2), k));
        plants.setMatrixAt(i, m4);
      });
      plants.instanceMatrix.needsUpdate = true;

      drops.visible = flow > 0.02;
      if (drops.visible) {
        for (let i = 0; i < DROPS; i++) {
          const cup = cups[i % 12];
          const t = (time * (1.5 + (i % 5) * 0.08) + i * 0.377) % 1;
          const fall = 0.082 * t * t;
          const o = 0.036 + 0.01 * Math.sin(i * 5.1);
          const a = cup.a + 1.05 + Math.sin(i * 7.7) * 0.4;
          const k = flow * (t < 0.08 ? t / 0.08 : 1);
          m4.makeScale(k, k * (1 + t * 2.4), k).setPosition(
            tx + Math.sin(a) * o,
            cup.y - 0.02 - fall,
            Math.cos(a) * o,
          );
          drops.setMatrixAt(i, m4);
        }
        drops.instanceMatrix.needsUpdate = true;
      }

      const d = droop.step(dt);
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        e.set(-0.12 + d * 0.2, -0.12, side * (-0.12 - d * 1.15), 'YXZ');
        m4.compose(v.set(0.1 + side * 0.033, 0.033, -0.09), q.setFromEuler(e), s3.set(1, 1, 1));
        ants.setMatrixAt(i, m4);
      }
      ants.instanceMatrix.needsUpdate = true;

      const beat = (n: number) => 0.45 + 0.55 * (Math.sin(time * (5 + n * 2.3) + n) > -0.2 ? 1 : 0);
      for (let i = 0; i < 4; i++)
        leds.setColorAt(
          i,
          online ? col.set('#ffb03d').multiplyScalar(3.4 * beat(i)) : col.set('#1a1410'),
        );
      leds.setColorAt(4, col.set('#6be0bd').multiplyScalar(3 * (online ? beat(1.5) : beat(4))));
      leds.instanceColor!.needsUpdate = true;

      wifi.mesh.visible = blue.mesh.visible = near;
      if (near) {
        wifi.u.uT.value = blue.u.uT.value = time;
        wifi.u.uOn.value = damp(wifi.u.uOn.value, online ? held : 0, online ? 4 : 14, dt);
        blue.u.uOn.value = damp(blue.u.uOn.value, online ? 0 : 1, online ? 8 : 3, dt);
      }
      drawPhone(Math.floor(time * 3) % 2 === 0);
    },
  };
  return toy;
}
const up = new Vector3(0, 1, 0);
