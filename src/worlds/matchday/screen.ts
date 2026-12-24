// The big screen behind the goal: 576 turning panels, each with the old design on one face and
// the new one on the other. It doubles as the scoreboard. Two smaller screens fill the corners.
import {
  BoxGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type CanvasTexture,
} from 'three';
import { canvasTexture, rng } from '../kit';
import { FINISH, heavy, light, shader, Spring, type Shared, merge } from './common';

const COLS = 32;
const ROWS = 18;
export const SCREEN = { x: 0, y: 24.5, z: -84, w: 38, h: 38 * (ROWS / COLS) };

export interface Board {
  /** Small line, huge line, small line. */
  top?: string;
  main: string;
  sub?: string;
  /** Solid kit-colour background: for goals. */
  loud?: boolean;
}

/** A tired site from 2012 or so: tiled background, sidebars, everything shouting. */
function oldDesign(g: CanvasRenderingContext2D, w: number, h: number): void {
  const r = rng(12);
  g.fillStyle = '#8f8a6d';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(70,64,40,.5)';
  for (let x = 0; x < w; x += 26)
    for (let y = 0; y < h; y += 26) {
      g.beginPath();
      g.arc(x + ((y / 26) % 2) * 13, y, 7, 0, 7);
      g.fill();
    }
  const L = w * 0.13;
  const W = w * 0.74;
  g.fillStyle = '#cfc9b2';
  g.fillRect(L, 0, W, h);
  const bar = g.createLinearGradient(0, 0, 0, 92);
  bar.addColorStop(0, '#9a86a8');
  bar.addColorStop(0.5, '#6d4f82');
  bar.addColorStop(1, '#4c335e');
  g.fillStyle = bar;
  g.fillRect(L, 0, W, 92);
  g.fillStyle = '#e8d98a';
  g.font = 'italic 700 46px Georgia, serif';
  g.fillText('Welcome!!', L + 28, 60);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#5f7a4a' : '#77905c';
    g.fillRect(L + (i * W) / 8, 92, W / 8 - 3, 34);
    g.fillStyle = '#e6e6cf';
    g.fillRect(L + (i * W) / 8 + 12, 105, W / 8 - 32, 7);
  }
  const lines = (x: number, y: number, ww: number, n: number, c: string) => {
    g.fillStyle = c;
    for (let i = 0; i < n; i++) g.fillRect(x, y + i * 13, ww * (0.55 + r() * 0.45), 5);
  };
  // Two sidebars of boxes, and a middle column fighting for room.
  for (let i = 0; i < 4; i++) {
    for (const x of [L + 10, L + W - 158]) {
      g.fillStyle = '#b8b094';
      g.fillRect(x, 138 + i * 108, 148, 98);
      g.fillStyle = ['#8a4b4b', '#4b678a', '#6d4f82', '#7a7238'][(i + (x > L + 20 ? 1 : 0)) % 4];
      g.fillRect(x, 138 + i * 108, 148, 22);
      lines(x + 8, 170 + i * 108, 130, 5, '#6b6654');
    }
  }
  const mx = L + 172;
  const mw = W - 344;
  g.fillStyle = '#7c9c98';
  g.fillRect(mx, 138, mw, 150);
  g.fillStyle = '#9db7a4';
  g.beginPath();
  g.ellipse(mx + mw * 0.35, 250, 90, 46, 0, 0, 7);
  g.fill();
  g.fillStyle = '#5d7770';
  g.beginPath();
  g.ellipse(mx + mw * 0.7, 262, 60, 30, 0.2, 0, 7);
  g.fill();
  lines(mx, 304, mw, 9, '#5d594a');
  g.fillStyle = '#b05a4a';
  g.fillRect(mx, 432, mw, 26);
  lines(mx, 470, mw * 0.46, 7, '#5d594a');
  lines(mx + mw * 0.52, 470, mw * 0.46, 7, '#5d594a');
  // The starburst every old site had.
  g.save();
  g.translate(L + W - 190, 150);
  g.rotate(0.2);
  g.fillStyle = '#c9a63a';
  g.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const q = i % 2 ? 44 : 60;
    g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  g.fill();
  g.fillStyle = '#8d2f28';
  g.font = '700 25px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('NEW!', 0, 9);
  g.restore();
}

