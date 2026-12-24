// Scope Creek: the one-button game on the monitor. Ride for home at sundown, jump whatever scope
// creep rolls across the trail, jump again in the air, and grab a minus to cut everything on screen.
// It rides itself until somebody presses Jump.
import { rng } from '../kit';
import { drawText, sprite } from './pixel';

export const GAME_W = 176;
export const GAME_H = 108;
const GROUND = 88;
/** Left edge of the horse, and the part of it that can hit things. */
const HORSE_X = 24;
const [TAIL, CHEST] = [HORSE_X + 5, HORSE_X + 17];

const PAL: Record<string, string> = {
  h: '#a5562c',
  H: '#74371d',
  m: '#1d1210',
  t: '#d9a860',
  b: '#f0dcae',
  B: '#6b2318',
  s: '#e0a477',
  r: '#d8412c',
  g: '#3f6f86',
  k: '#2a1614',
  c: '#4f7a4a',
  C: '#7da35c',
  y: '#ffd069',
  Y: '#c9853a',
  w: '#fff3d6',
};

const RIDER = [
  '.........bbb..........',
  '.........bbb..........',
  '.......BBBBBBB........',
  '.........sss..........',
  '......r.rrrr.....h.h..',
  '.......rgggg....mhhh..',
  '........ggggss.mhhkhh.',
  '........gggg..mhhhhhhh',
  '.mm.....tkkt.mhhhh.hhh',
  'mmmmhhhhtkkthhhhh.....',
  'mm.hhhhhtkkthhhhh.....',
  'm..hhhhhhkkhhhhh......',
];
const LEGS = [
  // Gathered, stretched out, and tucked up over a jump.
  [
    '...hhhhHHHHhhhhh......',
    '...hhh......hhh.......',
    '....HhH....HhH........',
    '......h...hH..........',
    '.....kk...kk..........',
  ],
  [
    '...hhhhHHHHhhhhh......',
    '..hhh........hhhh.....',
    '.hhH..........HHhh....',
    'hH...............hh...',
    'k.................kk..',
  ],
  [
    '...hhhhHHHHhhhhh......',
    '..hhhh......hhhhh.....',
    '.hH.HH.......HH.hk....',
    'kk.kk.........kk......',
  ],
];
// Scope creep: a tumbleweed that picks up more on every roll.
const WEED = [
  ['..YyYy..', '.yY.yYy.', 'YyYyY.yY', 'y.YwwYyy', 'YyYwwy.Y', 'yY.yYyYy', '.yYy.Yy.', '..yYyY..'],
  ['..yYyY..', '.Yy.YyY.', 'yYyww.Yy', 'Y.yww.yY', 'yYy.yYyy', 'YyYyY.yY', '.Y.yYyY.', '..YyYy..'],
];
const CACTUS = [
  '...cC....',
  '...cC....',
  '...cC..c.',
  'c..cC.cC.',
  'cC.cC.cC.',
  'cC.cC.cC.',
  'cC.cCccC.',
  'cCccCcC..',
  '.cCcC....',
  '...cC....',
  '...cC....',
  '...cC....',
  '...cC....',
  '...cC....',
  '...cC....',
];
const CROW = [
  ['k......k', 'kk....kk', '.kkkkkk.', 'ykkkkk..', '...kk...'],
  ['........', '...kk...', '.kkkkkk.', 'ykkkkkkk', '.kk..kk.'],
];

interface Thing {
  kind: 'creep' | 'tall' | 'bird' | 'minus';
  x: number;
  y: number;
  w: number;
  h: number;
  scored: boolean;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  c: string;
}

export class ScopeCreek {
  mode: 'demo' | 'play' | 'over' = 'demo';
  score = 0;
  best = 0;
  /** Seconds since the last fall. */
  since = 0;
  /** Jolt for the real monitor when something happens on screen. */
  jolt = 0;
  private y = GROUND;
  private vy = 0;
  private jumps = 0;
  private dist = 0;
  private speed = 78;
  private next = 90;
  private things: Thing[] = [];
  private bits: Bit[] = [];
  private flash = 0;
  private acc = 0;
  private rand = rng(17);
  private said = '';
  private saidFor = 0;

