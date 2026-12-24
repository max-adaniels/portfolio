// The ball: a football that swells into a rugby ball when the codes switch.
import {
  AdditiveBlending,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type IUniform,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { FINISH, shader, type Shared } from './common';

export const BALL_R = 0.17;
/** Where the last shot starts: the mouth of the cannon, over the free-kick spot. */
export const SPOT = new Vector3(0, 1.32, -33);

const SEAMS = /* glsl */ `
uniform float uMorph; varying vec3 vO;
uniform vec3 uBallA, uBallB;
float seam; float tone;
void panels(vec3 o){
  vec3 n = normalize(o);
  // Truncated icosahedron: 12 fives and 20 sixes, found by which face centre is nearest.
  float g = 1.618034;
  vec3 q = abs(n);
  float inv5 = 1. / sqrt(1. + g * g), inv6 = 1. / sqrt(3.);
  float five = max(max(dot(q, vec3(0., 1., g)), dot(q, vec3(1., g, 0.))), dot(q, vec3(g, 0., 1.))) * inv5;
  float ig = 1. / g, n6 = 1. / sqrt(ig * ig + g * g);
  float s1 = dot(q, vec3(1.)) * inv6, s2 = dot(q, vec3(0., g, ig)) * n6, s3 = dot(q, vec3(ig, 0., g)) * n6, s4 = dot(q, vec3(g, ig, 0.)) * n6;
  float six = max(max(s1, s2), max(s3, s4));
  float mid;
  { float x = max(min(s1, s2), min(s3, s4)); float y = min(max(s1, s2), max(s3, s4)); mid = max(x, y); }
  float edge5 = abs(five * .969 - six * 1.) ;
  float edge6 = six - mid;
  // Neighbours across a mirror plane fold onto themselves above, so add those seams back.
  float fold = six == s2 ? q.z : six == s3 ? q.x : six == s4 ? q.y : 9.;
  edge6 = min(edge6, fold * 2. * ig * n6);
  float isFive = step(six, five * .969);
  float fb = min(edge5, mix(edge6, 1., isFive));
  // Rugby: four panels, end to end.
  float ang = atan(n.x, n.z), quarter = abs(sin(ang * 2.));
  float rb = quarter * length(n.xz) * .5;
  seam = mix(smoothstep(.0, .011, fb), smoothstep(.0, .035, rb), step(.5, uMorph));
  float swoosh = smoothstep(.02, .0, abs(isFive > .5 ? 1. : fract(atan(n.y, n.x) * .955 + n.z * .8) - .5) - .16);
  float ends = smoothstep(.72, .74, abs(n.y)) - smoothstep(.93, .95, abs(n.y));
  float band = smoothstep(.16, .15, abs(n.y)) * step(.0, sin(ang * 2.));
  tone = mix(max(isFive * 2., swoosh), max(ends, band), step(.5, uMorph));
}
`;

export interface Ball {
  group: Group;
  mesh: Mesh;
  morph: { value: number };
  halo: Mesh;
  spin(axis: Vector3, radians: number): void;
}

export function buildBall(shared: Shared, high: boolean): Ball {
  const morph: IUniform<number> = { value: 0 };
  const geo = new IcosahedronGeometry(1, high ? 28 : 14);
  const mat = new MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.34,
    clearcoat: 0.8,
    clearcoatRoughness: 0.22,
  });
  mat.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, { uMorph: morph, uBallA: shared.uKitA, uBallB: shared.uKitB });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uMorph; varying vec3 vO;')
      .replace(
        '#include <begin_vertex>',
        `vO = position; vec3 transformed = position;
        float tip = position.y * position.y;
        transformed.y *= 1. + .56 * uMorph;
        transformed.xz *= 1. - uMorph * (.06 + .16 * tip * tip);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${SEAMS}`)
      .replace(
        '#include <color_fragment>',
        `panels(vO);
        vec3 base = mix(vec3(.93, .93, .9), uBallB, step(.5, uMorph) * .0);
        vec3 ink = tone > 1.5 ? vec3(.018, .02, .026) : uBallA;
        diffuseColor.rgb = mix(base, ink, clamp(tone, 0., 1.)) * mix(.16, 1., seam);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 ds = vec2(dFdx(seam), dFdy(seam));
        normal = normalize(normal + vec3(-ds, 0.) * .7);`,
      );
  };
  const mesh = new Mesh(geo, mat);
  mesh.scale.setScalar(BALL_R);
  const halo = new Mesh(
    new SphereGeometry(1, 16, 12),
    shader(
      shared,
      { uAmt: { value: 0 } },
      /* glsl */ `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      /* glsl */ `varying vec3 vN, vV; uniform float uAmt; void main(){ float f = pow(max(dot(normalize(vN), normalize(vV)), 0.), 2.4); gl_FragColor = vec4(mix(vec3(1.), mix(uKitA, uKitB, uCode) * 2., .45) * f * uAmt, 1.); ${FINISH} }`,
      { transparent: true, blending: AdditiveBlending, depthWrite: false },
    ),
  );
  halo.renderOrder = 5;
  const group = new Group();
  group.add(mesh, halo);

  const q = new Quaternion();
  return {
    group,
    mesh,
    morph,
    halo,
    spin(ax, radians) {
      mesh.quaternion.premultiply(q.setFromAxisAngle(ax, radians)).normalize();
    },
  };
}
