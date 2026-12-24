// The same marbles as drawings, for visitors without WebGL, with 3D off or with less motion.
import type { WorldId } from '../registry';

const f = (n: number) => n.toFixed(1);
/** kit.ts has a better one, but importing it would bring three.js along. */
const rng = (seed: number) => () => {
  seed = (Math.imul(seed, 48271) >>> 0) % 2147483647;
  return seed / 2147483647;
};
/** Points on the ellipse the ground makes, so things can stand on it. */
const on = (y: number, a: number, rx: number, ry: number) => [
  200 + Math.cos(a) * rx,
  y + Math.sin(a) * ry,
];

function office(): string {
  const tiers = [0, 1, 2, 3, 4]
    .map((i) => {
      const y = 214 - i * 30;
      const real = i < 3;
      const cup = (dx: number, s: number) =>
        `<path d="M${200 + dx} ${y}l${s * 30} -13 ${s * 5} 12 ${-s * 26} 15z" fill="${real ? '#fff' : 'none'}"/>` +
        (real
          ? `<path d="M${200 + dx + s * 30} ${y - 13}q${s * 2} -17 ${s * 13} -17 ${s * 1} 12 ${s * -9} 19zM${200 + dx + s * 27} ${y - 13}q${-s * 10} -11 ${-s * 3} -21 ${s * 10} 7 ${s * 7} 21z" fill="#3f8f5f" stroke="none"/>`
          : '');
      return `<g stroke="${real ? '#16233f' : '#2442c9'}" stroke-width="${real ? 1.8 : 1.3}">${cup(-9, -1)}${cup(9, 1)}</g>`;
    })
    .join('');
  const sheets = Array.from({ length: 13 }, (_, i) => {
    const y = 268 + i * 6.2;
    return `<path d="M-10 ${f(y)}Q200 ${f(y + 62)} 410 ${f(y)}" stroke="${i % 5 === 2 ? '#2442c9' : '#8c9bb8'}" stroke-width="${i % 5 === 2 ? 2.4 : 1.1}" fill="none"/>`;
  }).join('');
  return `
    <rect width="400" height="400" fill="url(#ws-office-sky)"/>
    <g fill="none" stroke="#4c66cf" stroke-opacity=".28">${[40, 85, 130, 175]
      .map((r) => `<ellipse cx="200" cy="200" rx="${r}" ry="194"/><path d="M0 ${r + 20}H400"/>`)
      .join('')}</g>
    <path d="M0 262Q200 200 400 262V420H0z" fill="#e4eaf4"/>
    <path d="M0 262Q200 326 400 262V420H0z" fill="#dbe3ef"/>${sheets}
    <path d="M0 336Q200 404 400 336V420H0z" fill="#8f9cb8"/>
    <ellipse cx="200" cy="262" rx="196" ry="34" fill="#f7f9fc"/>
    <g fill="none" stroke="#2442c9" stroke-width="1.3"><ellipse cx="200" cy="260" rx="96" ry="17" stroke-dasharray="9 4 2 4"/><path d="M84 260H316M200 238V284" stroke-dasharray="9 4 2 4"/></g>
    <ellipse cx="214" cy="266" rx="70" ry="11" fill="#16233f" opacity=".14"/>
    <g stroke-linejoin="round" fill="none">
      <path d="M155 236v24q45 15 90 0v-24" fill="#fff" stroke="#16233f" stroke-width="2"/><ellipse cx="200" cy="236" rx="45" ry="9" fill="#eef2f8" stroke="#16233f" stroke-width="2"/>
      <path d="M191 236V140h18v96" fill="#eef2f8" stroke="#16233f" stroke-width="1.8"/>
      <path d="M191 140V72h18v68M191 72q9 -11 18 0" stroke="#2442c9" stroke-width="1.3"/>${tiers}
      <ellipse cx="200" cy="140" rx="54" ry="10" stroke="#3d5cf0" stroke-width="2.6"/>
      <path d="M266 72v190M262 72h8M262 262h8" stroke="#2442c9" stroke-width="1.2"/>
    </g>
    <g transform="translate(92 268) rotate(-9)"><path d="M0 0h74v10H0z" fill="#2442c9"/><path d="M74 0l17 5 -17 5z" fill="#e6c8a0"/><path d="M85 3.2l6 1.8 -6 1.8z" fill="#16233f"/><path d="M-9 0H0v10h-9z" fill="#e08c7a"/></g>
    <g fill="#fbfcfe" stroke="#2442c9" stroke-width="1.4"><path d="M78 150l38 -12 11 40 -38 13q-9 -20 -11 -41z"/><path d="M302 108l33 8 -7 42 -34 -9q10 -20 8 -41z"/><path d="M96 82l26 5 -5 27 -27 -6z"/></g>
    <path d="M88 160l24 -8M91 170l24 -8M308 120l19 5M307 131l19 5" stroke="#16233f" stroke-width="1.3"/>`;
}

