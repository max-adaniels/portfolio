// iPhone WebKit stalls on the first play of some MP4s (it needed play, pause, play on a real
// iPhone). These checks pin the encoding that starts cleanly there: one video and one audio
// track, no B-frames, a constant frame rate, and a keyframe at least every 2 seconds.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

type Box = { type: string; start: number; end: number };

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

function boxes(buf: Buffer, start: number, end: number): Box[] {
  const out: Box[] = [];
  let i = start;
  while (i + 8 <= end) {
    let size = buf.readUInt32BE(i);
    const type = buf.toString('latin1', i + 4, i + 8);
    let header = 8;
    if (size === 1) {
      size = Number(buf.readBigUInt64BE(i + 8));
      header = 16;
    } else if (size === 0) size = end - i;
    if (size < header) break;
    out.push({ type, start: i + header, end: i + size });
    i += size;
  }
  return out;
}

const child = (buf: Buffer, box: Box, type: string) =>
  boxes(buf, box.start, box.end).find((b) => b.type === type);

function path(buf: Buffer, box: Box, types: string[]): Box | undefined {
  let cur: Box | undefined = box;
  for (const t of types) {
    if (!cur || !CONTAINERS.has(cur.type)) return undefined;
    cur = child(buf, cur, t);
  }
  return cur;
}

const root = 'public/video';
const videos = readdirSync(root).map((dir) => join(root, dir, 'demo.mp4'));

describe.each(videos)('%s', (file) => {
  const buf = readFileSync(file);
  const moov = boxes(buf, 0, buf.length).find((b) => b.type === 'moov')!;
  const traks = boxes(buf, moov.start, moov.end).filter((b) => b.type === 'trak');
  const handler = (trak: Box) => {
    const hdlr = path(buf, trak, ['mdia', 'hdlr'])!;
    return buf.toString('latin1', hdlr.start + 8, hdlr.start + 12);
  };
  const video = traks.find((t) => handler(t) === 'vide')!;
  const stbl = path(buf, video, ['mdia', 'minf', 'stbl'])!;

  test('has exactly one video and one audio track', () => {
    expect(traks.map(handler).sort()).toEqual(['soun', 'vide']);
  });

  test('has no B-frames (no composition offsets)', () => {
    expect(child(buf, stbl, 'ctts')).toBeUndefined();
  });

  test('has a constant frame rate', () => {
    const stts = child(buf, stbl, 'stts')!;
    expect(buf.readUInt32BE(stts.start + 4), 'stts entries').toBe(1);
  });

  test('has a keyframe at least every 2 seconds', () => {
    const mdhd = path(buf, video, ['mdia', 'mdhd'])!;
    const timescale = buf.readUInt32BE(mdhd.start + (buf[mdhd.start] === 1 ? 20 : 12));
    const stts = child(buf, stbl, 'stts')!;
    const delta = buf.readUInt32BE(stts.start + 12);
    const fps = timescale / delta;
    const stss = child(buf, stbl, 'stss')!;
    const count = buf.readUInt32BE(stss.start + 4);
    const keys = Array.from({ length: count }, (_, k) => buf.readUInt32BE(stss.start + 8 + k * 4));
    const gaps = keys.slice(1).map((n, k) => n - keys[k]);
    expect(Math.max(...gaps) / fps).toBeLessThanOrEqual(2);
  });
});