/** The calm one: one thing to read, one thing to press, one picture. */
function newDesign(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f3e9de';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#3b2a20';
  g.fillRect(60, 42, 150, 13);
  g.globalAlpha = 0.45;
  for (const x of [330, 410]) g.fillRect(x, 45, 52, 7);
  g.globalAlpha = 1;
  g.font = '500 92px Georgia, serif';
  ['Come in.', 'Sit down.', 'Breathe.'].forEach((t, i) => g.fillText(t, 56, 196 + i * 92));
  g.fillStyle = '#a08d7c';
  g.fillRect(60, 418, 330, 9);
  g.fillRect(60, 438, 270, 9);
  const pill = (x: number, ww: number, fill: boolean) => {
    g.beginPath();
    g.roundRect(x, 476, ww, 54, 27);
    g.fillStyle = '#8a5633';
    g.strokeStyle = '#a08d7c';
    g.lineWidth = 2;
    if (fill) g.fill();
    else g.stroke();
    g.fillStyle = fill ? '#f3e9de' : '#3b2a20';
    g.fillRect(x + 38, 499, ww - 76, 8);
  };
  pill(60, 178, true);
  pill(254, 160, false);
  // A warm evening, drawn in four shapes.
  const px = w * 0.52;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f2c491');
  sky.addColorStop(0.55, '#eda073');
  sky.addColorStop(1, '#a45a3d');
  g.fillStyle = sky;
  g.fillRect(px, 0, w - px, h);
  g.fillStyle = '#fbe3bd';
  g.beginPath();
  g.arc(px + (w - px) * 0.56, h * 0.42, 86, 0, 7);
  g.fill();
  g.fillStyle = '#7c4a34';
  g.beginPath();
  g.moveTo(px, h);
  g.lineTo(px, h * 0.74);
  g.bezierCurveTo(px + 160, h * 0.6, px + 260, h * 0.82, w, h * 0.66);
  g.lineTo(w, h);
  g.fill();
  g.strokeStyle = '#4a2c20';
  g.lineCap = 'round';
  const palm = (x: number, y: number, s: number) => {
    g.lineWidth = 11 * s;
    g.beginPath();
    g.moveTo(x, h);
    g.quadraticCurveTo(x + 18 * s, (h + y) / 2, x, y);
    g.stroke();
    g.lineWidth = 7 * s;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.cos(a) * 70 * s,
        y + Math.sin(a) * 78 * s,
        x + Math.cos(a) * 124 * s,
        y + Math.sin(a) * 48 * s + 34 * s,
      );
      g.stroke();
    }
  };
  palm(px + 96, h * 0.34, 1);
  palm(w - 74, h * 0.5, 0.75);
}