function coast(): string {
  const r = rng(3);
  const glitter = Array.from({ length: 34 }, () => {
    const y = 226 + r() * 56;
    const w = 4 + r() * 16;
    return `<path d="M${f(118 + (r() - 0.5) * (y - 190) * 1.1)} ${f(y)}h${f(w)}" stroke="#ffe2a6" stroke-width="2" stroke-linecap="round" opacity="${f(0.4 + r() * 0.6)}"/>`;
  }).join('');
  const rocks = Array.from({ length: 16 }, (_, i) => {
    const [x, y] = on(262, 0.1 + i * 0.19, 104, 25);
    const s = 5 + r() * 7;
    return `<path d="M${f(x - s)} ${f(y + 3)}l${f(s * 0.6)} ${f(-s)} ${f(s * 0.9)} ${f(s * 0.2)} ${f(s * 0.7)} ${f(s * 0.9)}z" fill="${['#7d4d52', '#9a6258', '#5f3d4c'][i % 3]}"/>`;
  }).join('');
  return `
    <rect width="400" height="400" fill="url(#ws-coast-sky)"/>
    <circle cx="124" cy="206" r="110" fill="url(#ws-coast-sun)"/><circle cx="124" cy="208" r="27" fill="#fffbe6"/>
    <g fill="#ffd9ae" opacity=".7"><path d="M20 142q60 -14 128 -3 -62 9 -128 3zM196 118q74 -15 160 0 -84 10 -160 0zM90 96q44 -9 98 0 -50 7 -98 0zM248 168q50 -10 110 -1 -56 8 -110 1z"/></g>
    <path d="M0 222H400V420H0z" fill="#4a5590"/><path d="M0 222H400V256H0z" fill="#d98688" opacity=".75"/>
    <path d="M0 262Q200 312 400 262V420H0z" fill="#2f86a0"/>${glitter}
    <path d="M0 300Q100 330 200 316T400 306V420H0z" fill="#1c5f7d"/>
    <path d="M0 338Q70 314 150 336T300 330T400 340V420H0z" fill="#e0a57c"/><path d="M0 356Q80 336 170 354T400 354V420H0z" fill="#a55c56"/><path d="M0 376Q90 360 190 374T400 374V420H0z" fill="#5d3350"/>
    <path d="M0 263Q200 313 400 263" fill="none" stroke="#ffe9d0" stroke-width="3"/>
    <ellipse cx="200" cy="262" rx="118" ry="30" fill="#fff4e6" opacity=".85"/><ellipse cx="200" cy="260" rx="109" ry="27" fill="#f3cfa0"/>${rocks}
    <path d="M106 252q6 -20 42 -26 52 -9 104 0 38 7 44 26 -94 34 -190 0z" fill="#8f5a55"/>
    <path d="M110 244q20 -20 90 -21 72 1 91 21 -90 25 -181 0z" fill="#8d9255"/>
    <path d="M122 246q76 24 158 0 -80 14 -158 0z" fill="#f6d9b4"/>
    <path d="M152 230q14 -22 48 -22 36 0 50 22 -50 13 -98 0z" fill="#a3a05c"/>
    <path d="M190 116l-6 96q16 6 32 0l-6 -96z" fill="#fff6ea"/><path d="M187.6 154l-1.4 21q14 4 27.600 0l-1.400 -21zM189.500 126l-1.200 17h23.400l-1.200 -17z" fill="#b0304a"/>
    <path d="M200 100L20 66v44zM200 100L380 74v40z" fill="#ffe9b8" opacity=".32"/>
    <path d="M183 112h34v5h-34z" fill="#4a2b3c"/><path d="M191 94h18v18h-18z" fill="#fff3c4"/><path d="M188 95q12 -20 24 0z" fill="#8e2440"/>
    <g transform="translate(240 206)"><path d="M0 8h30v18H0z" fill="#fff1df"/><path d="M-4 9L15 -4 34 9z" fill="#b0304a"/></g>
    <g transform="translate(150 224)" stroke-linecap="round" fill="none" stroke-width="4.200"><path d="M1 13l-9 7 -9 -2" stroke="#8a5238"/><path d="M1 13l8 5 -3 10" stroke="#8a5238"/><path d="M0 12l3 -13" stroke="#ff4f5e" stroke-width="7"/><path d="M3 1l8 6 5 -5M2 1l-8 5" stroke="#8a5238" stroke-width="3"/><circle cx="5" cy="-10" r="4.600" fill="#8a5238" stroke="none"/></g>
    <g fill="none" stroke="#fff4ea" stroke-width="2.600" stroke-linecap="round"><path d="M262 132q8 -8 13 0 6 -8 14 -1M300 152q6 -6 10 0 5 -6 10 0M244 158q5 -5 8 0 4 -5 9 0"/></g>`;
}

