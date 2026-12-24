// Odyssey: a globe made of pegs, standing on a folding map that opens as you pick it up.
import {
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three';
import { clamp, damp, rng, smoothstep } from '../kit';
import { ball, Build, cyl, extrude, lathe, PAT, ring, sheet, type Look } from './build';
import { groups, spring, type Bench, type Toy } from './toy';

// Coastlines at about ten degrees of care: enough to know where you are.
const LAND: number[][] = [
  [
    -168, 66, -156, 71, -125, 70, -95, 72, -82, 68, -95, 60, -88, 56, -79, 52, -78, 62, -65, 59,
    -56, 52, -66, 45, -75, 38, -81, 31, -80, 25, -84, 30, -97, 27, -97, 20, -88, 21, -87, 16, -83,
    10, -78, 8, -85, 11, -95, 16, -105, 20, -112, 28, -118, 34, -124, 42, -125, 50, -135, 58, -150,
    60, -165, 55, -158, 60,
  ],
  [-55, 60, -44, 60, -22, 70, -20, 81, -45, 83, -68, 78, -54, 70],
  [
    -78, 8, -62, 10, -50, 1, -35, -6, -39, -17, -48, -27, -57, -36, -65, -43, -68, -54, -74, -50,
    -71, -30, -70, -18, -81, -5,
  ],
  [
    -17, 21, -10, 32, -5, 36, 10, 37, 20, 32, 32, 31, 37, 20, 43, 11, 51, 11, 40, -3, 40, -16, 33,
    -27, 27, -34, 18, -34, 12, -17, 9, 1, -8, 4, -17, 14,
  ],
  [49, -12, 51, -16, 47, -26, 43, -23, 44, -16],
  [
    -9, 43, -9, 37, -2, 37, 4, 43, 9, 44, 16, 38, 18, 40, 13, 45, 19, 42, 22, 36, 28, 41, 27, 37,
    36, 36, 34, 30, 43, 13, 56, 18, 59, 23, 50, 29, 57, 26, 67, 25, 73, 20, 77, 8, 80, 14, 88, 22,
    94, 17, 98, 8, 103, 1, 101, 12, 108, 11, 107, 20, 118, 24, 122, 31, 119, 38, 126, 38, 129, 36,
    130, 43, 141, 53, 156, 51, 162, 60, 180, 65, 180, 69, 140, 73, 105, 77, 70, 73, 45, 67, 30, 71,
    14, 67, 5, 60, 12, 56, 18, 60, 24, 66, 22, 60, 28, 59, 20, 54, 8, 54, -2, 48, -2, 43,
  ],
  [-6, 50, 2, 51, 0, 54, -2, 59, -7, 57, -4, 54],
  [-10, 52, -6, 52, -6, 55, -9, 55],
  [130, 32, 136, 34, 141, 36, 142, 43, 146, 44, 140, 41, 136, 36],
  [95, 6, 104, -3, 106, -6, 101, -3],
  [106, -6, 115, -9, 112, -7],
  [109, 1, 117, 7, 118, 1, 114, -4, 110, -2],
  [131, -1, 141, -3, 150, -10, 142, -9, 134, -4],
  [120, 18, 126, 8, 122, 10, 120, 14],
  [
    114, -22, 122, -18, 130, -12, 136, -12, 140, -17, 142, -11, 146, -19, 153, -27, 150, -37, 141,
    -38, 131, -32, 116, -35,
  ],
  [173, -34, 178, -38, 171, -46, 166, -46, 172, -41],
  [-24, 66, -14, 66, -18, 63],
];

function onLand(lon: number, lat: number): boolean {
  if (lat < -73) return true;
  return LAND.some((p) => {
    let inside = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const [xi, yi, xj, yj] = [p[i], p[i + 1], p[j], p[j + 1]];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
        inside = !inside;
    }
    return inside;
  });
}

const R = 0.105;
const RAD = Math.PI / 180;
const spot = (lon: number, lat: number, r = 1) =>
  new Vector3(
    Math.cos(lat * RAD) * Math.sin(lon * RAD) * r,
    Math.sin(lat * RAD) * r,
    Math.cos(lat * RAD) * Math.cos(lon * RAD) * r,
  );

