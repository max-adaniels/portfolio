// The coastline: a stylised stretch of Algoa Bay, not a map of it. Everything is placed by
// (s, d): metres run along the path, and metres to its side (sea positive, dunes negative).
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import { breathe, clamp, lerp, rng, smoothstep } from '../kit';
import { Bench, P, ball, bar, box, cyl, halos, lathe, loft, tube, type V3 } from './build';
import { LIGHT, NOISE, U, glowMaterial, ink } from './ink';

// ---- The route ----
export const LEG = 36;
export const PIN = 5;
/** Metres run at a point on the page's timeline, plus the progress inside pinned stations. */
export const metres = (journey: number, pins: number) => journey * LEG + pins * PIN;
/** Where landmark i stands along the route. */
export const landmarkS = (i: number) => (2 + i) * LEG + i * PIN + PIN / 2;
export const FINISH = 8 * LEG + 5 * PIN;
export const PROM_END = 46;
export const WALL_START = FINISH - 16;

/** Sideways bend of the coast. The GLSL twin below must match. */
export const px = (s: number) =>
  5 * Math.sin(s * 0.021) +
  2.2 * Math.sin(s * 0.047 + 1.3) +
  95 * smoothstep(345, 480, s) -
  60 * smoothstep(0, 1, (-s - 20) / 160);
export const shore = (s: number) =>
  px(s) +
  7 +
  1.2 * Math.sin(s * 0.06 + 0.5) +
  3 * (1 - smoothstep(30, 52, s)) +
  1.5 * smoothstep(290, 304, s);
const SHORE_GLSL = /* glsl */ `
float pathX(float s){ return 5.*sin(s*.021)+2.2*sin(s*.047+1.3)+95.*smoothstep(345.,480.,s)-60.*smoothstep(0.,1.,(-s-20.)/160.); }
float shoreX(float s){ return pathX(s)+7.+1.2*sin(s*.06+.5)+3.*(1.-smoothstep(30.,52.,s))+1.5*smoothstep(290.,304.,s); }`;

const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export function noise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const w = fy * fy * (3 - 2 * fy);
  return lerp(
    lerp(hash(ix, iy), hash(ix + 1, iy), u),
    lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u),
    w,
  );
}

/** Level ground cleared for landmarks and for the camera to see them: s, d, radius, height. */
const PADS: [number, number, number, number][] = [
  [landmarkS(0), -8, 7, 1.15],
  [landmarkS(1), -3, 6, 1.1],
  [landmarkS(1), -11, 6, 1.6],
  [landmarkS(2), -11, 9, 1.25],
  [landmarkS(3), -4.5, 7, 1.0],
  [landmarkS(4), -6, 7, 1.0],
];

export function ground(s: number, d: number): number {
  const x = px(s) + d;
  const u = x - shore(s);
  let h: number;
  if (u > -9) {
    const q = Math.max(0, -u);
    h = u > 0 ? -0.13 * u : 0.13 * (q - Math.max(0, q - 5) ** 2 / 16);
  } else h = 0.13 * 8;
  const q = -d;
  if (q > 3) {
    const n = noise(x * 0.05 + 9, s * 0.032) * 0.7 + noise(x * 0.12, s * 0.09 + 4) * 0.3;
    const ridge = 1 - Math.abs(2 * n - 1);
    const rise = smoothstep(4, 26, q);
    h += rise * (0.8 + 7.5 * ridge * ridge);
    h += smoothstep(26, 80, q) * (3 + 9 * noise(x * 0.02, s * 0.015 + 2));
    h += smoothstep(3.5, 8, q) * 0.55 * noise(x * 0.33, s * 0.3);
  }
  for (const [ps, pd, r, y] of PADS) {
    const dist = Math.hypot(s - ps, d - pd);
    if (dist < r + 6) h = lerp(h, y, smoothstep(r + 6, r * 0.8, dist));
  }
  return h;
}
export const PROM_Y = 1.32;
/** Height of whatever is underfoot, slab or sand. */
export function footing(s: number, d: number): number {
  const g = ground(s, d);
  if (d < -2.2 || d > 2.2) return g;
  const ramp = Math.min(
    1,
    Math.max(
      smoothstep(PROM_END + 2, PROM_END - 1, s),
      smoothstep(WALL_START - 2, WALL_START + 1, s),
    ),
  );
  return lerp(g, PROM_Y, ramp);
}
export const at = (s: number, d: number, y = 0, out = new Vector3()) => out.set(px(s) + d, y, -s);
export const onGround = (s: number, d: number, lift = 0): V3 => [
  px(s) + d,
  ground(s, d) + lift,
  -s,
];

