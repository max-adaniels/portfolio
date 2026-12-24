// The one enormous sheet of paper everything is drawn on, and where each drawing sits on it.
import { Color, Mesh, PlaneGeometry, ShaderMaterial, ShadowMaterial, type IUniform } from 'three';
import { CENTRE, COBALT, FAINT, INK, PAPER_GLSL, SOFT } from './ink';
import type { Pen } from './pen';

/** Sheet position of every stop on the journey: hero, principles, five projects, about, contact. */
export const STOPS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-3, 30],
  [5, 64],
  [-5, 98],
  [5, 132],
  [-5, 166],
  [5, 200],
  [0, 234],
  [0, 264],
];
export const W = 76;
const Y0 = -22;
const Y1 = 290;

export function makePaper(shared: Record<string, IUniform>): Mesh[] {
  const paper = new Mesh(
    new PlaneGeometry(W + 400, Y1 - Y0 + 400).translate(0, (Y0 + Y1) / 2, 0),
    new ShaderMaterial({
      uniforms: {
        ...shared,
        uDesk: { value: new Color('#c9d2df') },
      },
      vertexShader: /* glsl */ `varying vec2 vP; varying float vD;
        void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uPaper; uniform vec3 uDesk; uniform vec2 uFog;
        varying vec2 vP; varying float vD;
        ${PAPER_GLSL}
        void main(){
          vec3 c = paperAt(vP, uPaper);
          vec2 half_ = vec2(${(W / 2).toFixed(1)}, ${((Y1 - Y0) / 2).toFixed(1)});
          vec2 q = abs(vP - vec2(0., ${((Y0 + Y1) / 2).toFixed(1)})) - half_;
          float out_ = max(q.x, q.y); float w = fwidth(out_);
          vec3 desk = uDesk * (1. - .28 * exp(-max(out_, 0.) * 1.6)) * (1. + (vnoise(vP * vec2(.4, 9.)) - .5) * .05);
          c = mix(c, desk, smoothstep(-w, w, out_));
          c = mix(c, uPaper * 1.03, smoothstep(uFog.x * .55, uFog.y, vD));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  paper.renderOrder = -2;
  paper.frustumCulled = false;
  const shade = new Mesh(
    new PlaneGeometry(60, 60),
    new ShadowMaterial({ color: '#22345e', opacity: 0.24, depthWrite: false }),
  );
  shade.position.z = 0.004;
  shade.receiveShadow = true;
  shade.renderOrder = 0;
  return [paper, shade];
}

/** Border, zone letters and the route from one drawing to the next. */
export function drawSheet(pen: Pen, titles: string[]): void {
  const l = -W / 2 + 1.5;
  const b = Y0 + 1.5;
  const w = W - 3;
  const h = Y1 - Y0 - 3;
  pen.rect(l, b, w, h, { w: 2.4 }).rect(l - 0.7, b - 0.7, w + 1.4, h + 1.4, { w: 0.8 });
  const rows = 26;
  for (let i = 0; i < rows; i++) {
    const y = b + (h * i) / rows;
    for (const x of [l - 0.7, l + w]) if (i) pen.path([[x, y], [x + 0.7, y]], { w: 0.8 }); // prettier-ignore
    const ch = String.fromCharCode(65 + i);
    for (const x of [l - 0.35, l + w + 0.35])
      pen.text(ch, x, y + h / rows / 2 - 0.18, 0.5, { align: 'centre' });
  }
  STOPS.forEach(([x, y], i) => {
    const next = STOPS[i + 1];
    if (next) {
      const from = i === 0 ? 7.5 : i === 1 ? 6 : 8.9;
      const to = i === 0 ? 6 : 6.5;
      const y0 = y + from;
      const y1 = next[1] - to;
      const n = 28;
      const pts: [number, number][] = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const s = t * t * (3 - 2 * t);
        pts.push([x + (next[0] - x) * s, y0 + (y1 - y0) * t]);
      }
      pen.path(pts, { w: 1.6, c: COBALT, dash: CENTRE });
      pen.arrow(next[0], y1, Math.PI / 2, 0.5, { w: 1.6, c: COBALT });
      pen.arc(x, y0, 0.16, 0, Math.PI * 2, { w: 1.6, c: COBALT });
    }
    const title = titles[i - 2];
    if (title) {
      pen.text(title, x, y + 7.3, 1.15, { align: 'centre', c: FAINT });
      const half = pen.width(title, 1.15) / 2 + 0.4;
      pen.path([[x - half, y + 7], [x + half, y + 7]], { w: 1, c: FAINT }); // prettier-ignore
      pen.text(`Sheet ${i - 1} of 5. NOT TO SCALE`, x + half, y + 6.55, 0.3, {
        align: 'right',
        c: SOFT,
      });
    }
  });
  // Trim marks at the start and end of the sheet
  for (const y of [b + 2, b + h - 2]) pen.cross(0, y, 1, 1, { c: INK });
}
