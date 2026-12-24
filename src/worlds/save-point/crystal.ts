// The save point: a buoy lantern, brass-ribbed, with a splinter of sea glass awake inside it.
import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';
import { clamp, damp, rng } from '../kit';
import { ball, Build, cbox, cyl, lathe, PAT, ring, tube, type Look } from './build';
import { spring, type Bench } from './toy';

export const CRYSTAL = new Vector3(1.86, 0, 1.42);

/** A hand-cut shard: rings of uneven facets between two points. */
function shard(
  sides: number,
  rings: [number, number][],
  top: number,
  bottom: number,
  seed: number,
): BufferGeometry {
  const r = rng(seed);
  const pts = rings.map(([y, rad], k) =>
    Array.from({ length: sides }, (_, i) => {
      const a = ((i + (k % 2) * 0.5) / sides) * Math.PI * 2;
      const q = rad * (0.9 + r() * 0.2);
      return new Vector3(Math.cos(a) * q, y + (r() - 0.5) * 0.006, Math.sin(a) * q);
    }),
  );
  const tri: Vector3[] = [];
  const T = new Vector3(0.002, top, 0.001);
  const B = new Vector3(-0.001, bottom, 0.002);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    tri.push(T, pts[0][j], pts[0][i]);
    tri.push(B, pts[pts.length - 1][i], pts[pts.length - 1][j]);
    for (let k = 0; k < pts.length - 1; k++) {
      const [a, b] = [pts[k], pts[k + 1]];
      if (k % 2 === 0) tri.push(a[i], a[j], b[i], a[j], b[j], b[i]);
      else tri.push(a[i], a[j], b[j], a[i], b[j], b[i]);
    }
  }
  const g = new Build().geometry();
  g.deleteAttribute('color');
  g.deleteAttribute('aMat');
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(tri.flatMap((v) => v.toArray())), 3),
  );
  g.computeVertexNormals();
  return g;
}

export interface Crystal {
  group: Group;
  save: () => void;
  /** 0..1 flash that spreads to the room and the lens. */
  flash: () => number;
  light: PointLight;
  drag: (dx: number) => void;
  update: (time: number, dt: number, near: number) => void;
}