// A made-up trip, leg by leg, setting off from home and coming back to it.
const STOPS: [number, number][] = [
  [25.6, -33.9],
  [16, 48],
  [-9, 39],
  [-72, -13],
  [136, 35],
  [25.6, -33.9],
];

export function odyssey({ ctx, mat }: Bench): Toy {
  const home = new Vector3(0.45, 0.343, 0.35);
  const { root, body } = groups(home);
  const brass: Look = { c: '#c08a3e', r: 0.26, m: 0.95 };

  // Stand: turned walnut foot and a brass meridian holding the axis.
  const stand = new Build();
  stand.add(
    lathe(
      [
        [0, 0],
        [0.06, 0],
        [0.064, 0.004],
        [0.064, 0.01],
        [0.052, 0.017],
        [0.03, 0.022],
        [0.012, 0.034],
        [0.01, 0.046],
        [0.015, 0.052],
        [0.01, 0.058],
        [0, 0.058],
      ],
      44,
    ),
    { c: '#5a3823', r: 0.3, p: PAT.woodX },
  );
  stand.at(
    0,
    0.18,
    0,
    (d) => {
      d.add(
        ring(0.1215, 0.0035, 72, 10, Math.PI * 1.05),
        brass,
        0,
        0,
        0,
        0,
        0,
        -Math.PI / 2 - 0.08 + Math.PI,
      );
      for (const s of [-1, 1]) {
        d.add(cyl(0.004, 0.004, 0.02, 0.001, 12), brass, 0, s > 0 ? 0.105 : -0.125, 0);
        d.add(ball(0.0065, 14, 10), brass, 0, s * 0.1265, 0);
      }
    },
    0,
    0,
    -0.38,
  );
  const standMesh = stand.mesh(mat);
  body.add(standMesh);

  const tilt = new Group();
  tilt.position.y = 0.18;
  tilt.rotation.z = -0.38;
  body.add(tilt);
  const globe = new Group();
  tilt.add(globe);

  // Sea: lacquered, with fine brass lines of latitude and longitude.
  const sea = new Build();
  sea.add(ball(R, 64, 44), {
    c: '#1d4a4b',
    r: 0.2,
    shade: (_x, y) => 0.8 + 0.25 * Math.abs(y / R),
  });
  for (const lat of [-60, -30, 0, 30, 60])
    sea.add(
      ring(R * Math.cos(lat * RAD) + 0.0001, 0.0005, 72, 5),
      { ...brass, r: 0.4 },
      0,
      R * Math.sin(lat * RAD),
      0,
      Math.PI / 2,
    );
  for (let i = 0; i < 6; i++)
    sea.add(
      ring(R + 0.0001, 0.0005, 72, 5),
      { ...brass, r: 0.4 },
      0,
      0,
      0,
      0,
      (i * Math.PI) / 6,
      0,
    );
  globe.add(sea.mesh(mat));

  // Land: one peg per place, tall enough to feel.
  const N = ctx.quality === 'high' ? 6200 : 3600;
  const pegs: { p: Vector3; h: number; c: Color; lit: number }[] = [];
  const rand = rng(12);
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const a = i * 2.399963;
    const s = Math.sqrt(1 - y * y);
    const p = new Vector3(Math.sin(a) * s, y, Math.cos(a) * s);
    const lat = Math.asin(y) / RAD;
    const lon = Math.atan2(p.x, p.z) / RAD;
    if (!onLand(lon, lat)) continue;
    const cold = clamp((Math.abs(lat) - 58) / 14);
    const dry = Math.exp(-Math.pow((Math.abs(lat) - 23) / 11, 2));
    const c = new Color('#5e8f58')
      .lerp(new Color('#d9b06a'), dry * 0.9)
      .lerp(new Color('#efe6d2'), cold);
    c.multiplyScalar(0.86 + rand() * 0.26);
    pegs.push({ p, h: 0.8 + rand() * 0.7, c, lit: 0 });
  }
  const size = R * Math.sqrt((4 * Math.PI) / N) * 0.5;
  const peg = new Build().add(
    lathe(
      [
        [size, 0],
        [size * 0.94, 0.0042],
        [size * 0.6, 0.0052],
        [0, 0.0052],
      ],
      6,
    ),
    {
      c: '#ffffff',
      r: 0.55,
    },
  );
  const land = new InstancedMesh(peg.geometry(), mat, pegs.length);
  land.receiveShadow = true;
  const up = new Vector3(0, 1, 0);
  const q = new Quaternion();
  const m4 = new Matrix4();
  const v = new Vector3();
  const s3 = new Vector3();
  const amber = new Color('#ff8f3a');
  const col = new Color();
  const setPeg = (i: number, lift: number) => {
    const g = pegs[i];
    m4.compose(
      v.copy(g.p).multiplyScalar(R - 0.001),
      q.setFromUnitVectors(up, g.p),
      s3.set(1, g.h + lift, 1),
    );
    land.setMatrixAt(i, m4);
    land.setColorAt(i, col.copy(g.c).lerp(amber, g.lit));
  };
  pegs.forEach((_, i) => setPeg(i, 0));
  globe.add(land);

  // Route: stitches that appear behind the plane.
  const legs = STOPS.slice(1).map((to, i) => {
    const a = spot(...STOPS[i]);
    const b = spot(...to);
    const angle = a.angleTo(b);
    const pts = Array.from({ length: 25 }, (_, k) => {
      const t = k / 24;
      const p = a
        .clone()
        .multiplyScalar(Math.sin((1 - t) * angle))
        .addScaledVector(b, Math.sin(t * angle))
        .normalize();
      return p.multiplyScalar(R + 0.006 + Math.sin(Math.PI * t) * (0.012 + angle * 0.012));
    });
    const curve = new CatmullRomCurve3(pts);
    const stitches = Math.max(8, Math.round(angle * 15));
    const mt = new ShaderMaterial({
      uniforms: { uP: { value: 0 }, uN: { value: stitches } },
      vertexShader: `varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying float vU; uniform float uP, uN; void main(){
        if (vU > uP || fract(vU * uN) > .62) discard; gl_FragColor = vec4(1., .86, .6, 1.) * 1.1; }`,
    });
    const mesh = new Mesh(new TubeGeometry(curve, 90, 0.0011, 6), mt);
    mesh.visible = false;
    globe.add(mesh);
    return { curve, mesh, u: mt.uniforms, to: b, angle };
  });

  // Folded-paper plane.
  const pl = new Build();
  const wing = (pts: [number, number, number][]) =>
    sheet(1, 1, (u, vv, o) => {
      const [a, b, c] = pts;
      const k = u * (1 - vv);
      o.set(
        a[0] * vv + b[0] * (1 - vv - k) + c[0] * k,
        a[1] * vv + b[1] * (1 - vv - k) + c[1] * k,
        a[2] * vv + b[2] * (1 - vv - k) + c[2] * k,
      );
    });
  const paper: Look = { c: '#fff4dc', r: 0.7, e: 0.25 };
  for (const s of [-1, 1]) {
    pl.add(
      wing([
        [0, 0, 0.012],
        [s * 0.0015, 0.0012, -0.009],
        [s * 0.0095, 0.0035, -0.0095],
      ]),
      paper,
    );
    pl.add(
      wing([
        [0, 0, 0.012],
        [s * 0.0015, 0.0012, -0.009],
        [0, -0.005, -0.0085],
      ]),
      { ...paper, c: '#dcc9a2' },
    );
  }
  const plane = pl.mesh(mat);
  plane.visible = false;
  globe.add(plane);

  // The map: four panels that fold like a concertina, with hills cut out of the same paper.
  const PW = 0.105;
  const PH = 0.24;
  const height = (x: number, z: number) =>
    Math.sin(x * 21 + 1.3) * 0.45 + Math.sin(z * 26 - x * 9) * 0.4 + Math.sin((x + z) * 43) * 0.18;
  const bands = ['#2b6165', '#3f7c78', '#dcc793', '#8fae6c', '#6d9559', '#c88a4e', '#efe3c6'];
  const panels: Group[] = [];
  const cuts: Group[] = [];
  const cutout = (pts: [number, number][]) => {
    const s = new Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    return extrude(s, 0.0014, 0, 1);
  };
  for (let i = 0; i < 4; i++) {
    const x0 = (i - 2) * PW;
    const b = new Build();
    b.add(
      sheet(20, 46, (u, vv, o) => o.set(u * PW, 0, (vv - 0.5) * -PH)),
      {
        c: '#ffffff',
        r: 0.85,
        paint: (x, _y, z) => {
          if (Math.abs(z) > PH / 2 - 0.006) return '#efe3c6';
          const h = height(x + x0, z);
          return bands[clamp(Math.floor((h + 0.75) * 4.2), 0, 6)];
        },
      },
    );
    b.add(
      sheet(1, 1, (u, vv, o) => o.set(u * PW, -0.0012, (vv - 0.5) * PH)),
      { c: '#e6d7b5', r: 0.9 },
    );
    const g = new Group();
    g.add(b.mesh(mat));
    const c = new Build();
    const r2 = rng(40 + i);
    const back = i === 0 || i === 3;
    for (let k = 0; k < (back ? 5 : 2); k++) {
      const z = back ? -0.09 + k * 0.042 : k ? 0.1 : -0.102;
      const w = 0.03 + r2() * 0.022;
      const h = 0.024 + r2() * 0.03;
      const x = 0.022 + r2() * 0.055;
      const tone = ['#5d8450', '#c07f45', '#2f5d4d'][Math.floor(r2() * 3)];
      c.add(
        cutout([
          [-w / 2, 0],
          [-w * 0.2, h * 0.72],
          [-w * 0.05, h * 0.58],
          [w * 0.1, h],
          [w / 2, 0],
        ]),
        { c: tone, r: 0.85 },
        x,
        0,
        z,
      );
      c.add(
        cutout([
          [w * 0.0, h * 0.78],
          [w * 0.1, h],
          [w * 0.2, h * 0.78],
          [w * 0.1, h * 0.84],
        ]),
        { c: '#fbf2dc', r: 0.85 },
        x,
        0,
        z + 0.0008,
      );
      c.add(
        cutout([
          [-w * 0.6, 0],
          [-w * 0.3, h * 0.3],
          [w * 0.2, h * 0.36],
          [w * 0.62, 0],
        ]),
        { c: '#7fa35f', r: 0.85 },
        x + 0.004,
        0,
        z + 0.011,
      );
    }
    const cg = new Group();
    cg.add(c.mesh(mat));
    g.add(cg);
    body.add(g);
    panels.push(g);
    cuts.push(cg);
  }

  let yaw = -0.45;
  let pitch = 0.35;
  let vy = 0;
  let steer = 0;
  let leg = -1;
  let t = 0;
  let flying = false;
  let ripple = 9;
  let centre = legs[0].to;
  let idle = 9;
  const open = spring(0, 60, 9);
  const pop = spring(0, 80, 7);
  const ahead = new Vector3();
  const look = new Matrix4();

  function clear(): void {
    leg = -1;
    legs.forEach((l) => (l.mesh.visible = false));
    pegs.forEach((g, i) => {
      g.lit = 0;
      setPeg(i, 0);
    });
    land.instanceMatrix.needsUpdate = true;
    land.instanceColor!.needsUpdate = true;
  }

  function plan(): void {
    if (flying) return;
    if (leg === legs.length - 1) clear();
    leg++;
    t = 0;
    flying = true;
    steer = 1;
    legs[leg].mesh.visible = true;
    legs[leg].u.uP.value = 0;
    ctx.announce(leg === legs.length - 1 ? 'And home again.' : `Leg ${leg + 1} of a made-up trip.`);
  }

  return {
    root,
    body,
    home,
    hand: new Vector3(0.5, 0.78, 0.5),
    mid: 0.15,
    rest: 0.4,
    face: 0,
    size: 0.235,
    view: new Vector3(0.42, 0.42, 1),
    hint: 'Drag to spin',
    controls: [{ kind: 'button', id: 'plan', label: 'Plan a trip', onPress: plan }],
    tap: plan,
    drag: (dx, dy) => {
      yaw += dx * 0.008;
      vy = dx * 0.4;
      pitch = clamp(pitch + dy * 0.005, -1.1, 1.1);
      steer = 0;
      idle = 0;
      return true;
    },
    update: ({ time, dt, held }) => {
      idle += dt;
      open.to = held > 0.45 ? 1 : 0;
      pop.to = open.x > 0.7 && held > 0.45 ? 1 : 0;
      const o = clamp(open.step(dt), 0, 1.04);
      const pp = Math.max(0.001, pop.step(dt));
      // Concertina: walk along the panels, alternating the slope.
      const slope = (1 - o) * 1.32;
      const reach = Math.cos(slope) * PW;
      let x = -2 * reach;
      panels.forEach((g, i) => {
        const upward = i % 2 === 0;
        g.position.set(x, 0.002 + (upward ? 0 : Math.sin(slope) * PW), 0.0);
        g.rotation.z = upward ? slope : -slope;
        x += reach;
        cuts[i].scale.y = pp;
        cuts[i].visible = pp > 0.02;
        g.visible = held > 0.02;
      });
      standMesh.position.y = tilt.position.y - 0.18;

      if (flying) {
        const l = legs[leg];
        t += dt / (1.1 + l.angle * 0.55);
        const k = smoothstep(0, 1, Math.min(1, t));
        l.u.uP.value = k;
        l.curve.getPointAt(k, plane.position);
        l.curve.getPointAt(Math.min(1, k + 0.02), ahead);
        if (k < 0.97) {
          look.lookAt(ahead, plane.position, v.copy(plane.position).normalize());
          plane.quaternion.setFromRotationMatrix(look);
        }
        plane.visible = true;
        plane.scale.setScalar(1.25 * Math.min(1, t * 8));
        if (t >= 1) {
          flying = false;
          ripple = 0;
          centre = l.to;
        }
      } else plane.visible = leg >= 0;

      if (ripple < 1.6) {
        ripple += dt;
        for (let i = 0; i < pegs.length; i++) {
          const d = pegs[i].p.distanceTo(centre);
          if (d > 1.1) continue;
          const w = ripple * 1.1 - d;
          const lift = w > 0 ? Math.exp(-w * 5) * Math.sin(w * 18) * 1.6 * (1 - d) : 0;
          if (d < 0.17 && w > 0) pegs[i].lit = Math.min(1, pegs[i].lit + dt * 6);
          setPeg(i, Math.max(-0.5, lift) + pegs[i].lit * 0.9);
        }
        land.instanceMatrix.needsUpdate = true;
        land.instanceColor!.needsUpdate = true;
      }

      if (steer > 0) {
        // Turn the globe so the plane stays on this side of the world.
        const p = plane.position;
        const lon = Math.atan2(p.x, p.z);
        const lat = Math.asin(clamp(p.y / p.length(), -1, 1));
        const want = -lon - 0.1;
        const near = want + Math.round((yaw - want) / (Math.PI * 2)) * Math.PI * 2;
        yaw = damp(yaw, near, 3.2, dt);
        pitch = damp(pitch, lat * 0.75 - 0.1, 3.2, dt);
        if (!flying && Math.abs(yaw - near) < 0.02) steer = 0;
      } else {
        yaw += vy * dt;
        vy *= Math.exp(-2.4 * dt);
        if (idle > 3 && !ctx.reduced && held < 0.02) yaw += dt * 0.12;
      }
      globe.rotation.set(pitch, 0, 0);
      globe.rotateY(yaw);
      if (!ctx.reduced && held > 0) globe.position.y = Math.sin(time * 1.2) * 0.0012 * held;
    },
  };
}
