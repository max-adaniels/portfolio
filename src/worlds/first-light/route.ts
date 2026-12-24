// Stride: the coast you have just run, shrunk to a slab you could pick up, with the route lifted
// off it as a glowing ribbon. The slider replays the run. The numbers are invented and say so.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Material,
} from 'three';
import { clamp, damp, lerp, smoothstep } from '../kit';
import { FINISH, ground, landmarkS, px, shore } from './coast';
import { Bench, P, ball, box, cyl, halos, label, lathe, loft, plane, type, type V3 } from './build';
import { LIGHT, NOISE, U, ink } from './ink';
import type { Landmark, Tick } from './landmark';

const LEN = 7.4;
const K = LEN / (FINISH + 30);
const WIDE = 2.6; // sideways stretch, so the slab isn't a ribbon itself
const MID = FINISH / 2;
const zOf = (s: number) => (s - MID) * K;
const LEFT = -34;
const RIGHT = 22;
const xOf = (x: number) => (x - (LEFT + RIGHT) / 2) * K * WIDE;

/** A made-up climb, tall enough to read across a room. */
const climb = (t: number) =>
  0.5 +
  0.3 * Math.sin(t * 5.2 - 0.6) +
  0.16 * Math.sin(t * 13 + 1) +
  0.08 * Math.sin(t * 29) +
  0.32 * smoothstep(0.55, 0.78, t) * smoothstep(1, 0.82, t);

function slabTop(): BufferGeometry {
  const nz = 190;
  const nx = 60;
  const g = new PlaneGeometry(1, 1, nx, nz);
  const pos = g.attributes.position as BufferAttribute;
  const colour = new Float32Array(pos.count * 3);
  const c = new Color();
  const sand = new Color(P.sand);
  const green = new Color('#93bf74');
  const dark = new Color('#66a27c');
  const foam = new Color(P.white);
  for (let i = 0; i < pos.count; i++) {
    const s = lerp(-15, FINISH + 15, pos.getY(i) + 0.5);
    const x = lerp(LEFT, RIGHT, pos.getX(i) + 0.5);
    const h = ground(s, x - px(s));
    const u = x - shore(s);
    // Edges fold down over the card, like a skirt.
    const rim = Math.abs(pos.getX(i)) > 0.499 || Math.abs(pos.getY(i)) > 0.499;
    pos.setXYZ(i, xOf(x), rim ? -0.06 : Math.max(h, -0.6) * K * 3.2, -zOf(s));
    c.copy(sand)
      .lerp(green, smoothstep(1.7, 3.2, h))
      .lerp(dark, smoothstep(4.5, 9, h));
    if (Math.abs(u) < 1.4) c.lerp(foam, 0.8);
    c.toArray(colour, i * 3);
  }
  g.deleteAttribute('uv');
  g.setAttribute('color', new BufferAttribute(colour, 3));
  g.computeVertexNormals();
  return g;
}

