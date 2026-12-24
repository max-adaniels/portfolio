// Stride: a running watch on its charger, throwing the run up as a level map made of light.
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  CircleGeometry,
  OctahedronGeometry,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  CylinderGeometry,
} from 'three';
import { clamp, damp } from '../kit';
import { ball, box, Build, cbox, cyl, lathe, PAT, ring, sheet, tube, type Look } from './build';
import { drawText, screen } from './pixel';
import { groups, spring, type Bench, type Toy } from './toy';

const MAP = 0.17;
/** Made-up ground: a headland on one side, a bay on the other. */
const ground = (x: number, z: number): number => {
  const hill = 0.062 * Math.exp(-((x + 0.07) ** 2 + (z + 0.05) ** 2) / 0.0042);
  const ridge = 0.034 * Math.exp(-((x - 0.03) ** 2 + (z + 0.1) ** 2) / 0.003);
  const knoll = 0.03 * Math.exp(-((x - 0.02) ** 2 + (z - 0.055) ** 2) / 0.0019);
  const coast = 0.012 * Math.tanh((0.07 - x + Math.sin(z * 26) * 0.018) * 40);
  return hill + ridge + knoll + coast + 0.003 * Math.sin(x * 70) * Math.sin(z * 60);
};
const ROUTE: [number, number][] = [
  [0.085, 0.112],
  [0.052, 0.085],
  [0.058, 0.04],
  [0.066, 0.0],
  [0.045, -0.045],
  [0.062, -0.088],
  [0.03, -0.128],
  [-0.028, -0.118],
  [-0.03, -0.07],
  [-0.068, -0.03],
  [-0.115, -0.045],
  [-0.128, 0.008],
  [-0.09, 0.05],
  [-0.042, 0.032],
  [-0.03, 0.082],
  [-0.075, 0.115],
  [-0.03, 0.142],
];

