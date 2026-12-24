// What shiny parts reflect: a pale room with a tall window and a strip light.
// Baked into public/worlds/drawing-office.bin by scripts/bake-reflections.ts: run it after a change here.
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, Scene } from 'three';

export function reflections(): Scene {
  const s = new Scene();
  const slab = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    c: string,
    k = 1,
  ) => {
    const m = new Mesh(
      new BoxGeometry(w, h, d),
      new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) }),
    );
    m.position.set(x, y, z);
    s.add(m);
    return m;
  };
  slab(20, 20, 20, 0, 0, 0, '#aab7cc', 0.9).material.side = BackSide;
  slab(5, 9, 0.2, -7, 3, 6, '#ffffff', 7);
  slab(0.3, 1.2, 12, 6, 6, 3, '#ffffff', 5);
  slab(20, 1, 20, 0, -9, 0, '#5a6985', 0.8);
  slab(6, 3, 0.2, 5, -2, 9, '#dfe8ff', 1.6);
  return s;
}
