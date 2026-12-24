// What metal and glass reflect: a warm lamp overhead, a cool window, darkness.
// Baked into public/worlds/save-point.bin by scripts/bake-reflections.ts: run it after a change here.
import { Color, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, SphereGeometry } from 'three';

export function reflections(): Scene {
  const s = new Scene();
  const panel = (c: string, k: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: 2 }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(
    new Mesh(new SphereGeometry(10, 16, 12), new MeshBasicMaterial({ color: '#1a2624', side: 1 })),
  );
  panel('#ffc88c', 9, 3, 3, 0.5, 5, 1);
  panel('#ff9d5c', 1.6, 7, 3, -5, 0, 3);
  panel('#8fc4cc', 3, 3, 3, 2, 2, -6);
  panel('#7a4a2c', 1, 9, 9, 0, -5, 0);
  panel('#fff2dc', 2.4, 1, 5, 6, 2, 4);
  return s;
}