function stadium(): string {
  const r = rng(6);
  const fans = Array.from({ length: 330 }, () => {
    const a = Math.PI * (1 + r());
    const k = 1 + r() * 0.62;
    const x = 200 + Math.cos(a) * 96 * k;
    const y = 250 + Math.sin(a) * 34 * k - (k - 1) * 66;
    const c = r();
    return `<rect x="${f(x)}" y="${f(y)}" width="3.400" height="5" fill="${c > 0.97 ? '#ffc629' : c > 0.94 ? '#0f8a4a' : c > 0.8 ? '#f4f1ee' : c > 0.5 ? '#e8323f' : '#a5101e'}"/>`;
  }).join('');
  const mast = (x: number, y: number, s: number) =>
    `<path d="M${x} ${y}V${y + 150}M${x + 7} ${y}V${y + 150}" stroke="#a9b7c0" stroke-width="2"/><path d="${Array.from({ length: 9 }, (_, i) => `M${x} ${y + 16 + i * 15}l7 ${i % 2 ? 15 : -15}`).join('')}" stroke="#727f88" stroke-width="1.200"/>
     <g transform="translate(${x + 3.5} ${y}) skewY(${s * 9})"><rect x="-21" y="-15" width="42" height="27" rx="2" fill="#2b343a"/>${[0, 1, 2, 3, 4].map((i) => [0, 1, 2].map((k) => `<circle cx="${-16 + i * 8}" cy="${-10 + k * 8.5}" r="3.100" fill="#fff"/>`).join('')).join('')}</g>
     <circle cx="${x + 3.5}" cy="${y}" r="62" fill="url(#ws-stadium-lamp)"/>`;
  return `
    <rect width="400" height="400" fill="url(#ws-stadium-sky)"/>
    <path d="M0 262Q200 326 400 262V420H0z" fill="#4a3026"/><path d="M0 318Q200 372 400 318V420H0z" fill="#a98050"/><path d="M0 336Q200 392 400 336V420H0z" fill="#4f5a62"/><path d="M0 372Q200 420 400 372V420H0z" fill="#1d1518"/>
    <ellipse cx="200" cy="262" rx="197" ry="36" fill="#232b30"/><path d="M3 262q197 74 394 0v8q-197 74 -394 0z" fill="#2f9a4c"/>
    ${mast(84, 98, 1)}${mast(306, 98, -1)}
    <path d="M36 176Q200 88 364 176L352 262Q200 170 48 262z" fill="#2b343a"/>
    <path d="M36 176Q200 88 364 176v-10Q200 72 36 166z" fill="#d3e4f0"/><path d="M36 178Q200 92 364 178v5Q200 98 36 183z" fill="#d3202f"/>
    ${fans}
    <path d="M118 236h164l52 50q-134 26 -268 0z" fill="#24833f"/>
    <g fill="#1a6a33"><path d="M112 242h176l7 7H105zM97 257h206l9 9H88zM78 275h244l11 11 -40 5H107l-40 -5z"/></g>
    <g fill="none" stroke="#f2fff4" stroke-width="2"><path d="M122 239h156l44 42q-122 20 -244 0zM102 258h196M160 239l-6 9h92l-6 -9"/><ellipse cx="200" cy="258" rx="30" ry="6"/></g>
    <g stroke="#fff" stroke-width="2.600" fill="none"><path d="M178 239v-20h44v20"/><path d="M178 226h44M178 232h44M186 219v20M194 219v20M202 219v20M210 219v20" stroke-width=".7"/></g>
    <g><g fill="#ff2f40"><path d="M147 262h8v13h-8zM232 247h6v10h-6zM262 266h8v14h-8zM186 272h9v15h-9z"/></g><g fill="#e9f2ff"><path d="M214 263h8v13h-8zM166 246h6v10h-6zM118 270h8v14h-8z"/></g><g fill="#6b4433"><circle cx="151" cy="259" r="3.200"/><circle cx="235" cy="244.500" r="2.600"/><circle cx="266" cy="263" r="3.300"/><circle cx="190.500" cy="268.500" r="3.600"/><circle cx="218" cy="260" r="3.200"/><circle cx="169" cy="243.500" r="2.600"/><circle cx="122" cy="267" r="3.300"/></g></g>
    <path d="M192 284Q214 232 232 254" fill="none" stroke="#fff8e0" stroke-width="1.600" stroke-dasharray="2 4"/><circle cx="219" cy="247" r="3.400" fill="#fff"/>`;
}