export function buildRoute(mat: Material): Landmark {
  const group = new Group();
  const slab = new Group();
  group.add(slab);

  // Layered like cut card, one ink per sheet.
  const w = (RIGHT - LEFT) * K * WIDE;
  const base = new Bench();
  [P.plum, '#7a2f63', '#c9445a', P.coral, P.sun].forEach((colour, i) =>
    base.add(box(w + 0.24 - i * 0.05, 0.075, LEN + 0.24 - i * 0.05, 0.012), colour, {
      p: [0, -0.1 - (4 - i) * 0.076, 0],
    }),
  );
  slab.add(base.mesh(mat));
  const top = new Mesh(slabTop(), ink({ side: DoubleSide, rim: 0.2 }));
  top.castShadow = top.receiveShadow = true;
  slab.add(top);
  const water = new Mesh(
    new PlaneGeometry(w, LEN).rotateX(-Math.PI / 2),
    ink({
      transparent: true,
      vertPars: '',
      base: /* glsl */ `
        base=mix(uSeaShallow,uSeaDeep,smoothstep(.1,1.1,vL.x));
        float n=fbm(vL.xz*vec2(5.,9.)+uTime*.12);
        base=mix(base,uGlow,smoothstep(.72,.75,n)*.6);
        diffuseColor.a=.93;`,
    }),
  );
  // Colours come from the hook above, but the material still expects some on the geometry.
  water.geometry.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(water.geometry.attributes.position.count * 3).fill(1), 3),
  );
  water.position.y = 0.004;
  slab.add(water);

  // Landmarks at toy size.
  const toys = new Bench();
  const put = (s: number, d: number): V3 => [
    xOf(px(s) + d),
    Math.max(0, ground(s, d)) * K * 3.2,
    -zOf(s),
  ];
  const marks: V3[] = [];
  for (let i = 0; i < 5; i++) {
    const p = put(landmarkS(i), [-7, -1, -10, -4.5, -6][i]);
    marks.push(p);
    toys.add(cyl(0.008, 0.008, 0.26, 6), P.plum, { p: [p[0], p[1] + 0.13, p[2]] });
    toys.add(ball(0.045, 12), [P.leaf, P.indigo, '#f59a86', P.red, P.sun][i], {
      p: [p[0], p[1] + 0.28, p[2]],
      emit: 0.35,
    });
  }
  const t0 = put(landmarkS(0), -7);
  toys.add(cyl(0.02, 0.024, 0.16, 10), P.white, { p: [t0[0] - 0.09, t0[1] + 0.08, t0[2]] });
  for (let i = 0; i < 4; i++)
    toys.add(ball(0.018, 6), P.leaf, {
      p: [t0[0] - 0.09 + (i % 2 ? 0.025 : -0.025), t0[1] + 0.05 + i * 0.03, t0[2] + 0.015],
    });
  const t2 = put(landmarkS(2), -10);
  toys.add(box(0.2, 0.09, 0.12, 0.008), '#f59a86', {
    p: [t2[0] - 0.12, t2[1] + 0.04, t2[2]],
    r: [0, 1.3, 0],
  });
  toys.add(
    loft(
      [
        { y: 0, rx: 0.12, rz: 0.08, sq: 0.2 },
        { y: 0.06, rx: 0.1, rz: 0.01, sq: 0.2 },
      ],
      12,
    ),
    P.red,
    { p: [t2[0] - 0.12, t2[1] + 0.085, t2[2]], r: [0, 1.3, 0] },
  );
  const t3 = put(landmarkS(3), -4.5);
  toys
    .add(box(0.11, 0.01, 0.11, 0.003), '#ee8f93', { p: [t3[0] - 0.08, t3[1] + 0.01, t3[2]] })
    .add(box(0.035, 0.035, 0.035, 0.004), P.indigo, { p: [t3[0] - 0.08, t3[1] + 0.03, t3[2]] });
  // Pier.
  const pz = -zOf(58);
  toys.add(box(0.95, 0.014, 0.05, 0.004), '#d7a99a', { p: [xOf(px(58) + 7) + 0.3, 0.13, pz] });
  for (let i = 0; i < 6; i++)
    toys.add(cyl(0.008, 0.008, 0.14, 5), P.plum, {
      p: [xOf(px(58) + 7) - 0.1 + i * 0.16, 0.06, pz],
    });
  slab.add(toys.mesh(mat));

  // ---- The ribbon ----
  const n = 260;
  const line: V3[] = [];
  const pos: number[] = [];
  const t: number[] = [];
  const e: number[] = [];
  const floor: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const s = u * FINISH;
    const x = xOf(px(s));
    const z = -zOf(s);
    const y0 = ground(s, 0) * K * 3.2 + 0.02;
    const y1 = 0.5 + climb(u) * 1.45;
    line.push([x, y1, z]);
    for (const k of [0, 1]) {
      pos.push(x, k ? y1 : y0, z);
      t.push(u);
      e.push(k);
      floor.push(y0);
    }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const rg = new BufferGeometry();
  rg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  rg.setAttribute('t', new BufferAttribute(new Float32Array(t), 1));
  rg.setAttribute('e', new BufferAttribute(new Float32Array(e), 1));
  rg.setAttribute('floorY', new BufferAttribute(new Float32Array(floor), 1));
  rg.setIndex(idx);
  const progress = { value: 0.62 };
  const lift = { value: 0 };
  const curtain = new Mesh(
    rg,
    new ShaderMaterial({
      uniforms: { ...U, uP: progress, uLift: lift },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: `attribute float t,e,floorY;uniform float uLift;varying float vT,vE,vH;
        void main(){vT=t;vE=e;vec3 p=position;float rise=smoothstep(t*.5,t*.5+.5,uLift);
        p.y=mix(floorY+e*.02,p.y,rise);vH=p.y-floorY;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `${NOISE}${LIGHT}uniform float uP;varying float vT,vE,vH;void main(){
        vec3 lo=vec3(.42,.02,.24), md=vec3(.86,.05,.13), hi=vec3(1.,.27,.03);
        float h=smoothstep(.45,1.5,vH/max(vE,.05));
        vec3 c=mix(lo,md,smoothstep(0.,.5,h)); c=mix(c,hi,smoothstep(.45,1.,h));
        float done=step(vT,uP);
        float dots=halftone(gl_FragCoord.xy);
        float veil=smoothstep(.12,-.1,(1.-vE)-dots*.62)*.95+.22;
        float km=smoothstep(.0035,.002,abs(fract(vT*5.+.5)-.5)/5.);
        float a=mix(.12,mix(veil,.95,vE*vE*vE),done);
        a=max(a,km*.6*(.4+.6*done));
        float lead=exp(-abs(vT-uP)*60.)*done;
        c=mix(c,vec3(1.,.93,.7),lead*.8);
        gl_FragColor=vec4(c,clamp(a,0.,1.));
        #include <colorspace_fragment>
      }`,
    }),
  );
  curtain.renderOrder = 7;
  slab.add(curtain);
  // Solid crest, so the route has an edge you can follow with a finger.
  const crest = new Mesh(
    crestGeometry(line, 0.028),
    ink({
      uniforms: { uP: progress, uLift: lift },
      vertPars: 'attribute float t;attribute float floorY;uniform float uLift;varying float vT;',
      vert: `vT=t; float rise=smoothstep(t*.5,t*.5+.5,uLift); transformed.y=mix(floorY+.02,transformed.y,rise);`,
      fragPars: 'uniform float uP;varying float vT;',
      base: `float done=step(vT,uP); base=mix(vec3(.55,.36,.5),vec3(1.,.6,.1),done); glow=mix(.2,.85,done);`,
    }),
  );
  slab.add(crest);

  // The runner on the ribbon, and a light to find them by.
  const bead = new Group();
  bead.add(
    new Bench()
      .add(ball(0.075, 18), P.white, { emit: 0.8 })
      .add(
        lathe(
          [
            [0.075, -0.012],
            [0.1, -0.012],
            [0.1, 0.012],
            [0.075, 0.012],
          ],
          22,
        ),
        P.coral,
        { emit: 0.6 },
      )
      .mesh(mat),
  );
  const power = { value: 0.9 };
  bead.add(halos([{ p: [0, 0, 0], size: 0.5, colour: '#ff9a4d' }], power));
  const drop = new Bench()
    .add(cyl(0.007, 0.007, 1, 6), P.plum, { p: [0, -0.5, 0] })
    .mesh(mat, false);
  slab.add(bead, drop);

  // ---- The honest little sign ----
  const sign = new Group();
  const tex = label(768, 256, (g, W, H) => {
    g.fillStyle = '#fff4e4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#d93a45';
    g.fillRect(0, H - 34, W, 34);
    type(g, 'SAMPLE RUN', W / 2, H * 0.42, W * 0.86, 104, '#33123f');
  });
  sign.add(
    new Bench()
      .add(box(1.5, 0.52, 0.05, 0.02), P.white, { p: [0, 0.82, 0] })
      .add(cyl(0.025, 0.03, 0.8, 8), P.woodDark, { p: [-0.5, 0.3, -0.02] })
      .add(cyl(0.025, 0.03, 0.8, 8), P.woodDark, { p: [0.5, 0.3, -0.02] })
      .mesh(mat),
  );
  const face = new Mesh(
    plane(1.46, 0.487),
    ink({ map: tex, rim: 0, side: DoubleSide, glow: 0.25 }),
  );
  face.position.set(0, 0.82, 0.027);
  sign.add(face);
  sign.position.set(-2.6, 0, 2.5);
  sign.rotation.set(-0.12, 0.12, 0);
  group.add(sign);

  let value = 62;
  let yaw = -1.24;
  let v = 0;
  let up = 0;
  let upV = 0;

  return {
    group,
    frame: { w: 8.2, h: 4.4, centre: [0, 1.0, 0] },
    look: 0.16,
    rise: 0.27,
    hint: 'Drag to turn the map',
    drag(dx) {
      v += dx * 0.03;
      yaw += dx * 0.004;
    },
    update(f: Tick) {
      v *= Math.exp(-2.6 * f.dt);
      yaw += v * f.dt;
      // The coast peels off the sand as you arrive, overshoots a touch and hangs there.
      const target = smoothstep(0.35, 0.95, f.focus);
      upV += ((target - up) * 22 - upV * 5.2) * f.dt;
      up += upV * f.dt;
      const float = f.reduced ? 0 : Math.sin(f.time * 0.9) * 0.025;
      slab.position.y = 0.1 + up * 0.75 + float;
      slab.rotation.set(0.13 * up, yaw, up * 0.02 + float * 0.4);
      lift.value = damp(lift.value, target, 2.2, f.dt);
      progress.value = damp(progress.value, value / 100, 9, f.dt);
      const u = clamp(progress.value) * n;
      const i = Math.min(n - 1, Math.floor(u));
      const a = line[i];
      const b = line[i + 1];
      const k = u - i;
      const rise = smoothstep((i / n) * 0.5, (i / n) * 0.5 + 0.5, lift.value);
      const y = lerp(0.1, lerp(a[1], b[1], k), rise);
      bead.position.set(lerp(a[0], b[0], k), y + 0.09, lerp(a[2], b[2], k));
      drop.position.copy(bead.position);
      drop.scale.y = Math.max(0.01, y - 0.02);
      power.value = 0.65 + (f.reduced ? 0 : 0.2 * Math.sin(f.time * 3.4));
    },
    controls: () => [
      {
        kind: 'range',
        id: 'replay',
        label: 'Replay the run',
        value,
        min: 0,
        max: 100,
        step: 1,
        format: (x) => `${Math.round(x)}% of the sample run`,
        onChange: (x) => (value = x),
      },
    ],
  };
}

/** A round tube that remembers how far along the run each vertex is. */
function crestGeometry(line: V3[], r: number): BufferGeometry {
  const sides = 6;
  const pos: number[] = [];
  const nor: number[] = [];
  const t: number[] = [];
  const floor: number[] = [];
  const colour: number[] = [];
  const idx: number[] = [];
  line.forEach((p, i) => {
    const q = line[Math.min(i + 1, line.length - 1)];
    const o = line[Math.max(i - 1, 0)];
    const dx = q[0] - o[0];
    const dz = q[2] - o[2];
    const l = Math.hypot(dx, dz) || 1;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const nx = (-dz / l) * Math.cos(a);
      const nz = (dx / l) * Math.cos(a);
      const ny = Math.sin(a);
      pos.push(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r);
      nor.push(nx, ny, nz);
      t.push(i / (line.length - 1));
      floor.push(0.05);
      colour.push(1, 1, 1);
      if (i < line.length - 1) {
        const c = i * sides + k;
        const d = i * sides + ((k + 1) % sides);
        idx.push(c, d, c + sides, d, d + sides, c + sides);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3));
  g.setAttribute('t', new BufferAttribute(new Float32Array(t), 1));
  g.setAttribute('floorY', new BufferAttribute(new Float32Array(floor), 1));
  g.setIndex(idx);
  return g;
}