export function buildScreens(shared: Shared) {
  const group = new Group();
  const old = canvasTexture(1024, 576, oldDesign);
  const fresh = canvasTexture(1024, 576, newDesign);
  const board = canvasTexture(1024, 576, () => {});
  const context = (board.image as HTMLCanvasElement).getContext('2d')!;
  for (const t of [old, fresh, board] as CanvasTexture[]) t.anisotropy = 8;

  const wipe = new Spring(0, 0, 60, 9);
  const uWipe = { value: 0 };
  const uBoard = { value: 1 };
  const uFlip = { value: 0 };
  const cell = SCREEN.w / COLS;
  const box = new BoxGeometry(cell * 0.985, cell * 0.985, 0.34);
  const mat = shader(
    shared,
    {
      uOld: { value: old },
      uNew: { value: fresh },
      uMsg: { value: board },
      uWipe,
      uBoard,
      uFlip,
    },
    /* glsl */ `attribute vec3 aCell; uniform float uWipe, uFlip, uBoard;
    varying vec2 vUv, vPix; varying float vFace, vShade, vD, vTurn;
    void main(){
      float at = (aCell.x + .5) / ${COLS}.;
      float w = clamp((uWipe * 1.16 - at - .02 + (aCell.z - .5) * .035) * 11., 0., 1.);
      w = w * w * (3. - 2. * w);
      // Goal and VAR messages arrive with a quick Mexican wave through the panels.
      float f = clamp(uFlip * 2.2 - at * .9 - (aCell.y / ${ROWS}.) * .3, 0., 1.);
      f = f * f * (3. - 2. * f);
      float a = PI * w * (1. - uBoard) + PI * 2. * f;
      vec3 p = position; float c = cos(a), s = sin(a);
      p.xz = mat2(c, -s, s, c) * p.xz;
      vec3 n = normal; n.xz = mat2(c, -s, s, c) * n.xz;
      vTurn = abs(s); vFace = normal.z; vShade = .55 + .45 * abs(n.z);
      vUv = (aCell.xy + uv) / vec2(${COLS}., ${ROWS}.); vPix = uv;
      vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.); vD = distance(cameraPosition, wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
    /* glsl */ `uniform sampler2D uOld, uNew, uMsg; uniform float uBoard, uFlip; varying vec2 vUv, vPix; varying float vFace, vShade, vD, vTurn;
    void main(){
      if (abs(vFace) < .5) { gl_FragColor = vec4(uKitA * .5 * lampSum() * smoothstep(.02, .2, vTurn) + .004, 1.); ${FINISH} return; }
      float cut = 1. - uSignal, row = floor(vUv.y * 60.);
      vec2 uv = vUv + vec2((h11(row + floor(uTime * 20.)) - .5) * .12 * cut * step(.5, h11(row * 3.1 + floor(uTime * 9.))), 0.);
      vec3 d = vFace > 0. ? texture2D(uOld, uv).rgb * .5 : texture2D(uNew, uv).rgb * .72;
      vec3 c = mix(d, texture2D(uMsg, uv).rgb * .85, step(.5, uBoard));
      float snow = h21(floor(vUv * vec2(192., 108.)) + floor(uTime * 24.));
      c = mix(c, vec3(snow * .16), smoothstep(.15, .6, cut)) * mix(1., .04, smoothstep(.75, 1., cut));
      vec2 q = fract(vPix * 8.);
      float dots = smoothstep(.62, .25, length(q - .5));
      c *= mix(1., dots * 1.9, smoothstep(75., 30., vD));
      c *= smoothstep(.0, .015, min(min(vPix.x, 1. - vPix.x), min(vPix.y, 1. - vPix.y))) * .25 + .75;
      gl_FragColor = vec4(c * vShade * smoothstep(.02, .4, lampSum()), 1.);
      ${FINISH}
    }`,
  );
  const panels = new InstancedMesh(box, mat, COLS * ROWS);
  const cells = new Float32Array(COLS * ROWS * 3);
  const r = rng(9);
  const m = new Matrix4();
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    m.setPosition((x - (COLS - 1) / 2) * cell, (y - (ROWS - 1) / 2) * cell, 0);
    panels.setMatrixAt(i, m);
    cells.set([x, y, r()], i * 3);
  }
  box.setAttribute('aCell', new InstancedBufferAttribute(cells, 3));
  panels.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
  panels.frustumCulled = false;
  group.add(panels);

  // Corner screens repeat the message board and lose signal with it.
  const small = new PlaneGeometry(15, 15 * (9 / 16));
  const smallMat = shader(
    shared,
    { uMsg: { value: board } },
    /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    /* glsl */ `uniform sampler2D uMsg; varying vec2 vUv;
    void main(){
      float cut = 1. - uSignal, row = floor(vUv.y * 40.);
      vec2 uv = vUv + vec2((h11(row + floor(uTime * 20.)) - .5) * .2 * cut, 0.);
      vec3 c = texture2D(uMsg, uv).rgb * .85;
      float snow = h21(floor(vUv * vec2(120., 68.)) + floor(uTime * 24.));
      c = mix(c, vec3(snow * .3), smoothstep(.15, .5, cut)) * mix(1., .05, smoothstep(.8, 1., cut));
      gl_FragColor = vec4(c * smoothstep(.02, .4, lampSum()), 1.); ${FINISH}
    }`,
  );
  const frames = [
    new BoxGeometry(SCREEN.w + 1.4, SCREEN.h + 1.4, 1).translate(
      SCREEN.x,
      SCREEN.y,
      SCREEN.z - 0.9,
    ),
  ];
  for (const s of [-1, 1]) {
    const c = new Mesh(small, smallMat);
    c.position.set(s * 40, 21, -80);
    c.rotation.y = -s * 0.5;
    c.updateMatrix();
    group.add(c);
    frames.push(new BoxGeometry(15.8, 9.3, 0.8).translate(0, 0, -0.5).applyMatrix4(c.matrix));
    frames.push(new BoxGeometry(0.8, 18, 0.8).translate(s * 40, 9, -80.8));
    for (const x of [6, 15]) frames.push(new BoxGeometry(1.1, 16, 1.1).translate(s * x, 7, -85));
  }
  group.add(
    new Mesh(
      merge(frames),
      new MeshStandardMaterial({ color: '#15191c', roughness: 0.6, metalness: 0.4 }),
    ),
  );

  let shown = '';
  const flip = new Spring(0, 0, 14, 7.4);
  return {
    group,
    wipe,
    /** 1 shows the message board, 0 shows the before-and-after. */
    mode(messageBoard: boolean) {
      uBoard.value = messageBoard ? 1 : 0;
    },
    show(b: Board, kitA: string, kitB: string, turn = false) {
      const key = JSON.stringify(b) + kitA;
      if (key === shown) return;
      shown = key;
      const g = context;
      const { width: w, height: h } = g.canvas;
      g.fillStyle = b.loud ? kitA : '#080b0d';
      g.fillRect(0, 0, w, h);
      g.save();
      g.globalAlpha = b.loud ? 0.22 : 0.07;
      g.fillStyle = '#fff';
      for (let i = -6; i < 18; i += 2) {
        g.beginPath();
        g.moveTo(i * 90, h);
        g.lineTo(i * 90 + 90, h);
        g.lineTo(i * 90 + 290, 0);
        g.lineTo(i * 90 + 200, 0);
        g.fill();
      }
      g.restore();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      let px = 320;
      g.font = heavy(px);
      px = Math.min(px, (px * 900) / g.measureText(b.main).width);
      g.font = heavy(px);
      g.fillText(b.main, w / 2, h * 0.53);
      g.font = light(64);
      if (b.top) g.fillText(b.top, w / 2, 82);
      g.fillStyle = kitB;
      if (b.sub) g.fillText(b.sub, w / 2, h - 72);
      if (!b.loud) {
        g.fillStyle = kitA;
        g.fillRect(0, h - 18, w, 18);
      }
      board.needsUpdate = true;
      if (turn) {
        flip.x = 0;
        flip.v = 0;
        flip.target = 1;
      }
    },
    step(dt: number) {
      uWipe.value = wipe.step(dt);
      if (flip.target === 1 && Math.abs(flip.x - 1) < 0.002 && Math.abs(flip.v) < 0.01) flip.set(0);
      uFlip.value = Math.min(1, flip.step(dt));
    },
    dispose() {
      old.dispose();
      fresh.dispose();
      board.dispose();
    },
  };
}
