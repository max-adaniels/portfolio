// Social cards (F17): 1200×630 PNGs built once at build time. satori draws SVG, sharp makes the PNG.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import satori from 'satori';
import sharp from 'sharp';
import { getProjects, getSite } from '../../lib/content';

const font = (file: string) => readFileSync(join(process.cwd(), 'src/assets/og', file));

export const getStaticPaths = (async () => {
  const site = await getSite();
  const projects = await getProjects();
  return [
    { params: { slug: 'home' }, props: { title: site.name, line: site.positioning } },
    {
      params: { slug: 'about' },
      props: { title: 'How I work', line: `${site.name} · ${site.contactMicrocopy}` },
    },
    ...projects.map((p) => ({
      params: { slug: p.slug },
      props: { title: p.title, line: p.outcome },
    })),
  ];
}) satisfies GetStaticPaths;

const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({
  type,
  props: { style, children },
});

export const GET: APIRoute = async ({ props }) => {
  const { title, line } = props as { title: string; line: string };
  const card = h(
    'div',
    {
      // satori sizes the content box: 1040×470 + 80 padding = 1200×630.
      width: 1040,
      height: 470,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: 80,
      background: '#f2f4f7',
      color: '#141c2b',
    },
    [
      // A short stretch of the home page's route line.
      h('div', { width: 240, height: 6, borderRadius: 3, background: '#2442c9' }),
      h('div', { display: 'flex', flexDirection: 'column' }, [
        h('div', { fontFamily: 'Archivo', fontWeight: 800, fontSize: 80, lineHeight: 1.05 }, title),
        h(
          'div',
          {
            marginTop: 28,
            fontFamily: 'Atkinson',
            fontSize: 36,
            lineHeight: 1.35,
            color: '#4b5568',
            width: 960,
          },
          line,
        ),
      ]),
    ],
  );
  const svg = await satori(card as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Archivo', data: font('Archivo-Expanded-800.ttf'), weight: 800, style: 'normal' },
      {
        name: 'Atkinson',
        data: font('atkinson-hyperlegible-next-latin-400-normal.woff'),
        weight: 400,
        style: 'normal',
      },
    ],
  });
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
