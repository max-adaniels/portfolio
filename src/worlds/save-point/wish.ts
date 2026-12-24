// Wishwreath: a chest with a wreath for a lock. What it tells you depends on who is asking.
import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Shape,
  Vector3,
} from 'three';
import { clamp, damp, rng } from '../kit';
import {
  ball,
  box,
  Build,
  cbox,
  cyl,
  extrude,
  leaf,
  PAT,
  ring,
  sheet,
  tube,
  type Look,
} from './build';
import { drawText, screen, sprite, type Screen } from './pixel';
import { groups, spring, type Bench, type Toy } from './toy';

const W = 0.4;
const D = 0.27;
const H = 0.17;

const FAMILY = [
  '..aa...bb...',
  '.aaaa.bbbb..',
  '.ssss.ssss..',
  '.sksk.sksk.c',
  '.ssss.ssssc.',
  '..AA...BB.ss',
  '.AAAA.BBBBss',
  '.AAAA.BBBBCC',
  '.A..A.B..BCC',
  '.k..k.k..kkk',
];
const YOU = [
  '...yyyy...',
  '..yyyyyy..',
  '..ssssss..',
  '..sksssk..',
  '..ssssss..',
  '..ssrrss..',
  '...gggg...',
  '..gggggg..',
  '..g.gg.g..',
  '...k..k...',
];
const PAL = {
  a: '#6b3f26',
  b: '#d9a14a',
  c: '#c9682f',
  s: '#e9b88a',
  k: '#16211f',
  A: '#4f9a83',
  B: '#d2492f',
  C: '#f3e3c0',
  y: '#3b2a22',
  r: '#b94a26',
  g: '#ffc45e',
};

