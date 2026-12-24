// Small helpers shared by every world. Keep world-specific code in the world's own folder.
import {
  CanvasTexture,
  CubeTexture,
  DataTexture,
  HalfFloatType,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  PointLight,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
} from 'three';

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent easing towards a target. Higher lambda is snappier. */
export const damp = (from: number, to: number, lambda: number, dt: number) =>
  lerp(from, to, 1 - Math.exp(-lambda * dt));

/** Seeded random numbers (mulberry32), so a scene looks the same on every visit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smooth noise for shaders, looked up instead of worked out: a pixel holds the random values at the
 * four corners of one cell, so `vn` costs a single read. Working them out in the shader made it slow
 * to draw, and took Firefox seconds to compile. Repeats every 256 cells.
 */
function noiseTexture(hash: (x: number, y: number) => number): DataTexture {
  const size = 256;
  const value = new Uint8Array(size * size);
  const signed = (v: number) => (v < size / 2 ? v : v - size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) value[y * size + x] = hash(signed(x), signed(y)) * 255;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const right = (x + 1) % size;
      const below = ((y + 1) % size) * size;
      data.set(
        [value[y * size + x], value[y * size + right], value[below + x], value[below + right]],
        (y * size + x) * 4,
      );
    }
  const t = new DataTexture(data, size, size);
  t.needsUpdate = true;
  return t;
}

const fract = (v: number) => v - Math.floor(v);
/** The `uNoise` uniform that VN reads. */
export const uNoise = {
  value: noiseTexture((x, y) => {
    let [a, b, c] = [fract(x * 0.1031), fract(y * 0.1031), fract(x * 0.1031)];
    const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    [a, b, c] = [a + d, b + d, c + d];
    return fract((a + b) * c);
  }),
};
export const VN = /* glsl */ `
uniform sampler2D uNoise;
float vn(vec2 p){
  vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  vec4 c = texelFetch(uNoise, ivec2(i) & 255, 0);
  return mix(mix(c.r, c.g, f.x), mix(c.b, c.a, f.x), f.y);
}`;

/**
 * three writes the number of lights into every lit shader. Stand-ins keep the count at `total` while
 * the pieces that bring their own are still being built, so shaders prepared early stay the right
 * ones. Call the result after adding each piece; once all the real ones are in, no stand-in is lit.
 */
export function holdLights(scene: Scene, total: number): () => void {
  const spare = Array.from({ length: total }, () => new PointLight('#000', 0));
  scene.add(...spare);
  return () => {
    let real = -total;
    scene.traverse((o) => {
      if (o instanceof PointLight) real++;
    });
    spare.forEach((l, i) => (l.visible = i < total - real));
  };
}

/**
 * What a world's shiny things reflect, prepared in advance by scripts/bake-reflections.ts. Working
 * it out on arrival froze the page for half a second, and Firefox for one to two.
 */
export async function bakedReflections(world: string): Promise<CubeTexture> {
  const file = await fetch(`/worlds/${world}.bin`);
  if (!file.ok || !file.body) throw new Error(`No reflections for ${world}: ${file.status}`);
  const bytes = new Uint8Array(
    await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
  );
  const count = bytes.length / 6;
  const out = new Uint16Array(count * 4).fill(0x3c00); // opaque: one, as a half float
  // Red, green, then blue: all the high bytes and then all the low ones, each as the difference
  // from the pixel before, which is what makes the file small.
  for (let c = 0; c < 3; c++) {
    let at = c * count * 2;
    let high = 0;
    let low = 0;
    for (let i = 0; i < count; i++, at++) {
      high = (high + bytes[at]) & 255;
      low = (low + bytes[at + count]) & 255;
      out[i * 4 + c] = (high << 8) | low;
    }
  }
  // Six faces at each size, from mirror-sharp to fully rough.
  let used = 0;
  const cube = (size: number) => {
    const faces = Array.from({ length: 6 }, () => {
      const face = out.subarray(used, (used += size * size * 4));
      return new DataTexture(face, size, size, RGBAFormat, HalfFloatType);
    });
    return new CubeTexture(faces);
  };
  const t = cube(256);
  // three counts the sharpest level as one of these when it reads them, but not when it uploads
  // them, so it needs one more than there are. The last is never looked at.
  const spare = new DataTexture(new Uint16Array(64), 4, 4, RGBAFormat, HalfFloatType);
  t.mipmaps = [...[128, 64, 32, 16, 8].map(cube), new CubeTexture(Array(6).fill(spare))];
  t.type = HalfFloatType;
  t.colorSpace = LinearSRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = false;
  t.isPMREMTexture = true;
  t.needsUpdate = true;
  return t;
}

/** Lets the browser breathe between chunks of scene building. */
export const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

export function canvasTexture(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  draw(c.getContext('2d')!, width, height);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Slides the picture so what the camera looks at lands on (x, y) in device coordinates. */
export function aimAt(cam: PerspectiveCamera, w: number, h: number, x: number, y: number): void {
  cam.setViewOffset(w, h, (-x * w) / 2, (y * h) / 2, w, h);
}

/** Frees geometries, materials and any textures they hold, including shader uniforms. */
export function disposeTree(rootObj: Object3D): void {
  const seen = new Set<Material>();
  rootObj.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (seen.has(mat)) continue;
      seen.add(mat);
      for (const v of Object.values(mat)) if (v instanceof Texture) v.dispose();
      const uniforms = (mat as Material & { uniforms?: Record<string, { value: unknown }> })
        .uniforms;
      if (uniforms)
        for (const u of Object.values(uniforms)) if (u.value instanceof Texture) u.value.dispose();
      mat.dispose();
    }
    (o as Object3D & { dispose?: () => void }).dispose?.();
  });
}
