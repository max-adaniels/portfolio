// The room's pixel-art language: a tiny bitmap font, sprites, and screens that show them.
import {
  CanvasTexture,
  Mesh,
  NearestFilter,
  ShaderMaterial,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three';

// Three pixels wide, five tall. Each digit is one row in octal: 7 is all three pixels lit.
const GLYPHS: Record<string, string> = {
  A: '25755',
  B: '65656',
  C: '34443',
  D: '65556',
  E: '74647',
  F: '74644',
  G: '34553',
  H: '55755',
  I: '72227',
  J: '11152',
  K: '55655',
  L: '44447',
  M: '57755',
  N: '65555',
  O: '75557',
  P: '65644',
  Q: '25573',
  R: '65655',
  S: '34216',
  T: '72222',
  U: '55557',
  V: '55552',
  W: '55775',
  X: '55255',
  Y: '55222',
  Z: '71247',
  0: '75557',
  1: '26227',
  2: '61247',
  3: '61216',
  4: '55711',
  5: '74616',
  6: '34757',
  7: '71222',
  8: '75757',
  9: '75716',
  '.': '00002',
  ',': '00024',
  '!': '22202',
  '?': '61202',
  ':': '02020',
  '-': '00700',
  '+': '02720',
  '/': '11244',
  '%': '51245',
  "'": '22000',
  '>': '42124',
  ' ': '00000',
};

/** Lettering as rows of lit and unlit pixels. */
export function textRows(str: string): boolean[][] {
  const chars = [...str.toUpperCase()].map((c) => GLYPHS[c] ?? GLYPHS['?']);
  return [0, 1, 2, 3, 4].map((r) =>
    chars.flatMap((g, i) => {
      const bits = Number(g[r]);
      const cells = [4, 2, 1].map((b) => (bits & b) !== 0);
      return i < chars.length - 1 ? [...cells, false] : cells;
    }),
  );
}

export const textWidth = (str: string, s = 1) => (str.length * 4 - 1) * s;

export function drawText(
  g: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  colour: string,
  s = 1,
  align: 'left' | 'centre' | 'right' = 'left',
): void {
  const w = textWidth(str, s);
  const x0 = Math.round(align === 'left' ? x : align === 'centre' ? x - w / 2 : x - w);
  g.fillStyle = colour;
  textRows(str).forEach((row, ry) =>
    row.forEach((on, rx) => {
      if (on) g.fillRect(x0 + rx * s, y + ry * s, s, s);
    }),
  );
}

/** Paints a sprite from rows of single-letter colours. A space or dot is see-through. */
export function sprite(
  g: CanvasRenderingContext2D,
  rows: readonly string[],
  pal: Record<string, string>,
  x: number,
  y: number,
): void {
  rows.forEach((row, ry) => {
    for (let i = 0; i < row.length; i++) {
      const c = pal[row[i]];
      if (!c) continue;
      g.fillStyle = c;
      g.fillRect(Math.round(x) + i, Math.round(y) + ry, 1, 1);
    }
  });
}

export interface Screen {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** Call after drawing. */
  push: () => void;
}

/** A small lit display: a low-resolution canvas behind a visible pixel grid. */
export function screen(geo: BufferGeometry, w: number, h: number, gain = 1.4, grid = 0.35): Screen {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = NearestFilter;
  tex.minFilter = NearestFilter;
  tex.generateMipmaps = false;
  const mat = new ShaderMaterial({
    uniforms: {
      map: { value: tex },
      uRes: { value: [w, h] },
      uGain: { value: gain },
      uGrid: { value: grid },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.);
        vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec2 uRes; uniform float uGain, uGrid;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        // Sharp pixels up close, smooth edges at any size.
        vec2 p = vUv * uRes, w = clamp(fwidth(p), 1e-4, 1.);
        vec2 i = floor(p - .5), f = clamp((fract(p - .5) - .5) / w + .5, 0., 1.);
        vec3 a = mix(
          mix(texture2D(map, (i + .5) / uRes).rgb, texture2D(map, (i + vec2(1.5, .5)) / uRes).rgb, f.x),
          mix(texture2D(map, (i + vec2(.5, 1.5)) / uRes).rgb, texture2D(map, (i + 1.5) / uRes).rgb, f.x), f.y);
        vec2 e = abs(fract(p) - .5) * 2.;
        float cell = 1. - uGrid * smoothstep(.62, 1., max(e.x, e.y)) * (1. - smoothstep(.2, .6, max(w.x, w.y)));
        vec2 m = vUv - .5;
        float vig = 1. - dot(m, m) * .5;
        float fres = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.);
        gl_FragColor = vec4(a * uGain * cell * vig + vec3(.05, .06, .06) * fres, 1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { g, w, h, mesh, push: () => void (tex.needsUpdate = true) };
}
