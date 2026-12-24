// One world inside one glass marble: its own scene, so its own sky, light and weather.
import {
  Color,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type IUniform,
  type InstancedBufferGeometry,
  type Light,
  type LightShadow,
  Vector3,
} from 'three';
import {
  glassMaterial,
  makeRush,
  painted,
  shared,
  skyMaterial,
  type Edge,
  type RushStyle,
  type Shared,
} from './shaders';

/** Radius of everything inside the glass. */
export const INNER = 0.985;

export interface MarbleOptions {
  /** Height of the ground, -1..1. */
  ground: number;
  /** GLSL `paint` bodies for the sky and for the earth cut away below the ground. */
  sky: string;
  earth: string;
  skyUniforms?: Record<string, IUniform>;
  glassTint: string;
  glassStrength: number;
  /** Colours of the light the sky throws on everything, from overhead to underneath. */
  light: string[];
  /** Strength of that light. */
  ambient: number;
  rush: RushStyle;
  edge: Edge;
  /** The way in: camera points after the overview, in marble space. */
  path: Vector3[];
  looks: Vector3[];
  /** What the camera falls through to reach the page, and how big it is. */
  portal: Vector3;
  portalRadius: number;
}

export interface Marble extends MarbleOptions {
  scene: Scene;
  /** Everything in the marble; the stage moves and turns this. */
  orb: Group;
  u: Shared;
  glass: Mesh;
  weather: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** Where the camera is, in marble space. */
  eye: Vector3;
  shadow?: Light & { shadow: LightShadow };
  /** `spin` is the turning speed in radians per second. */
  update(time: number, dt: number, spin: number): void;
}

export function marble(o: MarbleOptions): Marble {
  const scene = new Scene();
  const orb = new Group();
  const u = shared();
  scene.add(orb);
  scene.fog = new Fog(0xffffff, 50, 60);

  const sky = new Mesh(new SphereGeometry(INNER, 64, 40), skyMaterial(u, o.sky, o.skyUniforms));
  const cut = Math.acos(o.ground / INNER);
  const earth = new Mesh(
    new SphereGeometry(INNER, 96, 32, 0, Math.PI * 2, cut, Math.PI - cut),
    painted(u, o.earth),
  );
  const glass = new Mesh(
    new SphereGeometry(1, 72, 48),
    glassMaterial(u, o.glassTint, o.glassStrength),
  );
  glass.renderOrder = 10;
  orb.add(sky, earth, glass);

  const weather = makeRush(o.rush);
  weather.matrixAutoUpdate = false;
  scene.add(weather);

  // The marble's own sky lights whatever is inside it: the average of what a surface facing up
  // and one facing down would see.
  const side = (up: boolean) => {
    const sum = new Color(0);
    let total = 0;
    for (let k = 0; k <= 16; k++) {
      const lift = (k / 16) * (Math.PI / 2);
      const w = Math.sin(lift) * Math.cos(lift);
      const at = (0.5 - ((up ? 1 : -1) * lift) / Math.PI) * (o.light.length - 1);
      const i = Math.min(Math.floor(at), o.light.length - 2);
      sum.add(new Color(o.light[i]).lerp(new Color(o.light[i + 1]), at - i).multiplyScalar(w));
      total += w;
    }
    return sum.multiplyScalar(1 / total);
  };
  orb.add(new HemisphereLight(side(true), side(false), o.ambient * Math.PI));

  return {
    ...o,
    scene,
    orb,
    u,
    glass,
    weather,
    eye: new Vector3(0, 0, 9),
    update() {},
  };
}