// ---- Sky ----
function sky(): Mesh {
  const m = new ShaderMaterial({
    uniforms: U,
    side: BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: /* glsl */ `${NOISE}${LIGHT}varying vec3 vD;
      void main(){
        vec3 d=normalize(vD); vec3 c=skyBase(d); float e=d.y;
        float az=atan(d.x,-d.z), sunAz=atan(uSunDir.x,-uSunDir.z), near=exp(-pow((az-sunAz)*(1.1+1.5*uNight),2.));
        float dots=halftone(gl_FragCoord.xy)-.5;
        // Stars go out as the sky lightens.
        vec2 sp=vec2(az*42.,e*46.); vec2 id=floor(sp); vec2 sf=fract(sp)-.5;
        vec2 off=vec2(h21(id+3.),h21(id+8.))*.6-.3;
        float star=step(.9,h21(id))*smoothstep(.085*(.5+h21(id+1.)),.0,length(sf-off));
        c+=vec3(1.,.9,.8)*star*smoothstep(.12,.4,e)*uNight*.9;
        // Halftone rings of light round the sun.
        float sd=acos(clamp(dot(d,uSunDir),-1.,1.));
        for(int i=0;i<4;i++){ float r=.09+float(i)*.085;
          c=mix(c,uGlow,(1.-smoothstep(-.004,.012,sd-r+dots*.012))*.2); }
        // Long gouache strokes of cloud, lit from underneath on the sun's side.
        for(int i=0;i<2;i++){ float k=float(i);
          vec2 p=vec2(az*(1.7+k*.9)+uTime*.0035*(1.+k)+k*4.7, e*(15.+k*7.)-az*.35);
          float n=fbm(p)+.2*fbm(p*vec2(3.5,1.6)+9.);
          float band=smoothstep(.03,.1,e)*smoothstep(.62-.2*k,.25,e);
          float lo=.7-.08*band*near;
          float body=smoothstep(lo,lo+.035,n+dots*.03)*band;
          float under=smoothstep(lo,lo+.035,fbm(p+vec2(0.,-.32))+.2*fbm((p+vec2(0.,-.32))*vec2(3.5,1.6)+9.));
          vec3 cloud=mix(mix(uMid,uAway,.55),mix(uHor,uGlow,.55),clamp(near*1.1,0.,1.)*(1.-.75*under));
          cloud=mix(cloud,uTop,(under*.35+.5*(1.-near))*uNight);
          c=mix(c,cloud,body*(.85-.25*k));
        }
        // Low mountains on the far side of the bay.
        float hill=.012+.03*vn(vec2(az*5.,1.))+.012*vn(vec2(az*17.,4.));
        hill*=smoothstep(-2.6,-1.2,az)*smoothstep(.95,-.1,az);
        c=mix(c,mix(uHor,mix(uMid,uTop,.6),.55),smoothstep(.0015,-.0015,e-hill)*.85);
        // The sun itself, dead flat.
        c=mix(c,mix(uGlow,vec3(1.,.97,.86),.72),smoothstep(.0465,.0445,sd));
        c*=1.+(grain(gl_FragCoord.xy)-.5)*.06;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(1500, 48, 32), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// ---- Sand ----
async function terrain(low: boolean): Promise<Mesh> {
  const S0 = -150;
  const rows = low ? 330 : 560;
  const across: number[] = [];
  for (let d = -100; d < 26; d += d < -40 ? 5 : d < -22 ? 2 : low ? 1.1 : 0.7) across.push(d);
  across.push(26, 45);
  const w = across.length;
  const pos = new Float32Array(rows * w * 3);
  const colour = new Float32Array(rows * w * 3);
  const c = new Color();
  const sand = new Color(P.sand);
  const deep = new Color('#eebc88');
  const green = new Color('#7f9a5e');
  const scrub = new Color('#5f8260');
  // Rows sit closer together where the visitor actually goes.
  const rowS = (j: number) => {
    const t = j / (rows - 1);
    return S0 + (520 - S0) * (t + 0.045 * Math.sin(t * Math.PI * 2));
  };
  for (let j = 0; j < rows; j++) {
    const s = rowS(j);
    for (let i = 0; i < w; i++) {
      const d = across[i];
      const k = (j * w + i) * 3;
      const h = ground(s, d);
      pos[k] = px(s) + d;
      pos[k + 1] = h;
      pos[k + 2] = -s;
      const n = noise(d * 0.11 + 3, s * 0.08);
      const veg = smoothstep(0.42, 0.62, n) * smoothstep(9, 17, -d);
      c.copy(sand).lerp(deep, noise(d * 0.2, s * 0.17 + 5) * 0.6);
      c.lerp(green, veg * 0.75).lerp(scrub, smoothstep(26, 60, -d) * 0.8 * n * 1.6);
      c.toArray(colour, k);
    }
    if (j % 60 === 59) await breathe();
  }
  const idx: number[] = [];
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i;
      idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(colour, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  await breathe();
  const m = new Mesh(
    g,
    ink({
      rim: 0,
      base: /* glsl */ `
        float near=smoothstep(60.,8.,length(vW-cameraPosition));
        vec2 q=vW.xz; float bend=fbm(q*.16)*7.;
        float rip=sin(q.x*5.5+q.y*2.1+bend*3.);
        base*=1.-.09*near*smoothstep(.1,.5,rip)*smoothstep(.5,.8,vW.y);
        base=mix(base,base*vec3(.86,.72,.7),step(.8,fbm(q*.9))*near*.35);
        float wet=smoothstep(.40,.28,vW.y+(fbm(q*.5)-.5)*.14);
        base=mix(base,base*vec3(.66,.52,.56),wet);`,
      finish: /* glsl */ `
        vec3 R=reflect(V,normalize(vec3(N.x*.25+(fbm(q*vec2(1.2,.5))-.5)*.05,1.,N.z*.25)));
        float fres=.28+.6*pow(1.-max(-V.y,0.),4.);
        c=mix(c,skyBase(R),wet*fres);`,
    }),
  );
  m.receiveShadow = true;
  return m;
}

// ---- Sea ----
function sea(low: boolean): Mesh {
  const U_ = low ? 70 : 120;
  const N = low ? 170 : 300;
  const pos = new Float32Array(U_ * N * 3);
  for (let j = 0; j < N; j++) {
    const t = (j / (N - 1)) * 2 - 1;
    // Dense where you are, stretching away to the horizon both ways.
    const along = Math.sign(t) * (Math.abs(t) * 90 + Math.abs(t) ** 5 * 1500);
    for (let i = 0; i < U_; i++) {
      const k = i / (U_ - 1);
      const u = -4.5 + k * 46 + k ** 6 * 1700;
      pos.set([u, 0, along], (j * U_ + i) * 3);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < N - 1; j++)
    for (let i = 0; i < U_ - 1; i++) {
      const a = j * U_ + i;
      idx.push(a, a + U_, a + 1, a + 1, a + U_, a + U_ + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new ShaderMaterial({
    uniforms: { ...U, uS: SEA_S },
    transparent: true,
    side: DoubleSide,
    vertexShader: /* glsl */ `${NOISE}${SHORE_GLSL}
      uniform float uS,uTime; varying vec3 vW; varying float vU,vWob,vS;
      void main(){
        float s=uS+position.z; float u=position.x; vU=u; vS=s;
        float wob=vn(vec2(s*.05,2.))*2.2+vn(vec2(s*.16,uTime*.06))*.7;
        vWob=wob; float ph=u*.115+uTime*.16+wob;
        float f=fract(ph);
        float env=smoothstep(1.,7.,u)*smoothstep(46.,16.,u);
        float set=.55+.45*sin(floor(ph)*2.4+s*.03);
        // Steep towards the beach, long and lazy behind.
        float crest=smoothstep(0.,.09,f)*pow(1.-f,3.2)*1.35;
        float y=crest*env*set*.95-.05;
        y+=(sin(s*.21+uTime*.7+u*.13)+sin(u*.34-uTime*.9+s*.08))*.07*smoothstep(4.,20.,u);
        float run=1.5+1.1*sin(uTime*.5+vn(vec2(s*.09,1.))*6.);
        y=mix(y,-.13*u+.035,smoothstep(1.5,-.5,u));
        vec3 p=vec3(shoreX(s)+u,y,-s);
        vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `${NOISE}${LIGHT}
      varying vec3 vW; varying float vU,vWob,vS;
      void main(){
        float ph=vU*.115+uTime*.16+vWob, vFront=fract(ph);
        float vCrest=smoothstep(0.,.09,vFront)*pow(1.-vFront,3.2)*1.35*smoothstep(1.,7.,vU)*smoothstep(46.,16.,vU)*(.55+.45*sin(floor(ph)*2.4+vS*.03));
        vec3 V=normalize(vW-cameraPosition); float dist=length(vW-cameraPosition);
        float dots=halftone(gl_FragCoord.xy)-.5;
        vec2 q=vW.xz;
        // Two scales of ripple, chosen by distance so the brush marks never shrink to noise.
        float lod=log2(max(dist,5.)/9.); float l0=floor(lod), lf=lod-l0;
        vec2 drift=vec2(uTime*.22,uTime*.13);
        float n0=fbm(q*exp2(-l0)*.95+drift*exp2(-l0)+l0*3.1);
        float n1=fbm(q*exp2(-l0-1.)*.95+drift*exp2(-l0-1.)+(l0+1.)*3.1);
        float n=mix(n0,n1,smoothstep(.2,.8,lf));
        vec3 N=normalize(vec3((n-.5)*.5,1.,(n-.5)*.3));
        float fres=pow(1.-max(-V.y,0.),3.);
        vec3 body=mix(uSeaShallow,uSeaDeep,smoothstep(0.,34.,vU+n*10.));
        vec3 R=reflect(V,N); R.y=abs(R.y);
        // Flat paint: three tones of reflection rather than a smooth ramp.
        float tone=fres*1.15+(n-.5)*.9+dots*.1;
        tone=(smoothstep(.12,.2,tone)+smoothstep(.45,.53,tone)+smoothstep(.8,.88,tone))/3.;
        vec3 c=mix(body,skyBase(R),tone*.72);
        c=mix(c,uSeaDeep*.85,smoothstep(.12,.3,vCrest)*smoothstep(.0,.05,vFront)*step(vFront,.2)*.55);
        // Sun path: dabs of light, thickest under the sun.
        vec2 vh=normalize(V.xz), sh=normalize(uSunDir.xz);
        float al=dot(vh,sh); float up=smoothstep(-.12,.05,uSunDir.y);
        float lane=smoothstep(.93,1.,al);
        float dab=smoothstep(.0,.05,n-mix(.86,.47,lane*lane)+dots*.03);
        c=mix(c,mix(uGlow,vec3(1.,.97,.88),.35),dab*(.35+.65*up)*smoothstep(1.,4.,vU));
        // Foam: a curling lip, then lace behind it, then the wash up the beach.
        vec3 foamC=mix(uShade*vec3(1.,.97,.95)*1.25,uSun*vec3(1.,.99,.97),.84);
        float lace=fbm(vec2(q.x*1.5+uTime*.2,q.y*.8)); float fine=fbm(q*4.2-uTime*.15);
        float reach=smoothstep(24.,9.,vU);
        float lip=smoothstep(.1,.16,vCrest+lace*.1-.05)*step(vFront,.2);
        float trail=smoothstep(0.,.1,lace*.62+fine*.38-.42-vFront*.42)*step(.05,vFront);
        float foam=max(lip,trail)*reach*smoothstep(-.3,1.5,vU);
        float run=1.6+1.15*sin(uTime*.5+vn(vec2(vS*.09,1.))*6.)+(lace-.5)*.9;
        float edge=vU+run;
        float wash=smoothstep(.0,.05,edge)*smoothstep(.42+fine*.5,.1,edge);
        float bubbles=smoothstep(.56,.62,fine*.6+lace*.5)*smoothstep(2.6,.3,edge);
        foam=max(foam,max(wash,bubbles*.85)*smoothstep(2.2,.4,vU));
        c=mix(c,foamC,foam);
        float alpha=smoothstep(0.,.04,edge)*max(foam,mix(.42,1.,smoothstep(-1.,5.,vU)));
        if(alpha<.01) discard;
        float fog=1.-exp(-pow(dist*uFog*.8,1.2));
        vec3 far=skyBase(normalize(vec3(V.x,.012,V.z)));
        c=mix(c,mix(far,uSeaDeep,.18),min(fog,.86)*(1.-dab*.5));
        c*=1.+(grain(gl_FragCoord.xy)-.5)*.07;
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
/** The sea grid follows the visitor along the coast. */
const SEA_S = { value: 0 };

// ---- Plants ----
const WIND_VERT = /* glsl */ `
  vec3 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  float gust=sin(uTime*1.5+root.x*.35+root.z*.22)+.5*sin(uTime*3.3+root.x*1.1-root.z*.7);
  float bendT=position.y*position.y*uSway;
  transformed.x-=(.55+.3*gust)*bendT*uWind; transformed.z+=(.12*gust+.18)*bendT*uWind;`;

function blades(count: number, height: number, spread: number, base: string, tip: string) {
  const r = rng(count * 31 + 7);
  const pos: number[] = [];
  const nor: number[] = [];
  const colour: number[] = [];
  const idx: number[] = [];
  const A = new Color(base);
  const B = new Color(tip);
  for (let b = 0; b < count; b++) {
    const a = r() * Math.PI * 2;
    const out = r() * spread;
    const h = height * (0.65 + r() * 0.5);
    const lean = 0.12 + r() * 0.35;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const wide = 0.018 + r() * 0.014;
    const start = pos.length / 3;
    for (let k = 0; k <= 3; k++) {
      const t = k / 3;
      const x = dx * (out * 0.35 + lean * h * t * t);
      const z = dz * (out * 0.35 + lean * h * t * t);
      const half = wide * (1 - t * 0.92);
      pos.push(x - dz * half, h * t, z + dx * half, x + dz * half, h * t, z - dx * half);
      nor.push(dx * 0.4, 0.9, dz * 0.4, dx * 0.4, 0.9, dz * 0.4);
      const c = A.clone().lerp(B, t);
      colour.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (k < 3) {
        const i = start + k * 2;
        idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3));
  g.setIndex(idx);
  return g;
}

/** Aloe africana: a skirted stem, a crown of thick leaves and bent-over flower spikes. */
export function aloe(): BufferGeometry {
  const b = new Bench();
  const r = rng(5);
  b.add(
    lathe(
      [
        [0.001, 0],
        [0.13, 0.02],
        [0.1, 0.9],
        [0.001, 0.92],
      ],
      8,
    ),
    '#8c5b4c',
  );
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const y = 0.15 + (i / 22) * 0.65;
    b.add(
      loft(
        [
          { y: 0, rx: 0.05, rz: 0.015 },
          { y: -0.22, rx: 0.035, rz: 0.012, z: 0.1 },
          { y: -0.4, rx: 0.006, rz: 0.005, z: 0.1 },
        ],
        5,
      ),
      i % 2 ? '#a9765a' : '#93604f',
      { p: [Math.sin(a) * 0.09, y, Math.cos(a) * 0.09], r: [0, a, 0] },
    );
  }
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const a = i * 2.399;
    const up = lerp(-0.1, 1.15, t);
    const len = lerp(0.72, 0.5, t);
    b.add(
      loft(
        [
          { y: 0, rx: 0.065, rz: 0.03 },
          { y: len * 0.35, rx: 0.058, rz: 0.028, z: 0.03 },
          { y: len * 0.75, rx: 0.032, rz: 0.017, z: 0.0 },
          { y: len, rx: 0.003, rz: 0.003, z: -0.09 },
        ],
        6,
      ),
      i % 3 ? '#6fa38a' : '#87b394',
      { p: [0, 0.86 + t * 0.08, 0], r: [Math.PI / 2 - up, a, 0], fade: 0.3 },
      undefined,
    );
  }
  for (const [a, h] of [
    [0.4, 1],
    [2.5, 0.85],
    [4.4, 0.93],
  ] as const) {
    const dx = Math.sin(a) * 0.22;
    const dz = Math.cos(a) * 0.22;
    b.add(
      tube(
        [
          [0, 0.9, 0],
          [dx, 1.1, dz],
          [dx * 1.3, 0.95 + h * 0.5, dz * 1.3],
        ],
        0.016,
        8,
        5,
      ),
      '#9b5a45',
    );
    const g = loft(
      [
        { y: 0, rx: 0.045 },
        { y: 0.1, rx: 0.075 },
        { y: 0.32, rx: 0.055 },
        { y: 0.5, rx: 0.012 },
      ],
      8,
    );
    b.add(g, '#ff7a3c', {
      p: [dx * 1.3, 0.93 + h * 0.5, dz * 1.3],
      r: [0.16 * r(), 0, -0.2],
      fade: -0.35,
    });
  }
  return b.geometry();
}

function bush(): BufferGeometry {
  const b = new Bench();
  const r = rng(11);
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28;
    const o = r() * 0.5;
    b.add(
      loft(
        [
          { y: -0.15, rx: 0.2 },
          { y: 0.06, rx: 0.36 },
          { y: 0.25, rx: 0.27 },
          { y: 0.36, rx: 0.08 },
        ],
        7,
      ),
      ['#5d8a5f', '#6f9a63', '#47755b'][i % 3],
      {
        p: [Math.cos(a) * o, r() * 0.18, Math.sin(a) * o],
        r: [r() * 0.6, a, r() * 0.6],
        s: 0.7 + r() * 0.5,
        fade: 0.45,
      },
    );
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28;
    const e = 0.35 + r() * 1.1;
    b.add(ball(0.035 + r() * 0.03, 5), i % 4 ? P.pink : '#ffd9c8', {
      p: [
        Math.cos(a) * Math.cos(e) * 0.75,
        0.12 + Math.sin(e) * 0.42,
        Math.sin(a) * Math.cos(e) * 0.75,
      ],
    });
  }
  return b.geometry();
}

function scatter(
  geometry: BufferGeometry,
  material: Material,
  count: number,
  seed: number,
  spot: (r: () => number) => { s: number; d: number; size: number } | null,
  tints: string[],
  shadow = false,
): Group {
  const r = rng(seed);
  // Planted in stretches, so the ones the camera can't see are never drawn.
  const beds = new Map<number, { m: Matrix4; c: Color }[]>();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const p = new Vector3();
  let n = 0;
  for (let tries = 0; n < count && tries < count * 12; tries++) {
    const o = spot(r);
    if (!o) continue;
    // Keep the ground behind the opening words quiet.
    if (o.s < 17 && o.d > -11 && r() < 0.86) continue;
    if (PADS.some(([ps, pd, rad]) => Math.hypot(o.s - ps, o.d - pd) < rad)) continue;
    p.set(...onGround(o.s, o.d, -0.03));
    const m = new Matrix4().compose(
      p,
      q.setFromAxisAngle(up, r() * 6.28),
      new Vector3(1, 1, 1).multiplyScalar(o.size),
    );
    const c = new Color(tints[Math.floor(r() * tints.length)]);
    const key = Math.floor(o.s / 46);
    beds.set(key, [...(beds.get(key) ?? []), { m, c }]);
    n++;
  }
  const group = new Group();
  for (const bed of beds.values()) {
    const mesh = new InstancedMesh(geometry, material, bed.length);
    bed.forEach((plant, i) => {
      mesh.setMatrixAt(i, plant.m);
      mesh.setColorAt(i, plant.c);
    });
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 1;
    group.add(mesh);
  }
  return group;
}

function plants(low: boolean): Group {
  const g = new Group();
  const k = low ? 0.35 : 1;
  const wind = (sway: number, side = DoubleSide) =>
    ink({
      side,
      vertPars: 'uniform float uSway;',
      vert: WIND_VERT,
      uniforms: { uSway: { value: sway } },
      rim: 0.8,
    });
  const alongRoute = (r: () => number) => -30 + r() * 370;
  // Marram and restios on the dune shoulders, thinning towards the beach.
  g.add(
    scatter(
      blades(9, 0.75, 0.5, '#6d8154', '#f0cf7c'),
      wind(0.5),
      Math.round(5200 * k),
      21,
      (r) => {
        const s = alongRoute(r);
        const d = -4 - r() ** 1.5 * 30;
        return noise(d * 0.3, s * 0.22) < 0.42 ? null : { s, d, size: 0.7 + r() * 0.7 };
      },
      ['#ffffff', '#ffe9c9', '#dfe8c8'],
    ),
    scatter(
      blades(16, 1.35, 0.35, '#47704f', '#c9824d'),
      wind(0.16),
      Math.round(900 * k),
      22,
      (r) => {
        const s = alongRoute(r);
        const d = -7 - r() * 28;
        return noise(d * 0.17 + 4, s * 0.13) < 0.52 ? null : { s, d, size: 0.8 + r() * 0.6 };
      },
      ['#ffffff', '#f3e2d6'],
    ),
  );
  const solid = ink();
  const bushes = scatter(
    bush(),
    solid,
    Math.round(420 * k),
    23,
    (r) => {
      const s = alongRoute(r);
      const d = -6.5 - r() * 34;
      return noise(d * 0.15 + 8, s * 0.12 + 3) < 0.45 ? null : { s, d, size: 0.7 + r() * 1.3 };
    },
    ['#ffffff', '#e8efc9', '#ffe6dc'],
    !low,
  );
  const aloes = scatter(
    aloe(),
    solid,
    low ? 34 : 80,
    29,
    (r) => ({ s: alongRoute(r), d: -5.2 - r() ** 1.6 * 20, size: 0.8 + r() * 0.8 }),
    ['#ffffff', '#fff0e4'],
    !low,
  );
  g.add(bushes, aloes);
  return g;
}

// ---- Things people built ----
const across = (s: number) => {
  const m = new Matrix4().makeRotationY(-Math.atan((px(s + 0.5) - px(s - 0.5)) / 1));
  return m.setPosition(px(s), 0, -s);
};
export { across as frameAt };

function slab(from: number, to: number, bench: Bench): void {
  const step = 2;
  for (let s = from; s < to; s += step) {
    const m = across(s + step / 2);
    bench.add(
      box(4.2, 0.5, step + 0.12, 0.03),
      Math.round(s / step) % 2 ? '#e9c9b4' : '#f0d3bb',
      { p: [0, PROM_Y - 0.25, 0] },
      m,
    );
    bench.add(box(0.34, 0.2, step - 0.02, 0.04), '#fbe9d3', { p: [1.98, PROM_Y + 0.08, 0] }, m);
  }
}

function lamp(bench: Bench, s: number, spots: { p: V3; size: number; colour: string }[]): void {
  const m = across(s);
  const y = PROM_Y;
  bench.add(
    lathe(
      [
        [0.13, 0],
        [0.13, 0.12],
        [0.07, 0.2],
        [0.055, 0.8],
        [0.04, 3.5],
      ],
      10,
    ),
    P.indigo,
    { p: [1.7, y, 0] },
    m,
  );
  bench.add(
    tube(
      [
        [1.7, y + 3.45, 0],
        [1.66, y + 3.85, 0],
        [1.3, y + 4.02, 0],
        [0.95, y + 3.9, 0],
      ],
      0.03,
      14,
      6,
    ),
    P.indigo,
    {},
    m,
  );
  bench.add(
    lathe(
      [
        [0.03, 0.16],
        [0.09, 0.13],
        [0.2, 0.02],
        [0.21, 0],
      ],
      14,
    ),
    P.indigo,
    { p: [0.95, y + 3.76, 0] },
    m,
  );
  bench.add(ball(0.125, 12), '#ffe2a0', { p: [0.95, y + 3.74, 0], emit: 1 }, m);
  const p = new Vector3(0.95, y + 3.74, 0).applyMatrix4(m);
  spots.push(
    { p: [p.x, p.y, p.z], size: 1.9, colour: '#8a4a26' },
    { p: [p.x, p.y, p.z], size: 0.55, colour: '#ffb765' },
  );
}

function pier(bench: Bench): void {
  const m = across(58);
  const y = 4.15;
  for (let x = -14; x < 74; x += 4) {
    bench.add(
      box(4.02, 0.26, 3.4, 0.04),
      (x / 4) % 2 ? '#d7a99a' : '#cf9e94',
      { p: [x + 2, y, 0] },
      m,
    );
    for (const z of [-1.62, 1.62]) {
      bench.add(box(4.02, 0.07, 0.09, 0.02), P.cream, { p: [x + 2, y + 1.08, z] }, m);
      bench.add(bar([x, y + 0.62, z], [x + 4, y + 0.62, z], 0.022, 4), P.cream, {}, m);
      for (let i = 0; i < 2; i++)
        bench.add(bar([x + i * 2, y, z], [x + i * 2, y + 1.08, z], 0.035, 5), P.cream, {}, m);
    }
  }
  for (let x = -5; x < 74; x += 8) {
    const foot = x > 12 ? -3 : -0.6;
    for (const z of [-1, 1])
      bench.add(
        lathe(
          [
            [0.42, foot],
            [0.36, 2.6],
            [0.3, y - 0.4],
          ],
          10,
        ),
        '#a97a86',
        { p: [x, 0, z], fade: 0.5 },
        m,
      );
    bench.add(box(0.75, 0.5, 3.5, 0.06), '#b98a90', { p: [x, y - 0.35, 0] }, m);
  }
  // Fan-shaped end, with a shelter.
  bench.add(cyl(4.6, 4.3, 0.4, 24), '#d7a99a', { p: [77, y - 0.05, 0] }, m);
  for (let a = 0; a < 18; a++) {
    const t = (a / 18) * 6.28;
    bench.add(
      bar(
        [77 + Math.cos(t) * 4.4, y, Math.sin(t) * 4.4],
        [77 + Math.cos(t) * 4.4, y + 1.1, Math.sin(t) * 4.4],
        0.04,
        5,
      ),
      P.cream,
      {},
      m,
    );
  }
  bench.add(
    lathe(
      [
        [0, 3.4],
        [0.2, 3.3],
        [2.6, 2.4],
        [2.7, 2.3],
        [2.6, 2.28],
      ],
      8,
    ),
    P.coral,
    { p: [77, y, 0] },
    m,
  );
  bench.add(cyl(0.1, 0.12, 2.4, 8), P.cream, { p: [77, y + 1.2, 0] }, m);
}

const LIGHTHOUSE_S = 462;
function lighthouse(bench: Bench): Vector3 {
  const p = at(LIGHTHOUSE_S, -2, 0);
  const m = new Matrix4().makeTranslation(p.x, 1.5, p.z);
  const r = rng(3);
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28;
    const o = 3 + r() * 12;
    bench.add(
      loft(
        [
          { y: -1.5, rx: 2.6 },
          { y: 0.4, rx: 2.2 },
          { y: 1.3, rx: 1.2 },
          { y: 1.6, rx: 0.3 },
        ],
        6,
      ),
      i % 2 ? '#8d6b86' : '#a07b8c',
      {
        p: [Math.cos(a) * o, -0.8, Math.sin(a) * o],
        r: [0, a, 0],
        s: 0.6 + r() * 0.8,
      },
      m,
    );
  }
  const seg = 5;
  for (let i = 0; i < seg; i++) {
    const r0 = lerp(3.1, 2.0, i / seg);
    const r1 = lerp(3.1, 2.0, (i + 1) / seg);
    bench.add(cyl(r1, r0, 4.4, 8), i % 2 ? P.white : P.plum, { p: [0, 2.6 + i * 4.4, 0] }, m);
  }
  bench.add(cyl(2.9, 2.5, 0.5, 16), P.white, { p: [0, 22.6, 0] }, m);
  for (let a = 0; a < 16; a++) {
    const t = (a / 16) * 6.28;
    bench.add(
      bar(
        [Math.cos(t) * 2.75, 22.8, Math.sin(t) * 2.75],
        [Math.cos(t) * 2.75, 23.9, Math.sin(t) * 2.75],
        0.06,
        4,
      ),
      P.plum,
      {},
      m,
    );
  }
  bench.add(cyl(1.35, 1.35, 2.3, 12), '#ffe6a6', { p: [0, 24, 0], emit: 1 }, m);
  bench.add(
    lathe(
      [
        [0.001, 27.2],
        [0.25, 26.6],
        [1.1, 26.1],
        [1.7, 25.2],
        [1.6, 25.1],
      ],
      14,
    ),
    P.coral,
    {},
    m,
  );
  bench.add(box(6, 3, 4, 0.1), P.white, { p: [-6, 1.6, 2] }, m);
  bench.add(
    loft(
      [
        { y: 0, rx: 3.3, rz: 2.3, sq: 0.2 },
        { y: 1.6, rx: 2.6, rz: 0.2, sq: 0.2 },
      ],
      16,
    ),
    P.coral,
    { p: [-6, 3.1, 2] },
    m,
  );
  return new Vector3(p.x, 25.6, p.z);
}

/** Cargo cranes across the bay, small enough to be a pattern on the horizon. */
function harbour(bench: Bench): void {
  for (let i = 0; i < 6; i++) {
    const m = new Matrix4()
      .makeRotationY(0.5)
      .scale(new Vector3(0.6, 0.55, 0.6))
      .setPosition(560, 0, 10 - i * 34);
    const c = '#7d5f8e';
    for (const x of [-9, 9])
      for (const z of [-6, 6]) bench.add(box(1.8, 34, 1.8, 0.1), c, { p: [x, 17, z] }, m);
    bench.add(box(74, 2.6, 5, 0.1), c, { p: [-14, 34, 0] }, m);
    bench.add(bar([0, 54, 0], [-48, 35, 0], 0.7, 4), c, {}, m);
    bench.add(bar([0, 54, 0], [20, 35, 0], 0.7, 4), c, {}, m);
    bench.add(box(2, 20, 2, 0.1), c, { p: [0, 45, 0] }, m);
    bench.add(
      box(70, 7, 14, 0.2),
      ['#c76b6b', '#5b6ea8', '#c98a5a'][i % 3],
      { p: [-30, 3, 16] },
      m,
    );
  }
}

function markers(bench: Bench): void {
  // Painted kilometre stones; the numbers are on the cards beside them.
  for (let i = 0; i < 5; i++) {
    const s = landmarkS(i) - 9;
    const m = across(s);
    const y = ground(s, -2.6);
    bench.add(
      loft(
        [
          { y: -0.2, rx: 0.24, rz: 0.13, sq: 0.6 },
          { y: 0.62, rx: 0.22, rz: 0.12, sq: 0.6 },
          { y: 0.78, rx: 0.13, rz: 0.08, sq: 0.8 },
        ],
        14,
      ),
      P.white,
      { p: [-2.6, y, 0] },
      m,
    );
    bench.add(box(0.46, 0.13, 0.27, 0.03), P.coral, { p: [-2.6, y + 0.5, 0] }, m);
    for (let k = 0; k <= i; k++)
      bench.add(ball(0.028, 6), P.plum, { p: [-2.6 + (k - i / 2) * 0.075, y + 0.3, 0.125] }, m);
  }
}

export interface Coast {
  group: Group;
  update(cameraPos: Vector3, s: number, time: number): void;
  setLamps(v: number): void;
}

export async function buildCoast(low: boolean): Promise<Coast> {
  const group = new Group();
  const lamps = { value: 1 };
  const dome = sky();
  group.add(dome);
  await breathe();
  group.add(await terrain(low));
  group.add(sea(low));
  await breathe();
  group.add(plants(low));
  await breathe();

  const bench = new Bench();
  const spots: { p: V3; size: number; colour: string }[] = [];
  slab(-26, PROM_END, bench);
  slab(WALL_START, FINISH + 46, bench);
  for (let s = -14; s < PROM_END; s += 11) lamp(bench, s, spots);
  markers(bench);
  const near = bench.mesh(ink());
  await breathe();
  const farBench = new Bench();
  pier(farBench);
  const lightAt = lighthouse(farBench);
  harbour(farBench);
  const farMesh = farBench.mesh(ink());
  farMesh.frustumCulled = false;
  group.add(near, farMesh);
  spots.push({ p: [lightAt.x, lightAt.y - 1.6, lightAt.z], size: 16, colour: '#ffb25a' });
  group.add(halos(spots, lamps));

  // Pools of lamplight on the slab, and the lighthouse beam.
  const pools = new Group();
  const poolMat = glowMaterial(lamps);
  const poolGeo = new BufferGeometry();
  {
    const pos: number[] = [];
    const tint: number[] = [];
    const alpha: number[] = [];
    const c = new Color('#a85a2e');
    for (let s = -14; s < PROM_END; s += 11) {
      const m = across(s);
      for (let i = 0; i < 28; i++) {
        const a0 = (i / 28) * 6.283;
        const a1 = ((i + 1) / 28) * 6.283;
        for (const [r, a, k] of [
          [0, 0, 1],
          [2.6, a1, 0],
          [2.6, a0, 0],
        ] as const) {
          const p = new Vector3(
            clamp(0.6 + Math.cos(a) * r, -2.08, 1.8),
            PROM_Y + 0.012,
            Math.sin(a) * r,
          ).applyMatrix4(m);
          pos.push(p.x, p.y, p.z);
          tint.push(c.r, c.g, c.b);
          alpha.push(k);
        }
      }
    }
    poolGeo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    poolGeo.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3));
    poolGeo.setAttribute('alpha', new BufferAttribute(new Float32Array(alpha), 1));
  }
  const pool = new Mesh(poolGeo, poolMat);
  pool.renderOrder = 2;
  pools.add(pool);
  const beam = new Mesh(beamGeometry(), poolMat);
  beam.position.copy(lightAt).y -= 1.6;
  beam.renderOrder = 4;
  beam.frustumCulled = false;
  group.add(pools, beam);

  return {
    group,
    setLamps: (n) => {
      lamps.value = n;
      pools.visible = beam.visible = n > 0.01;
    },
    update(cam, s, time) {
      dome.position.copy(cam);
      SEA_S.value = s;
      beam.rotation.y = 0.75 + time * 0.35;
    },
  };
}

function beamGeometry(): BufferGeometry {
  const pos: number[] = [];
  const tint: number[] = [];
  const alpha: number[] = [];
  const c = new Color('#ffc27a');
  const L = 210;
  for (const dir of [1, -1])
    for (const [w, h] of [
      [0.05, 0.035],
      [0.02, 0.05],
    ])
      for (const tri of [
        [
          [0, 0, 0, 0.62],
          [L, h * L, w * L, 0],
          [L, -h * L, -w * L, 0],
        ],
        [
          [0, 0, 0, 0.62],
          [L, h * L, -w * L, 0],
          [L, -h * L, w * L, 0],
        ],
      ])
        for (const [x, y, z, a] of tri) {
          pos.push(x * dir, y, z * dir);
          tint.push(c.r, c.g, c.b);
          alpha.push(a);
        }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3));
  g.setAttribute('alpha', new BufferAttribute(new Float32Array(alpha), 1));
  return g;
}
