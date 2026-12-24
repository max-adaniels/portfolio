// What wet and shiny things reflect: four lamps, the big screen, and two red stands.
// Baked into public/worlds/matchday.bin by scripts/bake-reflections.ts: run it after a change here.
import { BoxGeometry, Color, Mesh, MeshBasicMaterial, Scene } from 'three';

export function reflections(): Scene {
  const envScene = new Scene();
  const glow = (x: number, y: number, z: number, w: number, h: number, c: Color) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.4), new MeshBasicMaterial({ color: c }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  envScene.background = new Color(0.02, 0.028, 0.034);
  for (const [x, z] of [
    [-8, -10],
    [8, -10],
    [-8, 10],
    [8, 10],
  ])
    glow(x, 7.5, z, 3.2, 2.2, new Color(26, 28, 30));
  glow(0, 3.2, -11, 6, 3, new Color(2.4, 2.4, 2.6));
  glow(-12, 2, 0, 24, 0.5, new Color(2.2, 0.3, 0.3));
  glow(12, 2, 0, 24, 0.5, new Color(2.2, 0.3, 0.3));
  glow(0, -7, 0, 30, 30, new Color(0.03, 0.1, 0.04));
  return envScene;
}