  constructor(private onOver: (score: number, best: number) => void) {}

  jump(): void {
    if (this.mode === 'over' && this.since < 0.45) return;
    if (this.mode !== 'play') {
      this.reset();
      this.mode = 'play';
      this.say('RIDE');
    }
    this.leap();
  }

  demo(): void {
    this.reset();
    this.mode = 'demo';
  }

  private leap(): void {
    if (this.jumps >= 2) return;
    this.vy = this.jumps === 0 ? -188 : -164;
    this.jumps++;
    for (let i = 0; i < 6; i++) this.bit(TAIL + 2, this.y, '#e2a86b', 40);
  }

  private reset(): void {
    this.y = GROUND;
    this.vy = 0;
    this.jumps = 0;
    this.dist = 0;
    this.score = 0;
    this.speed = 78;
    this.next = 120;
    this.things = [];
    this.bits = [];
  }

  private say(s: string): void {
    this.said = s;
    this.saidFor = 0.9;
  }

  private bit(x: number, y: number, c: string, v: number): void {
    const a = this.rand() * Math.PI * 2;
    this.bits.push({
      x,
      y,
      vx: Math.cos(a) * v * this.rand(),
      vy: Math.sin(a) * v * this.rand() - v * 0.4,
      life: 0.3 + this.rand() * 0.4,
      c,
    });
  }

  private spawn(): void {
    const r = this.rand();
    const hard = Math.min(1, this.score / 50);
    const put = (kind: Thing['kind'], w: number, h: number, up = 0, dx = 0) =>
      this.things.push({ kind, x: GAME_W + 6 + dx, y: GROUND - h - up, w, h, scored: false });
    if (r < 0.09 && this.score > 4) put('minus', 9, 9, 24 + this.rand() * 14);
    else if (r < 0.42 - hard * 0.12) put('creep', 8, 8);
    else if (r < 0.66) put('tall', 9, 15);
    else if (r < 0.84) {
      put('creep', 8, 8);
      put('creep', 8, 8, 0, 9);
    } else put('bird', 8, 5, 24 + Math.round(this.rand()) * 9);
    this.next = this.speed * (0.78 + this.rand() * 0.75) + 32;
  }

