// Turns the render into a photograph of something small: soft contact shadows, a shallow lens,
// glow, and the pixel dissolve that plays while the camera travels between stations.
import {
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const DEPTH = /* glsl */ `
uniform sampler2D tDepth; uniform mat4 uInv; uniform vec2 uPx;
// Half-size passes land on pixel corners; nudging to a centre stops rows flickering between depths.
vec3 viewPos(vec2 uv){
  vec4 p = uInv * vec4(vec3(uv, texture2D(tDepth, uv + uPx * .25).x) * 2. - 1., 1.);
  return p.xyz / p.w;
}`;

const COC = /* glsl */ `
uniform float uFocus, uAperture;
float coc(float dist){ return clamp(uAperture * (dist - uFocus) / max(dist, .05), -1., 1.); }`;

export interface Lens {
  /** Distance to the sharp plane, in metres. */
  focus: number;
  aperture: number;
  exposure: number;
  /** 0 none, 1 fully dissolved into pixels. */
  dissolve: number;
}

export class Post {
  readonly lens: Lens = { focus: 5, aperture: 1, exposure: 1, dissolve: 0 };
  private main: WebGLRenderTarget;
  private half: WebGLRenderTarget;
  private raw: WebGLRenderTarget;
  private blur: WebGLRenderTarget;
  private ao: WebGLRenderTarget;
  private glow: WebGLRenderTarget[];
  private quad: Mesh<PlaneGeometry, ShaderMaterial>;
  private scene = new Scene();
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mats: Record<
    'ao' | 'down' | 'bokeh' | 'fill' | 'bright' | 'gauss' | 'final',
    ShaderMaterial
  >;
  private px = 1;

  constructor(
    private renderer: WebGLRenderer,
    private high: boolean,
  ) {
    const rt = (depth = false, samples = 0) =>
      new WebGLRenderTarget(4, 4, {
        type: HalfFloatType,
        depthBuffer: depth,
        samples,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        generateMipmaps: false,
      });
    this.main = rt(true, 2);
    this.main.depthTexture = new DepthTexture(4, 4);
    this.half = rt();
    this.raw = rt();
    this.blur = rt();
    this.ao = rt();
    this.glow = [rt(), rt(), rt(), rt()];

    const make = (frag: string, uniforms: Record<string, unknown>) =>
      new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: frag,
        uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    const depth = { tDepth: this.main.depthTexture, uInv: null };
    this.mats = {
      ao: make(
        `${DEPTH} varying vec2 vUv; uniform float uRad, uScale;
        void main(){
          vec3 p = viewPos(vUv);
          vec3 l = viewPos(vUv - vec2(uPx.x, 0.)), r = viewPos(vUv + vec2(uPx.x, 0.));
          vec3 d = viewPos(vUv - vec2(0., uPx.y)), u = viewPos(vUv + vec2(0., uPx.y));
          vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p;
          vec3 dy = abs(d.z - p.z) < abs(u.z - p.z) ? p - d : u - p;
          vec3 n = normalize(cross(dx, dy));
          vec2 c = mod(floor(gl_FragCoord.xy), 4.);
          float turn = (c.x + c.y * 4. + 1.) * 2.399, occ = 0.;
          float reach = min(uRad * uScale / -p.z, .12);
          for (int i = 0; i < 11; i++) {
            float a = turn + float(i) * 2.399, q = sqrt((float(i) + .6) / 11.);
            vec3 v = viewPos(vUv + vec2(cos(a) * uPx.x / uPx.y, sin(a)) * reach * q) - p;
            float dd = dot(v, v);
            occ += max(0., dot(v, n) / sqrt(dd + 1e-6) - .12) * max(0., 1. - dd / (uRad * uRad * 2.2));
          }
          gl_FragColor = vec4(-p.z > 45. ? 1. : pow(clamp(1. - occ * .2, 0., 1.), 1.5));
        }`,
        { ...depth, uPx: new Vector2(), uRad: 0.1, uScale: 1 },
      ),
      down: make(
        `${DEPTH} ${COC} varying vec2 vUv; uniform sampler2D tMain, tAO; uniform float uAO;
        void main(){
          vec3 c = min(texture2D(tMain, vUv).rgb, vec3(24.));
          float ao = .25 * (texture2D(tAO, vUv + uPx * vec2(1., 1.)).r + texture2D(tAO, vUv + uPx * vec2(-1., 1.)).r
            + texture2D(tAO, vUv + uPx * vec2(1., -1.)).r + texture2D(tAO, vUv - uPx).r);
          gl_FragColor = vec4(max(c, 0.) * mix(1., ao, uAO), coc(-viewPos(vUv).z));
        }`,
        {
          ...depth,
          tMain: this.main.texture,
          tAO: this.ao.texture,
          uPx: new Vector2(),
          uAO: high ? 1 : 0,
          uFocus: 5,
          uAperture: 1,
        },
      ),
      bokeh: make(
        `varying vec2 vUv; uniform sampler2D tHalf; uniform vec2 uPx; uniform float uMax;
        void main(){
          vec4 c = texture2D(tHalf, vUv);
          vec3 sum = c.rgb; float total = 1., cr = abs(c.a) * uMax, near = 0.;
          for (int i = 1; i <= TAPS; i++) {
            float r = sqrt(float(i) / float(TAPS)) * uMax, a = float(i) * 2.39996;
            vec4 s = texture2D(tHalf, vUv + vec2(cos(a), sin(a)) * r * uPx);
            float sr = abs(s.a) * uMax;
            if (s.a > c.a) sr = min(sr, cr * 2.);
            float w = smoothstep(r - 1.2, r + 1.2, sr);
            sum += mix(sum / total, s.rgb, w); total += 1.;
            near += w * step(s.a, -.02);
          }
          gl_FragColor = vec4(sum / total, max(abs(c.a), min(1., near / float(TAPS) * 2.5)));
        }`,
        { tHalf: this.half.texture, uPx: new Vector2(), uMax: 10 },
      ),
      // Closes the gaps between lens samples, so small lights blur to discs and not to dots.
      fill: make(
        `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; void main(){
          vec4 c = texture2D(tSrc, vUv); vec2 r = uPx * 1.7 * smoothstep(.05, .4, c.a); vec4 s = c * 2.;
          s += texture2D(tSrc, vUv + r * vec2(1., .4)) + texture2D(tSrc, vUv + r * vec2(-.4, 1.));
          s += texture2D(tSrc, vUv + r * vec2(-1., -.4)) + texture2D(tSrc, vUv + r * vec2(.4, -1.));
          gl_FragColor = vec4(s.rgb / 6., c.a); }`,
        { tSrc: this.raw.texture, uPx: new Vector2() },
      ),
      bright: make(
        `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx;
        void main(){
          vec3 c = .25 * (texture2D(tSrc, vUv + uPx).rgb + texture2D(tSrc, vUv - uPx).rgb
            + texture2D(tSrc, vUv + uPx * vec2(1., -1.)).rgb + texture2D(tSrc, vUv + uPx * vec2(-1., 1.)).rgb);
          float l = max(c.r, max(c.g, c.b));
          gl_FragColor = vec4(c * max(0., l - .85) / max(l, 1e-4), 1.);
        }`,
        { tSrc: this.blur.texture, uPx: new Vector2() },
      ),
      gauss: make(
        `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uDir;
        void main(){
          vec3 c = texture2D(tSrc, vUv).rgb * .227;
          c += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316;
          c += (texture2D(tSrc, vUv + uDir * 3.231).rgb + texture2D(tSrc, vUv - uDir * 3.231).rgb) * .0703;
          gl_FragColor = vec4(c, 1.);
        }`,
        { tSrc: null, uDir: new Vector2() },
      ),
      final: make(
        `varying vec2 vUv; uniform sampler2D tMain, tBlur, tAO, tG1, tG2;
        uniform vec2 uRes, uAOPx; uniform float uAO, uExposure, uDissolve, uPxl;
        float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
        float bayer4(vec2 a){ return bayer2(.5 * a) * .25 + bayer2(a); }
        vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
        void main(){
          vec2 uv = vUv, cell = vec2(0.);
          float size = 1.;
          if (uDissolve > .02) {
            size = max(1., floor(uPxl * (1. + 6. * uDissolve)));
            cell = floor(gl_FragCoord.xy / size);
            uv = (cell + .5) * size / uRes;
          }
          vec4 b = texture2D(tBlur, uv);
          vec3 c = min(texture2D(tMain, uv).rgb, vec3(24.));
          float ao = .25 * (texture2D(tAO, uv + uAOPx).r + texture2D(tAO, uv - uAOPx).r
            + texture2D(tAO, uv + uAOPx * vec2(1., -1.)).r + texture2D(tAO, uv + uAOPx * vec2(-1., 1.)).r);
          c = mix(max(c, 0.) * mix(1., ao, uAO), b.rgb, smoothstep(.04, .22, b.a));
          c += texture2D(tG1, uv).rgb * .38 + texture2D(tG2, uv).rgb * .42;
          c *= uExposure;
          vec2 m = (vUv - .5) * vec2(1., .9);
          c *= 1. - dot(m, m) * .75;
          c = film(c * .82);
          // Cool ink in the shadows, a touch of lamp in the highlights.
          float l = dot(c, vec3(.3, .59, .11));
          c = mix(c, c * vec3(.86, 1.02, 1.06), (1. - smoothstep(0., .35, l)) * .7);
          c = mix(c, c * vec3(1.03, 1., .95), smoothstep(.4, 1., l));
          c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .9);
          c = enc(c);
          if (uDissolve > .02) {
            float d = bayer4(cell) - .47;
            vec3 q = floor(c * 9. + .5 + d) / 9.;
            c = mix(c, q, smoothstep(.02, .3, uDissolve));
          }
          float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
          gl_FragColor = vec4(c + (n - .5) / 170., 1.);
        }`,
        {
          tMain: this.main.texture,
          tBlur: this.blur.texture,
          tAO: this.ao.texture,
          tG1: this.glow[0].texture,
          tG2: this.glow[2].texture,
          uRes: new Vector2(),
          uAOPx: new Vector2(),
          uAO: high ? 1 : 0,
          uExposure: 1,
          uDissolve: 0,
          uPxl: 1,
        },
      ),
    };
    this.mats.bokeh.defines = { TAPS: high ? 18 : 12 };
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.mats.final);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  resize(w: number, h: number): void {
    // Past 1.5 the lens blur hides the difference and a laptop feels the cost.
    const ratio = Math.min(this.renderer.getPixelRatio(), 1.5);
    const W = Math.max(8, Math.round(w * ratio));
    const H = Math.max(8, Math.round(h * ratio));
    this.main.setSize(W, H);
    const set = (t: WebGLRenderTarget, d: number) =>
      t.setSize(Math.max(2, Math.ceil(W / d)), Math.max(2, Math.ceil(H / d)));
    set(this.half, 2);
    set(this.raw, 2);
    set(this.blur, 2);
    set(this.ao, 2);
    this.glow.forEach((t, i) => set(t, i < 2 ? 4 : 16));
    const m = this.mats;
    m.ao.uniforms.uPx.value.set(2 / W, 2 / H);
    m.down.uniforms.uPx.value.set(2 / W, 2 / H);
    m.bokeh.uniforms.uPx.value.set(2 / W, 2 / H);
    m.bokeh.uniforms.uMax.value = Math.max(5, H / 95);
    m.fill.uniforms.uPx.value.set(2 / W, 2 / H);
    m.bright.uniforms.uPx.value.set(2 / W, 2 / H);
    m.final.uniforms.uAOPx.value.set(2 / W, 2 / H);
    m.final.uniforms.uRes.value.copy(
      this.renderer.getDrawingBufferSize(new Vector2()).max(new Vector2(1, 1)),
    );
    this.px = this.renderer.getPixelRatio();
  }

  private pass(mat: ShaderMaterial, to: WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.cam);
  }

  private gauss(from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number): void {
    const u = this.mats.gauss.uniforms;
    u.tSrc.value = from.texture;
    u.uDir.value.set(x / to.width, y / to.height);
    this.pass(this.mats.gauss, to);
  }

  render(scene: Scene, camera: PerspectiveCamera): void {
    const { renderer: r, mats: m, lens } = this;
    r.setRenderTarget(this.main);
    r.render(scene, camera as Camera);
    m.ao.uniforms.uInv.value = camera.projectionMatrixInverse;
    m.down.uniforms.uInv.value = camera.projectionMatrixInverse;
    m.ao.uniforms.uRad.value = Math.min(0.16, Math.max(0.025, lens.focus * 0.045));
    m.ao.uniforms.uScale.value = camera.projectionMatrix.elements[5] * 0.5;
    m.down.uniforms.uFocus.value = lens.focus;
    m.down.uniforms.uAperture.value = lens.aperture;
    if (this.high) this.pass(m.ao, this.ao);
    this.pass(m.down, this.half);
    this.pass(m.bokeh, this.raw);
    this.pass(m.fill, this.blur);
    const g = this.glow;
    this.pass(m.bright, g[1]);
    this.gauss(g[1], g[0], 1, 0);
    this.gauss(g[0], g[1], 0, 1);
    this.gauss(g[1], g[0], 1.6, 0);
    this.gauss(g[0], g[3], 1, 0);
    this.gauss(g[3], g[2], 0, 1);
    this.gauss(g[2], g[3], 1.8, 0);
    this.gauss(g[3], g[2], 0, 1.8);
    m.final.uniforms.uExposure.value = lens.exposure;
    m.final.uniforms.uDissolve.value = lens.dissolve;
    m.final.uniforms.uPxl.value = 2 * this.px;
    this.pass(m.final, null);
  }

  dispose(): void {
    this.main.depthTexture?.dispose();
    for (const t of [this.main, this.half, this.raw, this.blur, this.ao, ...this.glow]) t.dispose();
    Object.values(this.mats).forEach((mat) => mat.dispose());
    this.quad.geometry.dispose();
  }
}