export function crystal({ mat, shared, ctx }: Bench): Crystal {
  const group = new Group();
  group.position.copy(CRYSTAL);
  const brass: Look = { c: '#c08a3e', r: 0.26, m: 0.95 };
  const b = new Build();
  // Small round table with turned legs.
  b.add(cyl(0.21, 0.21, 0.026, 0.01, 52), { c: '#6d4228', r: 0.32, p: PAT.woodX }, 0, 0.42, 0);
  b.add(ring(0.2, 0.004, 52, 8), brass, 0, 0.447, 0, Math.PI / 2);
  b.add(cyl(0.13, 0.13, 0.014, 0.004, 40), { c: '#6d4228', r: 0.32, p: PAT.woodX }, 0, 0.13, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.3;
    b.add(
      tube(
        [
          [Math.cos(a) * 0.13, 0.425, Math.sin(a) * 0.13],
          [Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1],
          [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17],
        ],
        0.012,
        20,
        10,
      ),
      { c: '#54301c', r: 0.4, p: PAT.woodY },
    );
  }
  // Lantern: stepped foot, four ribs that swell like a buoy, a crown and a ring to carry it by.
  b.at(0, 0.446, 0, (d) => {
    d.add(
      lathe(
        [
          [0, 0],
          [0.088, 0],
          [0.092, 0.005],
          [0.09, 0.013],
          [0.074, 0.018],
          [0.07, 0.028],
          [0.062, 0.033],
          [0.06, 0.042],
          [0.046, 0.047],
          [0, 0.047],
        ],
        56,
      ),
      brass,
    );
    d.add(
      lathe(
        [
          [0, 0.049],
          [0.036, 0.049],
          [0.042, 0.055],
          [0.036, 0.062],
          [0.016, 0.07],
          [0, 0.071],
        ],
        40,
      ),
      { c: '#24403b', r: 0.4 },
    );
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.6;
      const at = (r: number, y: number) =>
        [Math.cos(a) * r, y, Math.sin(a) * r] as [number, number, number];
      d.add(
        tube(
          [
            at(0.056, 0.036),
            at(0.098, 0.1),
            at(0.112, 0.18),
            at(0.094, 0.27),
            at(0.05, 0.335),
            at(0.03, 0.35),
          ],
          0.0048,
          40,
          10,
        ),
        brass,
      );
      d.add(ball(0.0085, 14, 10), brass, ...at(0.1125, 0.18));
    }
    d.add(ring(0.1125, 0.0036, 60, 9), brass, 0, 0.18, 0, Math.PI / 2);
    d.add(
      lathe(
        [
          [0.052, 0.326],
          [0.056, 0.333],
          [0.05, 0.345],
          [0.03, 0.358],
          [0.022, 0.372],
          [0.013, 0.38],
          [0, 0.382],
        ],
        48,
      ),
      brass,
    );
    d.add(ring(0.026, 0.0042, 32, 10), brass, 0, 0.405, 0);
    // Four small dials on the foot: one for each world.
    for (let i = 0; i < 4; i++) {
      const a = 0.85 + (i - 1.5) * 0.3;
      d.add(
        ball(0.005, 12, 8),
        { c: '#8ff0d0', e: 1.6 },
        Math.cos(-a + Math.PI / 2 + 0.85) * 0.081,
        0.017,
        Math.sin(-a + Math.PI / 2 + 0.85) * 0.081,
      );
    }
  });
  group.add(b.mesh(mat));

  // Sea glass. Light bends through it in the shader; no second render needed.
  const u = { uT: shared.time, uPower: { value: 1 } };
  const glassMat = new ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vN, vV, vP; void main(){ vec4 p = vec4(position, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vP = position; vec4 w = modelMatrix * p; vN = normalize(mat3(modelMatrix) * n); vV = w.xyz - cameraPosition;
      gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN, vV, vP; uniform float uT, uPower;
      vec3 room(vec3 d){
        // A sketch of what surrounds it: warm lamp above, cool window behind, dark floor.
        vec3 c = mix(vec3(.02, .10, .09), vec3(.10, .34, .30), smoothstep(-.6, .7, d.y));
        c += vec3(1.5, .82, .36) * pow(max(0., dot(d, normalize(vec3(-.62, .62, -.45)))), 14.) * 1.6;
        c += vec3(.5, .8, .85) * pow(max(0., dot(d, normalize(vec3(-.2, .25, -1.)))), 26.);
        c += vec3(.9, 1., .92) * pow(max(0., dot(d, normalize(vec3(.7, .5, .6)))), 60.) * 2.;
        return c;
      }
      void main(){
        vec3 v = normalize(vV), n = normalize(vN);
        float f = .06 + .94 * pow(1. - clamp(-dot(v, n), 0., 1.), 4.);
        vec3 r = refract(v, n, .72);
        vec3 inner = reflect(r, normalize(vec3(sin(vP.y * 31.), cos(vP.x * 47.), sin(vP.z * 41. + 1.))));
        vec3 bent = vec3(room(normalize(inner + .03)).r, room(inner).g, room(normalize(inner - .03)).b);
        float core = exp(-abs(vP.y) * 9.) * (.8 + .2 * sin(uT * 1.7));
        vec3 body = vec3(.05, .56, .33) * (.3 + core) + vec3(.62, 1., .84) * pow(core, 3.) * .5;
        vec3 c = bent * vec3(.75, 1.15, 1.05) + body * uPower * .62 + room(reflect(v, n)) * f * 1.4;
        gl_FragColor = vec4(c + vec3(.7, 1., .88) * max(0., uPower - 1.) * .9, 1.); }`,
  });
  const gem = new Mesh(
    shard(
      7,
      [
        [0.052, 0.03],
        [0.012, 0.043],
        [-0.034, 0.029],
      ],
      0.1,
      -0.082,
      3,
    ),
    glassMat,
  );
  const host = new Group();
  host.position.y = 0.446 + 0.19;
  host.add(gem);
  const CHIPS = 7;
  const chips = new InstancedMesh(
    shard(
      5,
      [
        [0.004, 0.0058],
        [-0.003, 0.0052],
      ],
      0.013,
      -0.012,
      8,
    ),
    glassMat,
    CHIPS,
  );
  chips.frustumCulled = false;
  host.add(chips);
  group.add(host);

  const light = new PointLight('#86f0cf', 1, 3.4, 1.7);
  light.position.set(0, 0.67, 0);
  group.add(light);

  // Halo behind the glass, always facing the camera.
  const halo = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: u,
      vertexShader: `varying vec2 vUv; uniform float uPower; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.);
        c.xy += position.xy * (.46 + uPower * .24); gl_Position = projectionMatrix * c; }`,
      fragmentShader: `varying vec2 vUv; uniform float uPower, uT; void main(){ vec2 p = (vUv - .5) * 2.; float d = length(p);
        float g = exp(-d * d * 7.) * .16 + exp(-d * 13.) * .24;
        gl_FragColor = vec4(vec3(.42, 1., .78) * g * uPower * smoothstep(1., .6, d), 1.); }`,
    }),
  );
  halo.renderOrder = 8;
  host.add(halo);

  // Burst: a column of light, two rings over the floor and a swarm of square sparks.
  const b1 = { uB: { value: 9 } };
  const column = new Mesh(
    new CylinderGeometry(0.05, 0.075, 3.2, 40, 1, true).translate(0, 1.5, 0),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: b1,
      vertexShader: `varying vec2 vUv; varying vec3 vN, vV; uniform float uB; void main(){ vUv = uv; vec3 p = position;
        p.xz *= .4 + 1.5 * exp(-uB * 1.6) + uB * .35; vec4 m = modelViewMatrix * vec4(p, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform float uB; void main(){
        float f = pow(abs(dot(normalize(vN), normalize(vV))), 2.);
        float rise = smoothstep(0., .25, uB * 2.4 - vUv.y); float k = exp(-uB * 1.5) * rise * pow(1. - vUv.y, 1.2);
        float bands = .75 + .25 * step(.5, fract(vUv.y * 22. - uB * 5.));
        gl_FragColor = vec4(vec3(.55, 1., .82) * f * k * bands * 2.4, 1.); }`,
    }),
  );
  column.position.y = 0.56;
  const wave = new Mesh(
    new PlaneGeometry(5.5, 5.5).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: b1,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vP; uniform float uB; void main(){
        // Rings made of tiles, so the light spreads across the boards in squares.
        vec2 q = (floor(vP / .06) + .5) * .06; float d = length(q), a = 0.;
        for (int i = 0; i < 2; i++) { float r = (1. - exp(-(uB - float(i) * .22) * 1.5)) * 2.9; a += smoothstep(.24, .0, abs(d - r)) * step(0., r); }
        vec2 e = abs(fract(vP / .06) - .5); a *= step(max(e.x, e.y), .42);
        gl_FragColor = vec4(vec3(.42, 1., .76) * a * exp(-uB * 1.35) * 1.1 * smoothstep(2.7, 1.6, d), 1.); }`,
    }),
  );
  wave.position.y = 0.03;
  column.renderOrder = wave.renderOrder = 9;
  group.add(column, wave);
  const N = 120;
  const sparks = new InstancedMesh(
    cbox(0.009, 0.009, 0.009, 0.0008, 1),
    new MeshBasicMaterial(),
    N,
  );
  sparks.frustumCulled = false;
  const r = rng(55);
  const col = new Color();
  const fly = Array.from({ length: N }, (_, i) => {
    sparks.setColorAt(i, col.set(i % 3 ? '#9df5d6' : '#ffd58a').multiplyScalar(2.4));
    return { a: r() * 6.283, o: 0.08 + r() * 0.75, h: 0.3 + r() * 1.5, t: r() * 0.4, s: 0.4 + r() };
  });
  group.add(sparks);

  let spin = 0;
  let vel = 0;
  let charge = 0;
  let burst = 9;
  let charging = false;
  const beat = spring(1, 90, 7);
  const m4 = new Matrix4();
  const q = new Quaternion();
  const axis = new Vector3(0, 1, 0);
  const v = new Vector3();
  const s3 = new Vector3();

  return {
    group,
    light,
    save: () => {
      if (charging) return;
      charging = true;
      charge = 0;
    },
    flash: () => (burst < 3 ? Math.exp(-burst * 3.2) : 0) + (charging ? charge * 0.12 : 0),
    drag: (dx) => (vel += dx * 0.12),
    update: (time, dt, near) => {
      burst += dt;
      if (charging) {
        charge += dt / 0.75;
        vel += dt * 34;
        if (charge >= 1) {
          charging = false;
          burst = 0;
          beat.kick(9);
        }
      }
      const rest = ctx.reduced ? 0 : 0.35;
      vel = damp(vel, rest, charging ? 0.2 : 1.3, dt);
      spin += vel * dt;
      const pull = charging ? charge * charge : 0;
      const after = burst < 6 ? Math.exp(-burst * 0.9) : 0;
      u.uPower.value = 1 + pull * 1.4 + after * 1.8;
      light.intensity = 0.75 * u.uPower.value + (burst < 3 ? Math.exp(-burst * 2.6) * 7 : 0);
      beat.to = 1 - pull * 0.16;
      gem.scale.setScalar(beat.step(dt));
      gem.rotation.set(0.12, spin, 0.08);
      gem.position.y = Math.sin(time * 1.2) * 0.006 * (1 - pull);
      for (let i = 0; i < CHIPS; i++) {
        const a = -spin * 0.8 + (i / CHIPS) * Math.PI * 2;
        const rad = (0.073 + Math.sin(i * 2.3) * 0.006) * (1 - pull * 0.45);
        const s = 0.8 + 0.5 * Math.sin(i * 4.7) ** 2;
        m4.compose(
          v.set(
            Math.cos(a) * rad,
            Math.sin(time * 1.1 + i * 1.9) * 0.022 + Math.sin(i * 3.3) * 0.035,
            Math.sin(a) * rad,
          ),
          q.setFromAxisAngle(axis, a * 2.3),
          s3.set(s, s, s),
        );
        chips.setMatrixAt(i, m4);
      }
      chips.instanceMatrix.needsUpdate = true;
      const live = burst < 3.2;
      column.visible = wave.visible = sparks.visible = live;
      halo.visible = near > 0 || live;
      if (live) {
        b1.uB.value = burst;
        fly.forEach((f, i) => {
          const t = clamp((burst - f.t * 0.5) / (1.6 + f.s));
          const o = 1 - Math.pow(1 - t, 3);
          const a = f.a + o * 1.3;
          const s = t > 0 && t < 1 ? f.s * (1 - t * t) : 0;
          m4.makeRotationY(a * 3)
            .scale(s3.set(s, s, s))
            .setPosition(
              Math.cos(a) * f.o * o,
              0.64 + f.h * o - t * t * 0.4,
              Math.sin(a) * f.o * o,
            );
          sparks.setMatrixAt(i, m4);
        });
        sparks.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
