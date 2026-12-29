// Stride: the match-day running trace. A player's path peels off the grass as a ribbon, taller and
// hotter where the effort was, over a heat map that fills in as the run replays. Sample data.
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  NormalBlending,
  RingGeometry,
  Vector3,
} from 'three';
import { canvasTexture, clamp, damp } from '../kit';
import { FINISH, heavy, pitchGraphic, shader, type Shared, merge } from './common';

const N = 700;
const W = 64;
const L = 50;
const Z0 = -26;

/** A box-to-box shift: drifts wide, checks back, then sprints. Made up. */
function pathAt(t: number, out: Vector3): Vector3 {
  const a = t * Math.PI * 2;
  out.x = Math.sin(a * 2 + 0.4) * 17 + Math.sin(a * 5 + 1.3) * 6.2 + Math.cos(a * 9) * 2.2;
  out.z = Z0 + Math.cos(a * 3 + 0.2) * 14 + Math.sin(a * 4 + 2) * 6.4 + Math.sin(a * 11) * 1.4;
  return out;
}

/** Where the runner finishes, with a beam of light over them. */
export const FINISH_LINE = pathAt(0.93, new Vector3());

export function buildRun(shared: Shared, high: boolean) {
  const group = new Group();
  const pts = Array.from({ length: N + 1 }, (_, i) => pathAt((i / N) * 0.93, new Vector3()));
  const speed = pts.map((p, i) => (i ? p.distanceTo(pts[i - 1]) : 0));
  speed[0] = speed[1];
  // Smooth the effort so the ribbon swells rather than spikes.
  const effort = speed.map((_, i) => {
    let s = 0;
    let n = 0;
    for (let k = -14; k <= 14; k++) {
      const q = speed[clamp(i + k, 0, N)];
      s += q;
      n++;
    }
    return s / n;
  });
  // Rank rather than raw effort, so the whole colour range gets used.
  const order = effort.map((_, i) => i).sort((a, b) => effort[a] - effort[b]);
  const heat = new Array<number>(effort.length);
  order.forEach((i, rank) => (heat[i] = rank / N));

  const pos: number[] = [];
  const info: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    const top = 0.7 + heat[i] ** 1.4 * 6.2;
    for (const k of [0, 1]) {
      pos.push(p.x, k * top, p.z);
      info.push(i / N, k, heat[i]);
    }
    if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('aInfo', new Float32BufferAttribute(info, 3));
  geo.setIndex(idx);
  const uRun = { value: 0 };
  const uShow = { value: 0 };
  const RAMP = /* glsl */ `vec3 ramp(float h){
    vec3 a = vec3(.04, .28, .75), b = vec3(.08, .95, .72), c = vec3(1., .74, .12), d = vec3(1., .13, .06);
    return h < .33 ? mix(a, b, h * 3.) : h < .66 ? mix(b, c, h * 3. - 1.) : mix(c, d, h * 3. - 2.);
  }`;
  const ribbon = new Mesh(
    geo,
    shader(
      shared,
      { uRun, uShow },
      /* glsl */ `attribute vec3 aInfo; uniform float uRun, uShow; varying vec3 vI; varying float vH;
      void main(){
        vI = aInfo; float since = uRun - aInfo.x;
        // The newest stretch is still rising off the grass.
        float grow = smoothstep(0., .035, since); grow *= 1. + .35 * exp(-since * 45.) * sin(since * 170.);
        vec3 p = position; p.y = .04 + p.y * grow * uShow; vH = p.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
      /* glsl */ `uniform float uRun, uShow; varying vec3 vI; varying float vH; ${RAMP}
      void main(){
        if (vI.x > uRun) discard;
        vec3 c = ramp(vI.z); float e = vI.y;
        float top = smoothstep(.955, .985, e);
        float stripe = smoothstep(.42, .5, abs(fract(vI.x * 140.) - .5)) * .22 * e;
        float head = exp(-(uRun - vI.x) * 60.);
        float a = clamp(.34 + .4 * e * e + stripe + top + head, 0., 1.) * uShow;
        gl_FragColor = vec4(c * (.62 + stripe + top * 2.2 + head * 1.8), a); ${FINISH}
      }`,
      { transparent: true, depthWrite: false, side: DoubleSide },
    ),
  );
  ribbon.renderOrder = 4;
  group.add(ribbon);

  // ---- Heat map: splats added to a small canvas as the run goes on ----
  const CW = 160;
  const CH = 125;
  const canvas = document.createElement('canvas');
  canvas.width = CW;
  canvas.height = CH;
  const g = canvas.getContext('2d')!;
  const dab = document.createElement('canvas');
  dab.width = dab.height = 36;
  const dg = dab.getContext('2d')!;
  const grad = dg.createRadialGradient(18, 18, 0, 18, 18, 18);
  grad.addColorStop(0, 'rgba(255,255,255,.075)');
  grad.addColorStop(0.45, 'rgba(255,255,255,.03)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 36, 36);
  const tex = new CanvasTexture(canvas);
  let drawn = 0;
  const wipe = () => {
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'lighter';
    drawn = 0;
  };
  wipe();
  const paint = (to: number) => {
    const end = Math.round(to * N);
    if (end === drawn) return;
    if (end < drawn) wipe();
    for (let i = drawn; i < end; i++) {
      const x = ((pts[i].x + W / 2) / W) * CW;
      const y = ((pts[i].z - Z0 + L / 2) / L) * CH;
      g.drawImage(dab, x - 18, y - 18);
    }
    drawn = end;
    tex.needsUpdate = true;
  };
  const map = pitchGraphic(
    shared,
    { uMap: { value: tex }, uShow },
    /* glsl */ `uniform sampler2D uMap; uniform float uShow; varying vec2 vUv; varying vec3 vW; ${RAMP}
    void main(){
      float h = texture2D(uMap, vUv).r; h += (vnoise(vW.xz * 5.) - .5) * .05 * h;
      float steps = floor(h * 11.) / 11.; h = mix(h, steps, .55);
      float a = smoothstep(.03, .2, h);
      gl_FragColor = vec4(ramp(clamp(h * 1.05, 0., 1.)) * .42, a * .62 * uShow); ${FINISH}
    }`,
    W,
    L,
    { blending: NormalBlending },
  );
  map.position.z = Z0;
  group.add(map);

  // ---- Label and distance ticks laid on the grass ----
  const words = canvasTexture(1024, 200, (c, w, h) => {
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = heavy(190);
    c.fillText('SAMPLE RUN', w / 2, h * 0.56);
  });
  words.anisotropy = 8;
  const label = pitchGraphic(
    shared,
    { uMap: { value: words }, uShow },
    /* glsl */ `uniform sampler2D uMap; uniform float uShow; varying vec2 vUv;
    void main(){ float a = texture2D(uMap, vUv).a * uShow; if (a < .01) discard; gl_FragColor = vec4(vec3(.85, .9, .88), a * .92); ${FINISH} }`,
    21,
    4.1,
    { blending: NormalBlending },
  );
  label.position.set(-1, 0.04, -2.4);
  group.add(label);

  // ---- The runner: a column of light with a pulse under it ----
  const runner = new Group();
  const beamMat = shader(
    shared,
    { uShow, uHeat: { value: 0 } },
    /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    /* glsl */ `uniform float uShow, uHeat; varying vec2 vUv; ${RAMP}
    void main(){ gl_FragColor = vec4(mix(ramp(uHeat), vec3(1.), .35) * pow(clamp(1. - vUv.y, 0., 1.), 1.7) * 2.2 * uShow, 1.); ${FINISH} }`,
    { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide },
  );
  const beam = new Mesh(
    merge([
      new CylinderGeometry(0.34, 0.34, 15, 20, 1, true).translate(0, 7.5, 0),
      new CylinderGeometry(0.12, 0.12, 15, 12, 1, true).translate(0, 7.5, 0),
    ]),
    beamMat,
  );
  const pulse = new Mesh(
    new RingGeometry(0.1, 3.2, 48, 1).rotateX(-Math.PI / 2),
    shader(
      shared,
      { uShow },
      /* glsl */ `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform float uShow; varying vec2 vP;
      void main(){ float r = length(vP) / 3.2, k = fract(uTime * 1.3); float a = exp(-abs(r - k) * 22.) * (1. - k) + exp(-r * 9.) * 1.5; gl_FragColor = vec4(vec3(1., .9, .7) * a * uShow * 1.6, 1.); ${FINISH} }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false },
    ),
  );
  pulse.position.y = 0.06;
  runner.add(beam, pulse);
  runner.traverse((o) => {
    o.renderOrder = 5;
  });
  group.add(runner);

  let target = 0;
  let shown = 0;
  let tick = 0;
  const at = new Vector3();
  return {
    group,
    get progress() {
      return target;
    },
    set(v: number) {
      target = clamp(v);
    },
    step(dt: number, near: number) {
      group.visible = near > 0.01;
      if (!group.visible) return;
      uShow.value = near;
      shown = damp(shown, target, 7, dt);
      if (Math.abs(shown - target) < 0.0004) shown = target;
      uRun.value = shown;
      // The heat canvas only needs a refresh every few frames.
      if (++tick % (high ? 2 : 4) === 0 || shown === target) paint(shown);
      const f = shown * N;
      const i = Math.min(N - 1, Math.floor(f));
      at.lerpVectors(pts[i], pts[i + 1], f - i);
      runner.position.set(at.x, 0, at.z);
      beamMat.uniforms.uHeat.value = heat[i];
      runner.scale.setScalar(Math.max(0.01, near));
    },
    dispose: () => tex.dispose(),
  };
}
