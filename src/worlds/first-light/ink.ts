// The print shop: one set of light uniforms and one "ink" material shared by everything in the
// world. Three flat tones, halftone dots where they meet, coloured shadows and a little grain.
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  FrontSide,
  MeshLambertMaterial,
  ShaderMaterial,
  Vector3,
  type IUniform,
  type Side,
  type Texture,
} from 'three';
import { uNoise, VN } from '../kit';

const col = (hex = '#ffffff') => ({ value: new Color(hex) });

/** Light, sky and clock, shared by reference across every material. */
export const U = {
  uSunDir: { value: new Vector3(0, 0, -1) },
  uTop: col(),
  uMid: col(),
  uHor: col(),
  uAway: col(),
  uGlow: col(),
  uShade: col(),
  uHalf: col(),
  uSun: col(),
  uSeaDeep: col(),
  uSeaShallow: col(),
  uNight: { value: 1 },
  uFog: { value: 0.0035 },
  uPix: { value: 1 },
  uTime: { value: 0 },
  uWind: { value: 1 },
  uNoise,
};

export const NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
${VN}
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.3)*.29+vn(p*4.3+1.7)*.16; }
`;

/** Sky colour without clouds: also used for fog, water and wet sand, so they always agree. */
export const LIGHT = /* glsl */ `
uniform vec3 uSunDir,uTop,uMid,uHor,uAway,uGlow,uShade,uHalf,uSun,uSeaDeep,uSeaShallow;
uniform float uNight,uFog,uPix,uTime,uWind;
vec3 skyBase(vec3 d){
  float e=max(d.y,0.);
  float a=max(dot(normalize(d.xz+1e-5),normalize(uSunDir.xz)),0.);
  vec3 hor=mix(uAway,uHor,smoothstep(.25,1.,a));
  vec3 c=mix(hor,uMid,smoothstep(0.,.2,e));
  c=mix(c,uTop,smoothstep(.1,.55,e));
  return mix(c,uGlow,pow(a,14.)*exp(-e*8.)*.9);
}
float halftone(vec2 frag){
  vec2 p=frag/uPix; p=mat2(.924,-.383,.383,.924)*p/4.2; p=fract(p)-.5;
  return 1.-length(p)*1.5;
}
float grain(vec2 frag){ return h21(floor(frag/uPix)+.5); }
`;

export interface InkOptions {
  side?: Side;
  map?: Texture;
  transparent?: boolean;
  /** Extra uniforms for the hooks below. */
  uniforms?: Record<string, IUniform>;
  /** GLSL declarations for each stage. */
  vertPars?: string;
  fragPars?: string;
  /** Vertex hook: may change `transformed` (object space). */
  vert?: string;
  /** Fragment hook before lighting: may change `base` (vec3) and `glow` (0..1 emission). */
  base?: string;
  /** Fragment hook after lighting: may change `c`. */
  finish?: string;
  /** Warm edge light when looking towards the sun. */
  rim?: number;
  /** Emission of the whole thing, on top of what its vertices carry. */
  glow?: number;
}

export function ink(o: InkOptions = {}): MeshLambertMaterial {
  const m = new MeshLambertMaterial({
    vertexColors: !o.map,
    map: o.map ?? null,
    side: o.side ?? FrontSide,
    transparent: o.transparent ?? false,
  });
  // Only the hooks make a new shader, which is slow to prepare. Plain numbers are uniforms.
  const key = [o.vertPars, o.vert, o.fragPars, o.base, o.finish].join('|');
  const own = { uRim: { value: o.rim ?? 0.5 }, uLit: { value: o.glow ?? 0 } };
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own, o.uniforms);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute float emit;varying float vEmit;varying vec3 vW,vL;uniform float uTime,uWind;\n${o.vertPars ?? ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvEmit=emit;vL=position;\n${o.vert ?? ''}`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 inkW=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        inkW=instanceMatrix*inkW;
        #endif
        vW=(modelMatrix*inkW).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vEmit;varying vec3 vW,vL;uniform float uRim,uLit;\n${NOISE}${LIGHT}${o.fragPars ?? ''}`,
      )
      .replace(
        '#include <lights_lambert_fragment>',
        // White surface, so the light sum below is pure light, free of the object's own colour.
        '#include <lights_lambert_fragment>\nmaterial.diffuseColor=vec3(1.);',
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 base=diffuseColor.rgb; float glow=max(vEmit,uLit);
        vec3 V=normalize(vW-cameraPosition);
        vec3 N=normalize(inverseTransformDirection(normal,viewMatrix));
        base*=.93+.14*fbm(vL.xy*2.3+vL.z*1.7);
        ${o.base ?? ''}
        float light=reflectedLight.directDiffuse.r;
        float dots=halftone(gl_FragCoord.xy)-.5;
        float k1=smoothstep(.0,.09,light-.03+dots*.07);
        float k2=smoothstep(.0,.05,light-.14+dots*.12);
        float form=.5+.5*dot(N,normalize(uSunDir+vec3(0.,.25,0.)));
        vec3 shade=uShade*(.74+.3*form+.16*N.y);
        vec3 c=base*mix(mix(shade,uHalf,k1),uSun,k2);
        float rim=pow(1.-max(dot(N,-V),0.),3.)*smoothstep(-.1,.9,dot(V,uSunDir));
        c=mix(c,mix(uGlow,base,.25),rim*uRim*step(.0,light+.6));
        c=mix(c,base,clamp(glow,0.,1.));
        ${o.finish ?? ''}
        float dist=length(vW-cameraPosition);
        float fog=1.-exp(-pow(dist*uFog,1.25));
        c=mix(c,skyBase(normalize(vec3(V.x,max(V.y,0.)*.6,V.z))),fog*(1.-.7*clamp(glow,0.,1.)));
        c*=1.+(grain(gl_FragCoord.xy)-.5)*.075;
        gl_FragColor=vec4(c,diffuseColor.a);`,
      );
  };
  return m;
}

/** Soft printed light: additive shapes whose brightness is baked into a per-vertex alpha. */
export function glowMaterial(power: IUniform, billboard = false): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...U, uPower: power },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: billboard
      ? /* glsl */ `attribute vec3 centre;attribute vec3 tint;attribute float size;varying vec2 vQ;varying vec3 vC;
        void main(){ vQ=position.xy; vC=tint; vec4 p=modelViewMatrix*vec4(centre,1.); p.xy+=position.xy*size; gl_Position=projectionMatrix*p; }`
      : /* glsl */ `attribute vec3 tint;attribute float alpha;varying float vA;varying vec3 vC;
        void main(){ vA=alpha; vC=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `${NOISE}${LIGHT}uniform float uPower;varying vec3 vC;
      ${billboard ? 'varying vec2 vQ;' : 'varying float vA;'}
      void main(){
        float a=${billboard ? 'pow(max(1.-length(vQ),0.),2.4)' : 'vA*vA'};
        a=a*(.75+.5*halftone(gl_FragCoord.xy));
        gl_FragColor=vec4(vC*max(a,0.)*uPower,1.);
        #include <colorspace_fragment>
      }`,
  });
}