function room(): string {
  const r = rng(9);
  const px = (x: number, y: number, s: number, c: string, o = 1) =>
    `<rect x="${f(x)}" y="${f(y)}" width="${s}" height="${s}" fill="${c}" opacity="${o}"/>`;
  const stars = Array.from({ length: 46 }, () =>
    px(r() * 400, r() * 230, r() > 0.8 ? 4 : 2, '#fff', 0.35 + r() * 0.6),
  ).join('');
  const blocks = Array.from({ length: 6 }, (_, row) =>
    Array.from({ length: 15 }, (_, col) => {
      const x = col * 27 - 4;
      const bend = 26 * (1 - ((x - 187) / 200) ** 2);
      const y = 264 + bend + row * 25;
      const c = [
        ['#4f7050', '#3c5a42'],
        ['#6b4630', '#55361f'],
        ['#4a3563', '#40291c'],
        ['#40291c', '#33211a'],
        ['#1f1714', '#161110'],
        ['#161110', '#161110'],
      ][row][(col * 7 + row * 3) % 2];
      const gem =
        row > 1 && r() > 0.82
          ? px(x + 7, y + 7, 5, '#8ff5d0') + px(x + 15, y + 13, 5, '#ffb454')
          : '';
      return `<rect x="${f(x)}" y="${f(y)}" width="25.500" height="23.500" fill="${c}"/>${gem}`;
    }).join(''),
  ).join('');
  const lights = Array.from({ length: 9 }, (_, i) => {
    const c = ['#ffb454', '#ffd9a0', '#fff0c8', '#ffe08a'][i % 4];
    const y = Math.sin((i / 8) * Math.PI * 2) ** 2 * 7;
    return `<circle cx="${204 + i * 14}" cy="${f(110 + i * 7.4 + y)}" r="3.200" fill="${c}"/><circle cx="${196 - i * 14}" cy="${f(110 + i * 7.4 + y)}" r="3.200" fill="${c}"/>`;
  }).join('');
  return `
    <rect width="400" height="400" fill="url(#ws-room-sky)"/>${stars}
    <ellipse cx="200" cy="268" rx="190" ry="40" fill="#2c3a30"/>${blocks}
    <path d="M200 94L326 162v96L200 316 74 258v-96z" fill="#3a2418"/>
    <path d="M200 98L78 164v92l122 -58z" fill="#3f5040"/><path d="M200 98l122 66v92L200 198z" fill="#34453a"/>
    <path d="M200 198l122 58 -122 56 -122 -56z" fill="#b06f47"/><path d="M175 210l122 57M150 222l122 57M126 233l122 57M102 245l122 57" stroke="#8a5236" stroke-width="1.600"/>
    <path d="M200 92L74 160v5L200 98l126 67v-5z" fill="#b4683c"/>
    <path d="M176 136l-56 31v44l56 -29z" fill="#e9dcc0"/><path d="M173 141l-22 12v17l22 -12zM148 155l-24 13v18l24 -13zM173 163l-22 12v15l22 -11zM148 176l-24 13v15l24 -12z" fill="#2f5a63"/><path d="M124 197l7 -15 8 -4 9 6v7l-24 12zM151 184l6 -14 7 -3.500 9 8v4l-22 11z" fill="#14231f"/><circle cx="163" cy="154" r="4.500" fill="#fff3d0"/>
    <path d="M181 131q-10 26 -3 57l8 -5q-5 -30 3 -57zM118 165q8 26 -2 57l-8 4q8 -30 2 -56z" fill="#c4452c"/>
    ${lights}
    <path d="M226 166l62 32v5l-62 -31z" fill="#c98956"/><g>${['#ffb454', '#e0692f', '#5aa7a0', '#fbf4e4', '#5aa77a', '#b23a2c', '#3e6b55'].map((c, i) => `<path d="M${230 + i * 7.6} ${150 + i * 3.9}l6 3v${17 + (i % 3) * 1.5}l-6 -3z" fill="${c}"/>`).join('')}</g>
    <path d="M222 214l76 37v16l-34 16 -76 -38v-13z" fill="#7c4630"/><path d="M224 204l72 35 -34 17 -74 -36z" fill="#fbf4e4"/><path d="M206 209l55 27 -1 21 -72 -37z" fill="#f1e6cf"/><path d="M206 209l55 27 14 -7 -53 -26z" fill="#3e6b55"/><path d="M268 221l24 11 -13 7 -24 -12z" fill="#fffaf0"/><path d="M226 219q3 -13 17 -8 12 5 9 14 -14 4 -26 -6z" fill="#2a211c"/>
    <path d="M92 229l54 -26 24 11 -54 27z" fill="#c98956"/><path d="M95 231v23M116 241v24M167 216v20" stroke="#8f5338" stroke-width="4"/>
    <path d="M117 187l27 -13 14 7v31l-27 13 -14 -7z" fill="#8c3f26"/><path d="M133 195l22 -11v23l-22 11z" fill="#ec8338"/><path d="M133 212l22 -11v6l-22 11z" fill="#4a2020"/><circle cx="148" cy="197" r="4" fill="#fff0b8"/><path d="M138 210v-6l4 -2v6z" fill="#a8443a"/>
    <circle cx="144" cy="201" r="44" fill="url(#ws-room-tv)"/>
    <ellipse cx="200" cy="272" rx="50" ry="22" fill="#8c2b20"/><ellipse cx="200" cy="272" rx="40" ry="17.500" fill="#e9c27a"/><ellipse cx="200" cy="272" rx="31" ry="13.500" fill="#2f6b4a"/><ellipse cx="200" cy="272" rx="22" ry="9.500" fill="#1d2a24"/>
    <ellipse cx="200" cy="271" rx="27" ry="11" fill="none" stroke="#a8ffe0" stroke-width="2"/>
    <circle cx="200" cy="236" r="62" fill="url(#ws-room-gem)"/>
    <path d="M200 206l14 26 -14 27 -14 -27z" fill="#8ff5d0"/><path d="M200 206l14 26 -14 6z" fill="#e6ffff"/><path d="M200 259l14 -27 -14 6z" fill="#f5d08a"/><path d="M200 206l-14 26 14 6z" fill="#d4fff0"/>
    ${[
      [178, 226],
      [222, 246],
      [174, 250],
      [226, 222],
      [186, 204],
      [214, 196],
    ]
      .map(([x, y], i) => px(x, y, i % 2 ? 4 : 5, i % 3 ? '#b8ffe4' : '#ffd08a'))
      .join('')}
    <path d="M88 262v-54" stroke="#c79a62" stroke-width="3"/><path d="M80 190h16l6 19H74z" fill="#ffd58a"/><circle cx="88" cy="200" r="56" fill="url(#ws-room-lamp)"/>`;
}

