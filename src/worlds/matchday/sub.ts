// Wishwreath: a secret substitution. A wrapped present waits on the grass while the board goes up.
// The family reads "BOUGHT". Walk round to the other end and the same board is blank.
import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  PointLight,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from '../kit';
import { FINISH, heavy, pitchGraphic, shader, Spring, type Shared, merge } from './common';

export const SUB = new Vector3(23.5, 0, 1.5);
const BW = 3.7;
const BH = 1.75;

export function buildSub(shared: Shared, high: boolean) {
  const group = new Group();
  group.position.copy(SUB);

  // ---- The present ----
  const present = new Group();
  present.position.set(0, 0, 0);
  group.add(present);
  const S = 1.7;
  const paper = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#b3121f';
    g.fillRect(0, 0, w, h);
    // Little pennants and stars, drawn by hand rather than bought.
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 6; x++) {
        const cx = (x + (y % 2 ? 0.75 : 0.25)) * (w / 6);
        const cy = (y + 0.5) * (h / 6);
        g.save();
        g.translate(cx, cy);
        g.rotate(((x * 7 + y * 3) % 5) * 0.12 - 0.24);
        if ((x + y) % 2) {
          g.fillStyle = '#f7e8d4';
          g.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
            const q = i % 2 ? 7 : 17;
            g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
          }
          g.fill();
        } else {
          g.strokeStyle = '#f7e8d4';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(-14, 18);
          g.lineTo(-14, -18);
          g.stroke();
          g.fillStyle = '#ffc64a';
          g.beginPath();
          g.moveTo(-13, -18);
          g.lineTo(18, -8);
          g.lineTo(-13, 3);
          g.fill();
        }
        g.restore();
      }
  });
  paper.anisotropy = 8;
  const wrap = new MeshStandardMaterial({ map: paper, roughness: 0.3 });
  const silk = new MeshStandardMaterial({
    side: DoubleSide,
    color: '#e2a233',
    roughness: 0.28,
    metalness: 0.35,
  });
  const base = new Mesh(
    new RoundedBoxGeometry(S, S * 0.8, S, 5, 0.05).translate(0, S * 0.4, 0),
    wrap,
  );
  const lid = new Group();
  lid.position.y = S * 0.8;
  lid.add(
    new Mesh(
      new RoundedBoxGeometry(S * 1.07, S * 0.24, S * 1.07, 5, 0.05).translate(0, S * 0.05, 0),
      wrap,
    ),
  );
  const T = 0.3;
  const band = (h: number, y: number, w: number): BufferGeometry[] => [
    new RoundedBoxGeometry(T, h, w, 3, 0.015).translate(0, y, 0),
    new RoundedBoxGeometry(w, h, T, 3, 0.015).translate(0, y, 0),
  ];
  present.add(base, new Mesh(merge(band(S * 0.8, S * 0.4, S * 1.022)), silk), lid);
  // The bow: loops of flat ribbon, wide in the middle and pinched at the knot.
  const strip = (pts: [number, number][], wide: number, closed = true) => {
    const curve = new CatmullRomCurve3(
      pts.map(([x, y]) => new Vector3(x, y, 0)),
      false,
    );
    const n = high ? 44 : 24;
    const g = new PlaneGeometry(1, 1, n, 4);
    const at = g.getAttribute('position');
    const q = new Vector3();
    for (let i = 0; i < at.count; i++) {
      const u = at.getX(i) + 0.5;
      const side = at.getY(i);
      curve.getPoint(u, q);
      const pinch = closed ? 0.32 + 0.68 * Math.sin(Math.PI * u) ** 0.7 : 0.4 + 0.6 * u;
      // Ribbon cups a little across its width.
      at.setXYZ(i, q.x, q.y - side * side * 0.16 * pinch, side * wide * pinch);
    }
    g.computeVertexNormals();
    return g;
  };
  const bow: BufferGeometry[] = [...band(S * 0.25, S * 0.05, S * 1.092)];
  for (let i = 0; i < 6; i++) {
    const big = i < 4 ? 1 : 0.66;
    const loop = strip(
      [
        [0, 0],
        [0.3 * big, 0.3 * big],
        [0.72 * big, 0.5 * big],
        [0.98 * big, 0.34 * big],
        [0.8 * big, 0.1 * big],
        [0.36 * big, 0.03],
        [0, 0],
      ],
      0.44,
    );
    const a = i < 4 ? (i / 4) * Math.PI * 2 + 0.45 : (i - 4) * Math.PI + 1.25;
    bow.push(
      loop
        .rotateZ(i < 4 ? 0 : 0.5)
        .rotateY(a)
        .translate(0, S * 0.18, 0),
    );
  }
  for (const a of [0.1, 2.6]) {
    const tail = strip(
      [
        [0, 0.04],
        [0.4, 0.12],
        [0.85, 0.02],
        [1.02, -0.3],
        [1.12, -0.72],
      ],
      0.34,
      false,
    );
    bow.push(tail.rotateY(a).translate(0, S * 0.17, 0));
  }
  bow.push(new RoundedBoxGeometry(0.26, 0.22, 0.26, 5, 0.09).translate(0, S * 0.25, 0));
  lid.add(new Mesh(merge(bow), silk));

  // ---- The board, with a display on each side ----
  const board = new Group();
  board.position.set(0, 3.55, 0);
  group.add(board);
  const shell = new MeshStandardMaterial({ color: '#111417', roughness: 0.42, metalness: 0.3 });
  const chrome = new MeshStandardMaterial({ color: '#b9c1c5', roughness: 0.22, metalness: 0.95 });
  const handle = (x: number) =>
    new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(x, 0.5, 0),
        new Vector3(x * 1.13, 0.46, 0),
        new Vector3(x * 1.15, 0, 0),
        new Vector3(x * 1.13, -0.46, 0),
        new Vector3(x, -0.5, 0),
      ]),
      30,
      0.045,
      10,
    );
  board.add(
    new Mesh(
      merge([
        new RoundedBoxGeometry(BW + 0.24, BH + 0.24, 0.24, 6, 0.1),
        new BoxGeometry(0.5, 0.2, 0.3).translate(0, -BH / 2 - 0.16, 0),
      ]),
      shell,
    ),
    new Mesh(merge([handle(BW / 2), handle(-BW / 2)]), chrome),
  );
  const legs: BufferGeometry[] = [
    new CylinderGeometry(0.055, 0.07, 2.5, 14).translate(0, 1.35, -1.42),
  ];
  for (let i = 0; i < 3; i++)
    legs.push(
      new CylinderGeometry(0.035, 0.035, 1.05, 8)
        .translate(0, 0.5, 0)
        .rotateX(1.1)
        .rotateY((i / 3) * Math.PI * 2 + 0.5)
        .translate(0, 0.04, -1.42),
    );
  // The post stands behind the present, then cranks forward to hold the board over it.
  legs.push(
    new CylinderGeometry(0.055, 0.055, 1.42, 14).rotateX(Math.PI / 2).translate(0, 2.55, -0.71),
  );
  group.add(new Mesh(merge(legs), chrome));

  const taken = canvasTexture(740, 350, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#00ff66';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = heavy(330);
    const m = g.measureText('BOUGHT').width;
    g.save();
    g.translate(w / 2, h * 0.5);
    g.scale(Math.min(1.25, (w * 0.92) / m), 1);
    g.fillText('BOUGHT', 0, 12);
    g.restore();
  });
  const uOn = { value: 0 };
  const led = (own: boolean) =>
    shader(
      shared,
      { uMap: { value: taken }, uOn },
      /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      /* glsl */ `uniform sampler2D uMap; uniform float uOn; varying vec2 vUv;
      void main(){
        vec2 n = vec2(74., 35.), id = floor(vUv * n), f = fract(vUv * n) - .5;
        float aa = fwidth(vUv.x * n.x);
        float dotm = 1. - smoothstep(.40 - aa, .40 + aa, length(f));
        vec3 t = ${own ? 'texture2D(uMap, (id + .5) / n).rgb' : 'vec3(0.)'};
        float on = step(h21(id) * .7 + id.x / n.x * .3, uOn);
        vec3 c = mix(vec3(.011, .013, .014), vec3(.034, .038, .04), dotm) + t * on * mix(.2, 1., dotm) * 1.35;
        ${own ? '' : 'c += vec3(.0, .9, .35) * step(length(id - vec2(70., 2.)), .8) * dotm * step(.5, fract(uTime * .6)) * uOn;'}
        gl_FragColor = vec4(c, 1.); ${FINISH}
      }`,
    );
  const front = new Mesh(new PlaneGeometry(BW, BH), led(true));
  front.position.z = 0.125;
  const back = new Mesh(new PlaneGeometry(BW, BH), led(false));
  back.position.z = -0.125;
  back.rotation.y = Math.PI;
  board.add(front, back);

  // ---- Words painted on the grass at each end ----
  const label = (text: string, sub: string) => {
    const tex = canvasTexture(1024, 300, (g, w, h) => {
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = heavy(170);
      g.fillText(text, w / 2, h * 0.36);
      g.font = heavy(76);
      g.fillText(sub, w / 2, h * 0.82);
    });
    tex.anisotropy = 8;
    return pitchGraphic(
      shared,
      { uMap: { value: tex }, uShow: { value: 0 } },
      /* glsl */ `uniform sampler2D uMap; uniform float uShow; varying vec2 vUv; varying vec3 vW;
      void main(){ float a = texture2D(uMap, vUv).a * uShow; if (a < .01) discard;
        a *= .78 + .3 * vnoise(vW.xz * 13.);
        gl_FragColor = vec4(vec3(.8, .84, .82) * (.1 + lampSum()), a); ${FINISH} }`,
      5.4,
      1.58,
      { blending: NormalBlending },
    );
  };
  const mine = label('FAMILY END', 'EVERYONE CAN SEE IT');
  mine.position.z = 2.35;
  const theirs = label('THEIR END', 'NOTHING TO SEE HERE');
  theirs.position.z = -3.1;
  theirs.rotation.y = Math.PI;
  group.add(mine, theirs);

  const lamp = new PointLight('#7dffae', 0, 9, 1.7);
  lamp.position.set(0, 2.9, 1.9).add(group.position);

  const turn = new Spring(0, 0, 26, 6.6);
  const rise = new Spring(0, 0, 60, 9);
  const wobble = new Spring(0, 0, 150, 7);
  let ends = 0;
  return {
    group,
    /** Not in the group: hiding a light makes three rebuild every lit shader. */
    lamp,
    /** Camera angle round the present, 0 at the family end. */
    turn,
    get atTheirEnd() {
      return Math.abs(ends % 2) === 1;
    },
    change(dir = 1) {
      ends += dir;
      turn.target = ends * Math.PI;
      wobble.v += 1.8;
    },
    drag(dx: number) {
      turn.target -= dx * 0.008;
      turn.x -= dx * 0.004;
    },
    /** Let go: settle at whichever end is nearer. */
    release() {
      ends = Math.round(turn.target / Math.PI);
      turn.target = ends * Math.PI;
    },
    nudge() {
      wobble.v += 2.6;
      lid.position.y = S * 0.8 + 0.001;
    },
    step(dt: number, near: number, time: number) {
      group.visible = near > 0.01;
      lamp.intensity = 0;
      if (!group.visible) {
        rise.set(0);
        uOn.value = 0;
        return;
      }
      rise.target = near > 0.45 ? 1 : 0;
      const up = rise.step(dt);
      board.position.y = 1.35 + up * 2.2;
      board.rotation.x = (1 - up) * 0.9;
      board.scale.setScalar(Math.max(0.01, Math.min(1, near * 2)));
      uOn.value = Math.max(0, Math.min(1, (up - 0.55) * 2.6));
      lamp.intensity = 4 * uOn.value;
      present.scale.setScalar(Math.max(0.001, Math.min(1, near * 2.4)));
      const w = wobble.step(dt);
      present.rotation.set(w * 0.06, 0.42 + w * 0.12, w * 0.08);
      lid.position.y = S * 0.8 + Math.abs(w) * 0.16;
      lid.rotation.z = w * 0.09;
      board.rotation.z = Math.sin(time * 1.1) * 0.008 + w * 0.03;
      turn.step(dt);
      const c = Math.cos(turn.x);
      mine.material.uniforms.uShow.value = Math.max(0, c) * near;
      theirs.material.uniforms.uShow.value = Math.max(0, -c) * near;
    },
  };
}