export function wish({ ctx, mat }: Bench): Toy {
  const home = new Vector3(1.72, 0, -0.62);
  const { root, body } = groups(home);
  const wood: Look = { c: '#8a4e2a', r: 0.42, p: PAT.woodX };
  const band: Look = { c: '#c08a3e', r: 0.28, m: 0.95 };

  const b = new Build();
  // Box of planks, open at the top, lined in red cloth.
  for (let i = 0; i < 4; i++) {
    const y = 0.022 + i * 0.0395;
    const c = ['#8a4e2a', '#7d4525', '#935530', '#844a28'][i];
    b.add(cbox(W, 0.038, 0.018, 0.004, 2), { ...wood, c }, 0, y + 0.012, D / 2 - 0.009);
    b.add(cbox(W, 0.038, 0.018, 0.004, 2), { ...wood, c }, 0, y + 0.012, -D / 2 + 0.009);
    for (const s of [-1, 1])
      b.add(
        cbox(0.018, 0.038, D - 0.02, 0.004, 2),
        { ...wood, c, p: PAT.woodZ },
        s * (W / 2 - 0.009),
        y + 0.012,
        0,
      );
  }
  b.add(cbox(W - 0.03, 0.01, D - 0.03, 0.002, 1), { c: '#7a2a1c', r: 1, p: PAT.cloth }, 0, 0.03, 0);
  for (const s of [-1, 1]) {
    b.add(
      cbox(0.003, H - 0.03, D - 0.036, 0.001, 1),
      { c: '#7a2a1c', r: 1, p: PAT.cloth },
      s * (W / 2 - 0.02),
      0.1,
      0,
    );
    b.add(
      cbox(W - 0.036, H - 0.03, 0.003, 0.001, 1),
      { c: '#7a2a1c', r: 1, p: PAT.cloth },
      0,
      0.1,
      s * (D / 2 - 0.02),
    );
  }
  // Brass: straps, corners, studs, feet.
  for (const x of [-0.115, 0.115]) {
    b.add(cbox(0.026, H, 0.006, 0.002, 2), band, x, 0.1, D / 2 + 0.001);
    for (let i = 0; i < 4; i++) b.add(ball(0.0045, 10, 8), band, x, 0.04 + i * 0.04, D / 2 + 0.004);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      b.add(
        cbox(0.03, 0.045, 0.03, 0.005, 2),
        band,
        x * (W / 2 - 0.012),
        0.035,
        z * (D / 2 - 0.012),
      );
      b.add(cbox(0.026, 0.03, 0.026, 0.005, 2), band, x * (W / 2 - 0.01), 0.17, z * (D / 2 - 0.01));
      b.add(ball(0.016, 16, 12), band, x * (W / 2 - 0.03), 0.01, z * (D / 2 - 0.03));
    }
  for (const s of [-1, 1])
    b.add(
      ring(0.026, 0.0045, 24, 8, Math.PI),
      band,
      s * (W / 2 + 0.004),
      0.125,
      0,
      0,
      Math.PI / 2,
      0,
      [1, -1, 1],
    );
  body.add(b.mesh(mat));

  // Barrel lid on its hinge.
  const lid = new Group();
  lid.position.set(0, 0.185, -D / 2);
  const l = new Build();
  const arch = (x0: number, x1: number, r: number, look: Look) =>
    l.add(
      sheet(1, 26, (u, v, o) => {
        const a = Math.PI * v;
        o.set(x0 + (x1 - x0) * u, Math.sin(a) * r * 0.78, D / 2 + Math.cos(a) * r);
      }),
      look,
    );
  for (let i = 0; i < 9; i++) {
    const a0 = (Math.PI * (i + 0.5)) / 9;
    l.add(
      cbox(W, 0.016, (Math.PI * D) / 2 / 9 - 0.0005, 0.004, 2),
      { ...wood, c: ['#8a4e2a', '#7d4525', '#935530'][i % 3] },
      0,
      Math.sin(a0) * (D / 2 - 0.008) * 0.78,
      D / 2 + Math.cos(a0) * (D / 2 - 0.008),
      Math.PI / 2 - Math.atan2(Math.sin(a0), Math.cos(a0) * 0.78),
    );
  }
  arch(-W / 2 + 0.01, W / 2 - 0.01, D / 2 - 0.018, { c: '#7a2a1c', r: 1, p: PAT.cloth });
  for (const s of [-1, 1]) {
    const end = new Shape();
    end.moveTo(-D / 2 + 0.006, 0);
    end.absellipse(0, 0, D / 2 - 0.008, (D / 2 - 0.008) * 0.78, Math.PI, 0, true);
    l.add(
      extrude(end, 0.016, 0.002, 20),
      { ...wood, p: PAT.woodZ },
      s > 0 ? W / 2 - 0.018 : -W / 2 + 0.002,
      0,
      D / 2,
      0,
      Math.PI / 2,
      0,
    );
  }
  for (const x of [-0.115, 0.115]) {
    arch(x - 0.013, x + 0.013, D / 2 + 0.003, band);
    for (let i = 1; i < 6; i++) {
      const a = (Math.PI * i) / 6;
      l.add(
        ball(0.0045, 10, 8),
        band,
        x,
        Math.sin(a) * (D / 2 + 0.003) * 0.78,
        D / 2 + Math.cos(a) * (D / 2 + 0.003),
      );
    }
  }
  lid.add(l.mesh(mat));
  body.add(lid);

  // The lock: a brass ring wound with leaves, berries, and a ribbon that is the catch.
  const wreath = new Group();
  wreath.position.set(0, 0.165, D / 2 + 0.017);
  const w = new Build();
  w.add(ring(0.048, 0.007, 48, 10), band);
  const rand = rng(9);
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * Math.PI * 2;
    w.at(
      Math.cos(a) * 0.048,
      Math.sin(a) * 0.048,
      0.002 + rand() * 0.005,
      (d) => {
        d.add(
          leaf(0.029, 0.0155, 0.7, 0.35, 4),
          {
            c: ['#3d6b41', '#2f5636', '#557f45'][i % 3],
            r: 0.45,
            shade: (x) => (Math.abs(x) < 0.0005 ? 1.5 : 1),
          },
          0,
          0,
          0,
          -0.4 + (i % 3) * 0.55,
        );
      },
      0,
      Math.PI / 2,
      0,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const r = 0.048 + (i % 2 ? 0.011 : -0.008);
    w.add(ball(0.0056, 12, 10), { c: '#c8321f', r: 0.18 }, Math.cos(a) * r, Math.sin(a) * r, 0.014);
  }
  // Keyhole plate in the middle.
  w.add(cyl(0.024, 0.024, 0.006, 0.002, 28), { ...band, c: '#a8742f' }, 0, 0, -0.004, Math.PI / 2);
  w.add(cyl(0.006, 0.006, 0.003, 0.0005, 18), { c: '#120d08', r: 1 }, 0, 0.004, 0.001, Math.PI / 2);
  w.add(cbox(0.005, 0.014, 0.003, 0.0005, 1), { c: '#120d08', r: 1 }, 0, -0.005, 0.0025);
  // Bow.
  const silk: Look = { c: '#d2492f', r: 0.4, p: PAT.cloth };
  for (const s of [-1, 1]) {
    w.add(
      sheet(3, 20, (u, v, o) => {
        const a = v * Math.PI * 2;
        const wd = (u - 0.5) * 0.015;
        o.set(
          s * (0.0035 + (1 - Math.cos(a)) * 0.0155),
          0.05 + Math.sin(a) * 0.0095 + wd * 0.7,
          0.019 + wd * 0.3 + Math.sin(a) * 0.004,
        );
      }),
      silk,
    );
    w.add(
      sheet(3, 12, (u, v, o) => {
        const wd = (u - 0.5) * 0.014;
        o.set(s * (0.003 + v * 0.022) + wd, 0.048 - v * 0.044, 0.02 + Math.sin(v * 7) * 0.003);
      }),
      { ...silk, c: '#b83c25' },
    );
  }
  w.add(cbox(0.012, 0.013, 0.011, 0.004, 3), silk, 0, 0.05, 0.021);
  wreath.add(w.mesh(mat));
  body.add(wreath);

  // Inside: a present, and a light that makes the most of it.
  const gift = new Group();
  const p = new Build();
  p.add(box(0.12, 0.095, 0.12, 0.005, 3), {
    c: '#28504a',
    r: 0.5,
    paint: (x, y, z) =>
      (Math.floor(x * 95) + Math.floor(y * 95) + Math.floor(z * 95)) % 5 === 0 ? '#d9b06a' : null,
  });
  p.add(box(0.128, 0.022, 0.128, 0.005, 3), { c: '#2f5f57', r: 0.5 }, 0, 0.082, 0);
  p.add(box(0.02, 0.107, 0.131, 0.002, 1), { c: '#e8a13c', r: 0.35 }, 0, 0, 0);
  p.add(box(0.131, 0.107, 0.02, 0.002, 1), { c: '#e8a13c', r: 0.35 }, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    p.add(
      sheet(2, 14, (u, v, o) => {
        const t = v * Math.PI * 2;
        const r = (1 - Math.cos(t)) * 0.019;
        const wd = (u - 0.5) * 0.013;
        o.set(
          Math.cos(a) * r - Math.sin(a) * wd,
          0.107 + Math.abs(Math.sin(t)) * 0.015 + r * 0.45,
          Math.sin(a) * r + Math.cos(a) * wd,
        );
      }),
      { c: i % 2 ? '#e8a13c' : '#f4bd60', r: 0.35 },
    );
  }
  gift.add(p.mesh(mat));
  body.add(gift);
  const glow = new PointLight('#ffc16a', 0, 1.1, 1.6);
  glow.position.set(0, 0.2, 0);
  body.add(glow);

  // Sparks that leave with the lid.
  const SPARKS = 46;
  const sparks = new InstancedMesh(
    cbox(0.005, 0.005, 0.005, 0.0005, 1),
    new MeshBasicMaterial({ color: new Color('#ffd58a').multiplyScalar(2.6) }),
    SPARKS,
  );
  sparks.frustumCulled = false;
  const fly = Array.from({ length: SPARKS }, () => ({
    a: rand() * 6.28,
    r: 0.05 + rand() * 0.3,
    h: 0.25 + rand() * 0.45,
    t: rand() * 0.25,
  }));
  body.add(sparks);

  // Player card: a little sign on a spring that flips between two people.
  const post = new Build();
  post.add(
    cyl(0.032, 0.036, 0.01, 0.003, 28),
    { c: '#5a3823', r: 0.35, p: PAT.woodX },
    -0.3,
    0,
    0.09,
  );
  post.add(cyl(0.0035, 0.0035, 0.225, 0.001, 12), band, -0.3, 0.008, 0.09);
  // The gift tag hangs from a hook on the other side.
  post.add(
    cyl(0.032, 0.036, 0.01, 0.003, 28),
    { c: '#5a3823', r: 0.35, p: PAT.woodX },
    0.29,
    0,
    0.09,
  );
  post.add(
    tube(
      [
        [0.34, 0.008, 0.09],
        [0.34, 0.2, 0.09],
        [0.34, 0.3, 0.09],
        [0.325, 0.325, 0.09],
        [0.306, 0.31, 0.09],
      ],
      0.0033,
      40,
      10,
    ),
    band,
  );
  body.add(post.mesh(mat));

  const twoSided = (
    gw: number,
    gh: number,
    pw: number,
    ph: number,
    trim: string,
  ): { g: Group; f: Screen; k: Screen } => {
    const g = new Group();
    g.add(
      new Build()
        .add(cbox(gw + 0.012, gh + 0.012, 0.012, 0.005, 3), { c: trim, r: 0.45, p: PAT.woodX })
        .mesh(mat),
    );
    const f = screen(new PlaneGeometry(gw, gh), pw, ph, 1.0, 0.18);
    const k = screen(new PlaneGeometry(gw, gh), pw, ph, 1.0, 0.18);
    f.mesh.position.z = 0.0066;
    k.mesh.position.z = -0.0066;
    k.mesh.rotation.y = Math.PI;
    g.add(f.mesh, k.mesh);
    body.add(g);
    return { g, f, k };
  };
  const card = twoSided(0.115, 0.1, 46, 40, '#7c4e2c');
  card.g.position.set(-0.3, 0.285, 0.09);
  const face = (s: Screen, bg: string, bar: string, title: string, who: string, art: string[]) => {
    s.g.fillStyle = bg;
    s.g.fillRect(0, 0, s.w, s.h);
    s.g.fillStyle = bar;
    s.g.fillRect(0, 0, s.w, 9);
    drawText(s.g, title, s.w / 2, 2, '#fff6df', 1, 'centre');
    sprite(s.g, art, PAL, Math.round((s.w - art[0].length) / 2), 15);
    drawText(s.g, who, s.w / 2, 31, '#fff6df', 1, 'centre');
    s.push();
  };
  face(card.f, '#1f4a42', '#c9682f', 'PLAYER 1', 'FAMILY', FAMILY);
  face(card.k, '#4a2a1a', '#28504a', 'PLAYER 2', 'FOR YOU', YOU);

  const tag = twoSided(0.13, 0.085, 52, 34, '#c9a76a');
  tag.g.position.set(0.306, 0.235, 0.09);
  const string = new Mesh(
    new Build().add(cyl(0.0012, 0.0012, 0.03, 0.0003, 6), { c: '#efe6d2', r: 0.9 }).geometry(),
    mat,
  );
  string.position.y = 0.048;
  tag.g.add(string);
  const paper = '#efe3c6';
  for (const s of [tag.f, tag.k]) {
    s.g.fillStyle = paper;
    s.g.fillRect(0, 0, s.w, s.h);
    drawText(s.g, 'THE GIFT', s.w / 2, 6, '#5a4a36', 1, 'centre');
  }
  tag.f.g.fillStyle = '#28604f';
  tag.f.g.fillRect(6, 15, 40, 13);
  drawText(tag.f.g, 'BOUGHT', 26, 19, '#fff6df', 1, 'centre');
  tag.f.push();
  // The recipient's side: a wish, and nothing else. Trying the lid gets an answer.
  const drawBack = (peeking: boolean) => {
    const { g } = tag.k;
    g.fillStyle = paper;
    g.fillRect(4, 13, 44, 18);
    g.fillStyle = peeking ? '#b8321f' : '#cdbd98';
    if (peeking) {
      g.fillRect(4, 14, 44, 16);
      drawText(g, 'NO', 26, 16, '#fff6df', 1, 'centre');
      drawText(g, 'PEEKING', 26, 23, '#fff6df', 1, 'centre');
    } else g.fillRect(10, 21, 32, 1);
    tag.k.push();
  };
  drawBack(false);

  let player: 1 | 2 = 1;
  let open = false;
  const lift = spring(0, 55, 8);
  const flip = spring(0, 60, 7);
  const shake = spring(0, 420, 9);
  const turn = spring(0, 70, 8);
  let burst = 9;
  let scold = 0;
  const m4 = new Matrix4();

  function setPlayer(n: 1 | 2): void {
    player = n;
    flip.to = n === 1 ? 0 : 1;
    if (n === 2 && open) {
      // Somebody is coming. Shut it.
      open = false;
      lift.v = -9;
    }
    ctx.announce(
      n === 1
        ? 'Player 1, family: the gift shows as bought.'
        : 'Player 2, the recipient: nothing to see.',
    );
  }
  function tryOpen(): void {
    if (player === 2) {
      shake.kick(1.9);
      scold = 2.4;
      drawBack(true);
      ctx.announce('It stays shut. No peeking.');
      return;
    }
    open = !open;
    if (open) burst = 0;
    ctx.announce(open ? 'The chest opens. The present is inside.' : 'The chest closes.');
  }

  return {
    root,
    body,
    home,
    hand: new Vector3(1.42, 0.5, -0.3),
    mid: 0.2,
    rest: -0.5,
    face: -0.1,
    size: 0.42,
    view: new Vector3(-0.22, 0.32, 1),
    hint: 'Switch, then try opening',
    controls: [
      {
        kind: 'button',
        id: 'switch',
        label: 'Switch players',
        onPress: () => setPlayer(player === 1 ? 2 : 1),
      },
      { kind: 'button', id: 'open', label: 'Open it', onPress: tryOpen },
    ],
    tap: tryOpen,
    update: ({ time, dt, held }) => {
      if (held < 0.2) open = false;
      lift.to = open ? 1 : 0;
      turn.to = open ? 1 : 0;
      const k = lift.step(dt);
      if (k < 0) {
        lift.x = 0;
        lift.v = Math.abs(lift.v) * 0.3;
      }
      lid.rotation.x = -Math.max(0, k) * 1.75;
      const sh = shake.step(dt);
      body.position.x = sh * 0.09;
      lid.rotation.x -= Math.abs(sh) * 0.35;
      wreath.rotation.z = turn.step(dt) * -Math.PI * 0.75 + sh * 2.4;
      wreath.position.z = D / 2 + 0.017 + clamp(turn.x) * 0.012;
      const f = flip.step(dt);
      card.g.rotation.y = f * Math.PI + Math.sin(time * 1.1) * 0.04;
      tag.g.rotation.y = -f * Math.PI + Math.sin(time * 0.9 + 1) * 0.07;
      tag.g.rotation.z = Math.sin(time * 1.4) * 0.02 + flip.v * 0.03;
      const shown = held > 0.02;
      card.g.visible = tag.g.visible = shown;
      const g = clamp(k);
      gift.visible = k > 0.01;
      gift.position.set(0, 0.036 + g * g * 0.17 + (open ? Math.sin(time * 1.6) * 0.004 : 0), 0);
      gift.rotation.y = 0.3 + g * 0.7 + (open ? Math.sin(time * 0.6) * 0.25 : 0);
      glow.intensity = damp(glow.intensity, open ? 1.1 : 0, 6, dt);
      burst += dt;
      if (scold > 0 && (scold -= dt) <= 0) drawBack(false);
      sparks.visible = burst < 2;
      if (sparks.visible) {
        fly.forEach((s, i) => {
          const t = clamp((burst - s.t) / 1.3);
          const size = t > 0 && t < 1 ? (1 - t) * 1.2 : 0;
          const o = 1 - Math.pow(1 - t, 3);
          m4.makeScale(size, size, size).setPosition(
            Math.cos(s.a) * s.r * o,
            0.18 + s.h * o - t * t * 0.18,
            Math.sin(s.a) * s.r * o,
          );
          sparks.setMatrixAt(i, m4);
        });
        sparks.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