function page(): string {
  const rows = [0, 1, 2, 3]
    .map((i) => {
      const y = 226 + i * 22;
      return `<path d="M146 ${y - 5}h108" stroke="#c3cad5"/><path d="M146 ${y}h18v12h-18z" fill="${['#cfd8ee', '#f3d9c6', '#e9d3dc', '#d3e4d6'][i]}"/><path d="M171 ${y + 3}h${[42, 30, 46, 36][i]}" stroke="#141c2b" stroke-width="4"/><path d="M171 ${y + 10}h66" stroke="#9aa3b2" stroke-width="2"/>`;
    })
    .join('');
  return `
    <rect width="400" height="400" fill="url(#ws-page-sky)"/>
    <path d="M0 292Q200 240 400 292V420H0z" fill="#f1f3f6"/>
    <path d="M0 330Q200 392 400 330V420H0z" fill="#dfe3ea"/>
    <ellipse cx="222" cy="318" rx="98" ry="13" fill="#141c2b" opacity=".12"/>
    <path d="M130 88h140v228H130z" fill="#fff" stroke="#c3cad5" stroke-width="1.5"/>
    <path d="M146 116h50M146 136h84" stroke="#141c2b" stroke-width="12"/>
    <path d="M146 158h104M146 168h96M146 178h60" stroke="#7a8496" stroke-width="3.5"/>
    <path d="M146 190h38v13h-38z" fill="#2442c9"/>${rows}`;
}

