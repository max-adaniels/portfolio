// Works out what each world's shiny surfaces reflect, once, on this computer, and saves it to
// public/worlds/<world>.bin for bakedReflections() in src/worlds/kit.ts.
// Run after changing a world's reflections.ts or updating three:  npx tsx scripts/bake-reflections.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { port: 0, watch: null },
  // Serve three as it is, rather than searching the whole project for things to bundle.
  optimizeDeps: { noDiscovery: true },
  logLevel: 'error',
});
await server.listen();
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=default', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
await page.goto(`${server.resolvedUrls!.local[0]}favicon.svg`);
mkdirSync('public/worlds', { recursive: true });

for (const world of ['drawing-office', 'matchday', 'save-point']) {
  const { sizes, packed } = await page.evaluate(async (id) => {
    const three = '/node_modules/three/build/three.module.js';
    const T = (await import(three)) as typeof import('three');
    const path = `/src/worlds/${id}/reflections.ts`;
    const { reflections } = await import(path);
    const renderer = new T.WebGLRenderer();
    const { texture } = new T.PMREMGenerator(renderer).fromScene(reflections(), 0.03);
    const sizes = (texture.mipmaps as { width: number }[]).map((m) => m.width);
    // three can only read back the sharpest level, so ask WebGL for the rest.
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const { __webglTexture } = renderer.properties.get(texture) as { __webglTexture: WebGLTexture };
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, gl.createFramebuffer());
    const data: number[] = [];
    sizes.forEach((size, level) => {
      // three looks up a loaded cube mirrored left to right: swap the X faces, flip every row.
      for (const face of [1, 0, 2, 3, 4, 5]) {
        const side = gl.TEXTURE_CUBE_MAP_POSITIVE_X + face;
        gl.framebufferTexture2D(
          gl.READ_FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          side,
          __webglTexture,
          level,
        );
        const px = new Float32Array(size * size * 4);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, px);
        for (let y = 0; y < size; y++)
          for (let x = size - 1; x >= 0; x--)
            for (let c = 0; c < 3; c++)
              // The last three bits are too fine to see, and cost most of the file size.
              data.push((T.DataUtils.toHalfFloat(px[(y * size + x) * 4 + c]) + 4) & 0xfff8);
      }
    });
    if (gl.getError()) throw new Error('Could not read the reflections back');
    renderer.dispose();
    // As one string: a list of 1.5 million numbers takes Playwright half a minute to hand over.
    const packed = await new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done((reader.result as string).split(',')[1]);
      reader.readAsDataURL(new Blob([new Uint16Array(data)]));
    });
    return { sizes, packed };
  }, world);
  const data = new Uint16Array(new Uint8Array(Buffer.from(packed, 'base64')).buffer);
  if (`${sizes}` !== '256,128,64,32,16,8') throw new Error(`three changed its levels: ${sizes}`);
  if (!data.some(Boolean)) throw new Error(`${world}: nothing but black`);

  // Red, green, then blue: all the high bytes and then all the low ones, each as the difference
  // from the pixel before, which is what makes the file small.
  const count = data.length / 3;
  const bytes = new Uint8Array(count * 6);
  for (let c = 0; c < 3; c++)
    for (let half = 0; half < 2; half++) {
      let before = 0;
      for (let i = 0; i < count; i++) {
        const v = (data[i * 3 + c] >> (half ? 0 : 8)) & 255;
        bytes[(c * 2 + half) * count + i] = v - before;
        before = v;
      }
    }
  const file = gzipSync(bytes, { level: 9 });
  writeFileSync(`public/worlds/${world}.bin`, file);
  console.log(`${world}: ${(file.length / 1024).toFixed(0)} KB`);
}
await browser.close();
await server.close();