  step(dt: number): void {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc > 1 / 120) {
      this.acc -= 1 / 120;
      this.tick(1 / 120);
    }
  }

  private tick(dt: number): void {
    this.since += dt;
    this.flash = Math.max(0, this.flash - dt * 4);
    this.jolt = Math.max(0, this.jolt - dt * 5);
    this.saidFor -= dt;
    for (const b of this.bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 220 * dt;
      b.life -= dt;
    }
    if (this.bits.length) this.bits = this.bits.filter((b) => b.life > 0);
    if (this.mode === 'over') return;

    if (this.mode === 'play') this.speed = Math.min(168, this.speed + dt * 1.9);
    this.dist += this.speed * dt;
    this.next -= this.speed * dt;
    if (this.next <= 0) this.spawn();

    this.vy += 580 * dt;
    this.y += this.vy * dt;
    if (this.y >= GROUND) {
      if (this.jumps) for (let i = 0; i < 5; i++) this.bit(TAIL + 6, GROUND, '#c98850', 30);
      this.y = GROUND;
      this.vy = 0;
      this.jumps = 0;
    }

    for (const o of this.things) {
      o.x -= (this.speed + (o.kind === 'bird' ? 16 : 0)) * dt;
      if (this.mode === 'demo' && (o.kind === 'creep' || o.kind === 'tall')) {
        const gap = o.x - CHEST;
        if (gap > 0 && gap < this.speed * 0.13 && !this.jumps) this.leap();
      }
      const hit = o.x < CHEST && o.x + o.w > TAIL && o.y < this.y - 2 && o.y + o.h > this.y - 13;
      if (hit && o.kind === 'minus') {
        o.x = -99;
        this.cut();
      } else if (hit && this.mode === 'play') {
        this.fall();
        return;
      }
      if (!o.scored && o.x + o.w < TAIL && o.kind !== 'minus' && o.x > -90) {
        o.scored = true;
        if (this.mode === 'play') {
          this.score++;
          if (this.score % 10 === 0)
            this.say(['STILL SIMPLE', 'GOOD HORSE', 'NO MANUAL'][(this.score / 10 - 1) % 3]);
        }
      }
    }
    this.things = this.things.filter((o) => o.x > -30);
  }

  /** The minus: takes everything away, which is the whole idea. */
  private cut(): void {
    for (const o of this.things) {
      if (o.kind === 'minus' || o.x < 0) continue;
      for (let i = 0; i < 12; i++) this.bit(o.x + 4, o.y + 4, i % 2 ? '#ffd069' : '#fff3d6', 90);
      if (this.mode === 'play') this.score++;
      o.x = -99;
      o.scored = true;
    }
    this.next += 40;
    this.flash = 0.8;
    this.jolt = 0.5;
    this.say('CUT!');
  }

  private fall(): void {
    this.mode = 'over';
    this.since = 0;
    this.flash = 1;
    this.jolt = 1;
    const record = this.score > this.best;
    this.best = Math.max(this.best, this.score);
    for (let i = 0; i < 26; i++)
      this.bit(HORSE_X + 10, this.y - 8, ['#a5562c', '#ffd069', '#e2a86b'][i % 3], 110);
    this.said = record ? 'NEW BEST' : '';
    this.onOver(this.score, this.best);
  }

  draw(g: CanvasRenderingContext2D, seated: boolean): void {
    const d = this.dist;
    const box = (c: string, x: number, y: number, w: number, h: number) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    box('#2b1830', 0, 0, GAME_W, GAME_H);
    // Sundown in five flat bands with a checker between them.
    ['#4d2140', '#8a2f3f', '#c94f35', '#ec8338', '#ffbd5b'].forEach((c, i) => {
      const y = 14 + i * 12;
      box(c, 0, y, GAME_W, GAME_H);
      for (let x = i % 2; x < GAME_W; x += 2) g.fillRect(x, y - 1, 1, 1);
      for (let x = 0; x < GAME_W; x += 4) g.fillRect(x + (i % 2) * 2, y - 3, 1, 1);
    });
    // The sun, wide and low, with two bars of haze across it.
    for (let k = -15; k <= 15; k++) {
      const w = Math.round(Math.sqrt(15.5 * 15.5 - k * k));
      if (k !== 5 && k !== 9) box('#fff0b8', 118 - w, 62 + k, w * 2, 1);
    }
    const strip = (speed: number, period: number, f: (x: number, i: number) => void) => {
      const o = d * speed;
      for (let i = Math.floor(o / period) - 1; i * period - o < GAME_W + 10; i++)
        f(Math.round(i * period - o), i);
    };
    // Far mesas: flat tops, a step, a skirt of scree.
    strip(0.05, 74, (x, i) => {
      const h = 17 + ((i * 7) & 7);
      const w = 30 + ((i * 5) & 15);
      box('#a8443a', x, GROUND - h, w, h);
      box('#a8443a', x + w, GROUND - h + 6, 7, h);
      for (let k = 0; k < 8; k++) box('#a8443a', x - k * 2, GROUND - 8 + k, w + 8 + k * 4, 1);
      box('#c75c3e', x, GROUND - h, w, 1);
    });
    // Nearer buttes in shade.
    strip(0.14, 58, (x, i) => {
      const h = 8 + ((i * 5) & 7);
      const w = 9 + ((i * 3) & 7);
      box('#682a34', x + 8, GROUND - 6 - h, w, h);
      for (let k = 0; k < 6; k++) box('#682a34', x + 6 - k * 3, GROUND - 6 + k, w + 4 + k * 6, 1);
    });
    // Fence posts with one sagging wire.
    strip(0.45, 32, (x) => {
      box('#3b1a24', x, GROUND - 10, 2, 10);
      for (let k = 0; k < 32; k++)
        box('#3b1a24', x + k, GROUND - 8 + Math.round(Math.sin((k / 32) * Math.PI) * 2), 1, 1);
    });
    box('#4a2020', 0, GROUND, GAME_W, 20);
    box('#e07a3a', 0, GROUND, GAME_W, 1);
    strip(1, 16, (x, i) => {
      box('#6d3226', x, GROUND + 4 + ((i * 3) & 3), 7, 1);
      box('#8d4a2e', x + 9, GROUND + 10 + ((i * 5) & 3), 4, 1);
    });

    for (const o of this.things) {
      if (o.kind === 'creep') {
        const roll = Math.floor(o.x / 7) & 1;
        sprite(g, WEED[roll], PAL, o.x, o.y - (Math.floor(o.x / 14) & 1));
      } else if (o.kind === 'tall') sprite(g, CACTUS, PAL, o.x, o.y);
      else if (o.kind === 'bird') sprite(g, CROW[Math.floor(d / 12) % 2], PAL, o.x, o.y);
      else {
        box('#fff3d6', Math.round(o.x), Math.round(o.y), 9, 9);
        box('#d8412c', Math.round(o.x) + 1, Math.round(o.y) + 1, 7, 7);
        box('#fff3d6', Math.round(o.x) + 2, Math.round(o.y) + 4, 5, 1);
      }
    }
    if (this.mode !== 'over') {
      const legs = this.jumps ? 2 : Math.floor(d / 11) % 2;
      const y = Math.round(this.y) - 17 + (legs === 1 ? 1 : 0);
      sprite(g, LEGS[legs], PAL, HORSE_X, y + 12 - (legs === 1 ? 1 : 0));
      sprite(g, RIDER, PAL, HORSE_X, y);
    }
    for (const b of this.bits) box(b.c, Math.round(b.x), Math.round(b.y), 2, 2);

    if (this.mode === 'demo') {
      box('#2b1218', 32, 10, 112, 19);
      box('#e07a3a', 32, 10, 112, 1);
      box('#e07a3a', 32, 28, 112, 1);
      drawText(g, 'SCOPE CREEK', GAME_W / 2, 15, '#ffd069', 2, 'centre');
      if (Math.floor(d / 60) % 2 === 0)
        drawText(g, 'PRESS JUMP', GAME_W / 2, 35, '#fff3d6', 1, 'centre');
    } else {
      drawText(g, `${this.score}`, 8, 7, '#fff3d6', 2);
      drawText(g, `BEST ${this.best}`, GAME_W - 8, 7, '#ffd069', 1, 'right');
      if (this.saidFor > 0 && this.mode === 'play')
        drawText(g, this.said, GAME_W / 2, 24, '#fff3d6', 2, 'centre');
    }
    if (this.mode === 'over') {
      box('#2b1218', 24, 26, 128, 44);
      box('#e07a3a', 24, 26, 128, 1);
      box('#e07a3a', 24, 69, 128, 1);
      drawText(g, 'SCOPE CREPT', GAME_W / 2, 32, '#ffd069', 2, 'centre');
      drawText(g, this.said || `YOU JUMPED ${this.score}`, GAME_W / 2, 47, '#fff3d6', 1, 'centre');
      if (this.since > 0.45 && seated)
        drawText(g, 'JUMP TO RIDE AGAIN', GAME_W / 2, 58, '#f0a860', 1, 'centre');
    }
    if (this.flash > 0) box(`rgba(255,243,214,${this.flash * 0.7})`, 0, 0, GAME_W, GAME_H);
  }
}