export function stride({ ctx, mat, shared }: Bench): Toy {
  const home = new Vector3(0.68, 1.033, -1.87);
  const { root, body } = groups(home);
  const b = new Build();
  const rubber: Look = { c: '#28504a', r: 0.7 };
  // Charging stand: walnut block, brass post, puck and cable.
  b.add(box(0.12, 0.016, 0.085, 0.006, 3), { c: '#6b4128', r: 0.36, p: PAT.woodX });
  b.add(
    cyl(0.007, 0.008, 0.05, 0.002, 16),
    { c: '#c08a3e', r: 0.28, m: 0.95 },
    0,
    0.014,
    -0.018,
    0.12,
  );
  b.add(
    tube(
      [
        [0, 0.02, -0.03],
        [0.02, 0.012, -0.05],
        [0.07, 0.004, -0.058],
        [0.13, 0.003, -0.04],
      ],
      0.0022,
      30,
      8,
    ),
    { c: '#e9e2d2', r: 0.5 },
  );
  b.at(
    0,
    0.086,
    0.0,
    (d) => {
      d.add(
        cyl(0.023, 0.023, 0.007, 0.002, 36),
        { c: '#e9e2d2', r: 0.35 },
        0,
        0,
        -0.018,
        Math.PI / 2,
      );
      // Case, ceramic bezel with minute marks, three buttons.
      d.add(
        lathe(
          [
            [0, 0],
            [0.024, 0],
            [0.0285, 0.0025],
            [0.0298, 0.006],
            [0.0296, 0.0105],
            [0.0275, 0.0132],
            [0.0258, 0.0138],
            [0.0245, 0.0128],
            [0, 0.0126],
          ],
          64,
        ),
        { c: '#30383a', r: 0.3, m: 0.75 },
        0,
        0,
        -0.0105,
        Math.PI / 2,
      );
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const big = i % 5 === 0;
        d.add(
          cbox(big ? 0.0008 : 0.0004, big ? 0.0022 : 0.0014, 0.0003, 0.0001, 1),
          { c: big ? '#ffc45e' : '#cfc7b4', r: 0.5, e: big ? 0.4 : 0 },
          Math.sin(a) * 0.0262,
          Math.cos(a) * 0.0262,
          0.0034,
          0,
          0,
          -a,
        );
      }
      for (const a of [0.55, 0, -0.55])
        d.add(
          cyl(0.0024, 0.0024, 0.0045, 0.0008, 14),
          { c: a ? '#8f979a' : '#e8743b', r: 0.3, m: a ? 0.8 : 0.1 },
          Math.cos(a) * 0.0285,
          Math.sin(a) * 0.0285,
          -0.004,
          0,
          0,
          a - Math.PI / 2,
        );
      // Strap, ribbed, curving away behind.
      for (const s of [-1, 1]) {
        d.add(
          sheet(8, 40, (u, v, o) => {
            const wide = (0.0125 - v * 0.0025) * (u - 0.5) * 2;
            const a = v * 2.35;
            const crown = 0.0012 * (1 - (u * 2 - 1) ** 2);
            const rr = 0.029;
            o.set(
              wide,
              s * (0.0255 + Math.sin(a) * rr * 0.62),
              -0.004 - (1 - Math.cos(a)) * rr * 0.92 + crown,
            );
          }),
          rubber,
        );
        for (let i = 0; i < 9; i++) {
          const a = 0.3 + i * 0.2;
          const y = s * (0.0255 + Math.sin(a) * 0.018);
          d.add(
            cbox(0.021 - i * 0.0004, 0.0012, 0.0016, 0.0004, 1),
            { ...rubber, c: '#1f403b' },
            0,
            y,
            -0.0032 - (1 - Math.cos(a)) * 0.0267,
            -a * s * 0.8,
          );
        }
      }
      d.add(
        cbox(0.026, 0.0045, 0.0045, 0.0015, 2),
        { c: '#8f979a', r: 0.3, m: 0.8 },
        0,
        -0.0415,
        -0.024,
      );
    },
    0,
    -0.22,
    0,
    1.4,
  );
  body.add(b.mesh(mat));

  const face = screen(new CircleGeometry(0.0245, 48), 56, 56, 1.3, 0.22);
  const faceHost = new Group();
  faceHost.position.set(0, 0.086, 0);
  faceHost.scale.setScalar(1.4);
  faceHost.rotation.x = -0.22;
  face.mesh.position.z = 0.0028;
  faceHost.add(face.mesh);
  body.add(faceHost);

  // ---- The hologram ----
  const holo = new Group();
  holo.position.set(0, 0.205, 0.0);
  body.add(holo);
  const u = {
    uT: shared.time,
    uP: { value: 0.35 },
    uOn: { value: 0 },
    uRun: { value: new Vector3() },
  };
  const terrain = new Mesh(
    sheet(110, 110, (a, c, o) => {
      const [x, z] = [(a - 0.5) * 2 * MAP, (c - 0.5) * -2 * MAP];
      o.set(x, ground(x, z), z);
    }),
    new ShaderMaterial({
      transparent: true,
      side: DoubleSide,
      uniforms: u,
      vertexShader: `varying vec3 vP; uniform float uOn; void main(){ vP = position; vec3 p = position; p.y *= uOn;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec3 vP; uniform float uT, uOn; uniform vec3 uRun; void main(){
        float r = length(vP.xz) / ${MAP.toFixed(3)}; if (r > 1. || r > uOn * 1.05) discard;
        float h = vP.y * 190.; float w = fwidth(h);
        float line = 1. - smoothstep(0., 1.4 * w, abs(fract(h - .5) - .5));
        float major = 1. - smoothstep(0., 1.8 * w, abs(fract(h * .25 - .5) - .5) * 4.);
        float sea = smoothstep(.0, -.004, vP.y);
        vec2 gq = vP.xz * 90.; vec2 gw = fwidth(gq); vec2 ga = abs(fract(gq - .5) - .5) / gw;
        float grid = 1. - min(1., min(ga.x, ga.y));
        vec3 teal = vec3(.36, .86, .72), sand = vec3(1., .72, .38);
        vec3 c = mix(teal, sand, smoothstep(.012, .06, vP.y));
        float a = .1 + line * .45 + major * .35 + grid * .07;
        a = mix(a, .05 + .3 * step(.72, fract(vP.z * 60. + sin(vP.x * 40. + uT) * .3 + uT * .15)), sea);
        a += .7 * exp(-length(vP.xz - uRun.xz) * 55.);
        float edge = smoothstep(1., .86, r) + smoothstep(.985, .995, r);
        a *= edge * (.92 + .08 * sin(vP.y * 900. - uT * 7.));
        gl_FragColor = vec4(c * (.75 + line * .5), a * uOn * .85); }`,
    }),
  );
  terrain.renderOrder = 5;
  holo.add(terrain);

  // Projector beam from the watch up to the map.
  const beam = new Mesh(
    new CylinderGeometry(MAP * 0.98, 0.022, 0.085, 56, 1, true).translate(0, -0.0425 - 0.004, 0),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: u,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uT, uOn; void main(){
        float s = .55 + .45 * sin(vUv.x * 170. + sin(uT * .7) * 2.);
        gl_FragColor = vec4(vec3(.36, .86, .72) * uOn * .1 * s * (1. - vUv.y * .6), 1.); }`,
    }),
  );
  beam.renderOrder = 4;
  holo.add(beam);

  const curve = new CatmullRomCurve3(
    ROUTE.map(([x, z]) => new Vector3(x, ground(x, z) + 0.006, z)),
    false,
    'centripetal',
  );
  // Keep the line on the ground between its points.
  const fine = curve.getSpacedPoints(120).map((p) => p.setY(ground(p.x, p.z) + 0.006));
  const path = new CatmullRomCurve3(fine);
  const route = new Mesh(
    new TubeGeometry(path, 260, 0.0019, 8),
    new ShaderMaterial({
      transparent: true,
      uniforms: u,
      vertexShader: `varying vec2 vUv; uniform float uOn; void main(){ vUv = uv; vec3 p = position; p.y *= uOn; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uP, uOn, uT; void main(){
        float done = step(vUv.x, uP); if (done < .5 && fract(vUv.x * 60.) > .5) discard;
        float head = exp(-abs(vUv.x - uP) * 60.);
        vec3 c = mix(vec3(.5, .8, .72) * .7, vec3(1., .5, .2) * 1.5, done) + head * vec3(1., .8, .5) * 1.6;
        gl_FragColor = vec4(c, uOn); }`,
    }),
  );
  route.renderOrder = 6;
  holo.add(route);

  // Level-map markers, five along the way, plus start and finish.
  const marks = [0, 0.18, 0.36, 0.54, 0.72, 0.9, 1].map((t) => ({
    t,
    p: path.getPointAt(t),
    pop: spring(0, 160, 9),
  }));
  const gem = new InstancedMesh(
    new OctahedronGeometry(0.0062),
    new MeshBasicMaterial(),
    marks.length,
  );
  gem.frustumCulled = false;
  const stem = new InstancedMesh(
    new CylinderGeometry(0.0006, 0.0006, 1, 6).translate(0, 0.5, 0),
    new MeshBasicMaterial({ color: '#8fe0c6' }),
    marks.length,
  );
  stem.frustumCulled = false;
  holo.add(gem, stem);

  // The runner: a bead of light with a pin of its own.
  const runner = new Mesh(
    new SphereGeometry(0.0052, 20, 14),
    new MeshBasicMaterial({ color: new Color('#ffd9a0').multiplyScalar(2.6) }),
  );
  const halo = new Mesh(
    new PlaneGeometry(0.05, 0.05).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: u,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uT, uOn; void main(){ float d = length(vUv - .5) * 2.; float w = fract(uT * .8);
        gl_FragColor = vec4(vec3(1., .55, .22) * uOn * (smoothstep(.08, .0, abs(d - w)) * (1. - w)), 1.); }`,
    }),
  );
  halo.renderOrder = 7;
  holo.add(runner, halo);

  // Banner over the map, so nobody mistakes this for a real run.
  const label = screen(new PlaneGeometry(0.14, 0.03), 56, 12, 1.1, 0.2);
  label.g.fillStyle = '#12201e';
  label.g.fillRect(0, 0, 56, 12);
  drawText(label.g, 'SAMPLE RUN', 28, 4, '#ffc45e', 1, 'centre');
  label.push();
  const post = new Build()
    .add(cbox(0.148, 0.038, 0.004, 0.002, 2), { c: '#6b4128', r: 0.4, p: PAT.woodX }, 0, 0, -0.0026)
    .add(ring(0.004, 0.0012, 16, 6), { c: '#c08a3e', r: 0.3, m: 0.9 }, -0.06, 0.022, 0)
    .add(ball(0.002, 8, 6), { c: '#c08a3e', r: 0.3, m: 0.9 }, 0.06, 0.022, 0)
    .mesh(mat);
  const banner = new Group();
  banner.add(label.mesh, post);
  banner.position.set(0, 0.033, 0.064);
  banner.rotation.x = -0.35;
  body.add(banner);

  let want = 0.35;
  let at = 0;
  let intro = true;
  const m4 = new Matrix4();
  const col = new Color();
  let drawn = -1;

  function drawFace(p: number): void {
    const key = Math.round(p * 200);
    if (key === drawn) return;
    drawn = key;
    const { g } = face;
    g.fillStyle = '#0e1a19';
    g.fillRect(0, 0, 56, 56);
    // The same route, seen from above, in single pixels.
    for (let i = 0; i <= 120; i++) {
      const q = fine[i];
      g.fillStyle = i / 120 <= p ? '#ff8f3a' : '#33554d';
      g.fillRect(Math.round(28 + q.x * 118), Math.round(24 + q.z * 104), 2, 2);
    }
    const q = path.getPointAt(clamp(p));
    g.fillStyle = '#fff6df';
    g.fillRect(Math.round(28 + q.x * 118) - 1, Math.round(24 + q.z * 104) - 1, 4, 4);
    g.fillStyle = '#0e1a19';
    g.fillRect(18, 42, 20, 8);
    drawText(g, `${Math.round(p * 100)}%`, 28, 43, '#ffc45e', 1, 'centre');
    face.push();
  }
  drawFace(0);

  return {
    root,
    body,
    home,
    hand: new Vector3(0.95, 1.3, -1.32),
    mid: 0.145,
    rest: 0.15,
    face: 0.1,
    size: 0.215,
    view: new Vector3(0.08, 0.46, 1),
    hint: 'Slide to replay it',
    controls: [
      {
        kind: 'range',
        id: 'replay',
        label: 'Replay the run',
        value: 35,
        min: 0,
        max: 100,
        step: 1,
        format: (v) => `${v}% of the sample run`,
        onChange: (v) => {
          want = v / 100;
          intro = false;
        },
      },
    ],
    drag: (dx) => {
      want = clamp(want + dx / 420);
      intro = false;
      ctx.syncControl('stride', 'replay', Math.round(want * 100));
      return true;
    },
    tap: () => {
      intro = false;
      want = want > 0.95 ? 0 : 1;
      ctx.syncControl('stride', 'replay', want * 100);
    },
    update: ({ time, dt, held }) => {
      const on = held > 0.6 ? 1 : 0;
      u.uOn.value = damp(u.uOn.value, on, on ? 3.2 : 9, dt);
      holo.visible = u.uOn.value > 0.01;
      banner.visible = held > 0.02;
      if (!holo.visible) return;
      // Replaying from one end to the other takes a few strides, not one jump.
      const target = intro ? 0.35 * u.uOn.value : want;
      const step = clamp(target - at, -dt * 0.55, dt * 0.55);
      at += step + (target - at - step) * (1 - Math.exp(-1.2 * dt));
      u.uP.value = at;
      const p = path.getPointAt(clamp(at, 0, 1));
      const lift = u.uOn.value;
      runner.position.set(p.x, p.y * lift + 0.004 + Math.abs(Math.sin(at * 190)) * 0.004, p.z);
      halo.position.set(p.x, p.y * lift + 0.001, p.z);
      u.uRun.value.copy(p);
      marks.forEach((k, i) => {
        k.pop.to = at >= k.t - 0.004 ? 1 : 0;
        const s = k.pop.step(dt);
        const end = i === 0 || i === marks.length - 1;
        const y = k.p.y * lift;
        const h = (0.012 + s * (end ? 0.034 : 0.02)) * lift;
        const size = (0.45 + s * 0.6) * (end ? 1.35 : 1) * lift;
        m4.makeRotationY(time * 1.4 + i)
          .scale(tmp.set(size, size * 1.3, size))
          .setPosition(k.p.x, y + h, k.p.z);
        gem.setMatrixAt(i, m4);
        gem.setColorAt(
          i,
          col
            .set(end ? '#ff8f3a' : '#ffd07a')
            .lerp(dim, 1 - clamp(s))
            .multiplyScalar(1 + clamp(s) * 1.1),
        );
        m4.makeScale(1, h, 1).setPosition(k.p.x, y, k.p.z);
        stem.setMatrixAt(i, m4);
      });
      gem.instanceMatrix.needsUpdate = true;
      stem.instanceMatrix.needsUpdate = true;
      gem.instanceColor!.needsUpdate = true;
      if (!ctx.reduced) holo.position.y = 0.205 + Math.sin(time * 1.1) * 0.0025;
      drawFace(at);
    },
  };
}
const tmp = new Vector3();
const dim = new Color('#4f8f7e');