const stops = (list: [number, string, number?][]) =>
  list
    .map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join('');
const glow = (id: string, c: string, a: number) =>
  `<radialGradient id="${id}">${stops([
    [0, c, a],
    [0.4, c, a * 0.35],
    [1, c, 0],
  ])}</radialGradient>`;
const sky = (id: string, list: [number, string][]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops(list)}</linearGradient>`;

const ART: Record<WorldId, { draw: () => string; defs: string; tint: string; shade: string }> = {
  'drawing-office': {
    draw: office,
    tint: '#5f78b8',
    shade: '#5a6c96',
    defs: sky('ws-office-sky', [
      [0, '#f4f7fc'],
      [0.6, '#bccbe2'],
    ]),
  },
  'first-light': {
    draw: coast,
    tint: '#ffd3bd',
    shade: '#7a3a52',
    defs:
      sky('ws-coast-sky', [
        [0, '#54417f'],
        [0.24, '#a2628f'],
        [0.42, '#f27a7a'],
        [0.56, '#ffc58a'],
      ]) + glow('ws-coast-sun', '#ffe2a0', 0.95),
  },
  matchday: {
    draw: stadium,
    tint: '#d3e4f0',
    shade: '#000',
    defs:
      sky('ws-stadium-sky', [
        [0, '#080d11'],
        [0.35, '#26343e'],
        [0.62, '#7b92a0'],
      ]) + glow('ws-stadium-lamp', '#e4f1ff', 0.85),
  },
  'save-point': {
    draw: room,
    tint: '#ffd9a0',
    shade: '#05030f',
    defs:
      sky('ws-room-sky', [
        [0, '#070d0e'],
        [0.4, '#17292a'],
        [0.68, '#4a5a4a'],
      ]) +
      glow('ws-room-tv', '#ff9a4a', 0.4) +
      glow('ws-room-gem', '#5fe0b4', 0.7) +
      glow('ws-room-lamp', '#ffb454', 0.7),
  },
  simple: {
    draw: page,
    tint: '#8d97a8',
    shade: '#7a8496',
    defs: sky('ws-page-sky', [
      [0, '#f4f6f9'],
      [0.7, '#d5dae2'],
    ]),
  },
};

export function marbleArt(id: WorldId): string {
  const a = ART[id];
  const k = `ws-${id}`;
  return `<svg viewBox="0 0 400 400" aria-hidden="true" focusable="false">
    <defs>${a.defs}
      <clipPath id="${k}-ball"><circle cx="200" cy="200" r="197"/></clipPath>
      <radialGradient id="${k}-rim" cx="50%" cy="50%" r="50%">${stops([
        [0.72, a.shade, 0],
        [0.93, a.shade, 0.35],
        [1, a.shade, 0.7],
      ])}</radialGradient>
      <linearGradient id="${k}-pane" x1="0" y1="0" x2="1" y2="1">${stops([
        [0, '#fff', 0.85],
        [1, '#fff', 0.12],
      ])}</linearGradient>
    </defs>
    <g clip-path="url(#${k}-ball)">${a.draw()}<circle cx="200" cy="200" r="198" fill="url(#${k}-rim)"/></g>
    <circle cx="200" cy="200" r="196.500" fill="none" stroke="${a.tint}" stroke-width="3" opacity=".85"/>
    <path d="M47 268A168 168 0 0 0 330 316 190 190 0 0 1 47 268z" fill="#fff" opacity=".16"/>
    <path d="M66 126q24 -50 66 -72l9 24q-32 18 -50 56zM141 50q12 -6 25 -9l6 25q-11 2 -22 7zM62 138l24 7q-6 14 -8 28l-25 -3q2 -17 9 -32z" fill="url(#${k}-pane)"/>
  </svg>`;
}
