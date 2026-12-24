// Part names beside a model, each with a leader line that follows its part. Real text in the
// overlay layer, so it is as sharp as the rest of the page.
import { Vector3, type PerspectiveCamera } from 'three';
import { clamp } from '../kit';
import type { Callout } from './exhibit';
import type { InkModel } from './ink';

const SVG = 'http://www.w3.org/2000/svg';

interface Item {
  c: Callout;
  el: HTMLElement;
  line: SVGPathElement;
  dot: SVGCircleElement;
  w: number;
  y: number;
  ax: number;
  ay: number;
  on: number;
}

export interface Area {
  /** Centre of the stage and half the width kept clear for the model, in CSS pixels. */
  cx: number;
  half: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export class Labels {
  private items: Item[];
  private box = document.createElement('div');
  private p = new Vector3();
  private shown = false;

  constructor(
    host: HTMLElement,
    private model: InkModel,
    callouts: Callout[],
  ) {
    this.box.className = 'callouts';
    const svg = document.createElementNS(SVG, 'svg');
    this.box.append(svg);
    this.items = callouts.map((c) => {
      const el = document.createElement('span');
      el.className = `callout is-${c.side}`;
      el.textContent = typeof c.text === 'string' ? c.text : c.text();
      const line = document.createElementNS(SVG, 'path');
      const dot = document.createElementNS(SVG, 'circle');
      dot.setAttribute('r', '2.5');
      svg.append(line, dot);
      this.box.append(el);
      return { c, el, line, dot, w: 0, y: 0, ax: 0, ay: 0, on: 1 };
    });
    this.box.style.visibility = 'hidden';
    host.append(this.box);
  }

  update(
    alpha: number,
    cam: PerspectiveCamera,
    w: number,
    h: number,
    a: Area,
    phone: boolean,
  ): void {
    const show = alpha > 0.02;
    if (show !== this.shown) {
      this.shown = show;
      this.box.style.visibility = show ? 'visible' : 'hidden';
    }
    if (!show) return;
    this.box.style.opacity = alpha.toFixed(3);
    for (const side of ['left', 'right'] as const) {
      const list = this.items.filter((i) => i.c.side === side);
      for (const i of list) {
        if (typeof i.c.text !== 'string') {
          const t = i.c.text();
          if (t !== i.el.textContent) {
            i.el.textContent = t;
            i.w = 0;
          }
        }
        if (!i.w) i.w = i.el.offsetWidth;
        this.model.worldPoint(i.c.part, i.c.at, this.p).project(cam);
        i.ax = (this.p.x * 0.5 + 0.5) * w;
        i.ay = (0.5 - this.p.y * 0.5) * h;
        i.y = i.ay;
        i.on = phone && !i.c.phone ? 0 : clamp(i.c.show?.() ?? 1);
      }
      const live = list.filter((i) => i.on > 0.02).sort((p, q) => p.y - q.y);
      const gap = phone ? 22 : 30;
      live.forEach((i, k) => {
        i.y = Math.max(i.y, k ? live[k - 1].y + gap : a.top);
      });
      for (let k = live.length - 1; k >= 0; k--)
        live[k].y = Math.min(live[k].y, k === live.length - 1 ? a.bottom : live[k + 1].y - gap);
      for (const i of list) {
        const vis = i.on > 0.02;
        i.el.style.opacity = i.line.style.opacity = i.dot.style.opacity = i.on.toFixed(2);
        if (!vis) continue;
        const s = side === 'left' ? -1 : 1;
        let x = a.cx + s * a.half;
        x = side === 'left' ? Math.max(x, a.left + i.w) : Math.min(x, a.right - i.w);
        const tx = side === 'left' ? x - i.w : x;
        i.el.style.transform = `translate(${tx.toFixed(1)}px, ${(i.y - 10).toFixed(1)}px)`;
        const end = x - s * 6;
        const elbow = x - s * 22;
        i.line.setAttribute(
          'd',
          `M${end.toFixed(1)} ${i.y.toFixed(1)}H${elbow.toFixed(1)}L${i.ax.toFixed(1)} ${i.ay.toFixed(1)}`,
        );
        i.dot.setAttribute('cx', i.ax.toFixed(1));
        i.dot.setAttribute('cy', i.ay.toFixed(1));
      }
    }
  }

  /** Text widths depend on the font size, which changes with the window. */
  remeasure(): void {
    this.items.forEach((i) => (i.w = 0));
  }
}
