import type { ImageFunction } from 'astro/content/config';
import { z } from 'astro/zod';

export const PROJECT_SLUGS = [
  'smart-hydro',
  'odyssey',
  'beautiful-you',
  'wishwreath',
  'stride',
] as const;
export type ProjectSlug = (typeof PROJECT_SLUGS)[number];

export const PROJECT_STATUSES = ['live', 'launching', 'in-progress', 'complete'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

// Astro's image() helper; its output is the image's metadata (src, width, height, format).
type ImageFn = ImageFunction;

/** Draft placeholder accepted wherever a fact is still missing (F19 blocks it at launch). */
const TBD = z.literal('TBD');
const urlOrTbd = z.union([z.url(), TBD]);
const emailOrTbd = z.union([z.email(), TBD]);
const alt = z.string().trim().min(1, 'Alt text is required');

const imageWithAlt = (image: ImageFn) => z.object({ src: image(), alt });

export const siteSchema = z.object({
  name: z.string().min(1),
  positioning: z.string().max(90),
  whatIDo: z.string().max(160),
  principles: z.array(z.object({ title: z.string().max(40), body: z.string().max(140) })).length(3),
  email: emailOrTbd,
  linkedin: urlOrTbd,
  github: z.url(),
  siteRepo: z.url(),
  location: z.string().min(1),
  cvPath: z.string().startsWith('/'),
  contactMicrocopy: z.string().min(1),
  footerLines: z.array(z.string().min(1)).min(1),
  easterEggs: z.object({
    copyrightTooltip: z.string().min(1),
    notFoundTitle: z.string().min(1),
    notFoundLine: z.string().min(1),
    consoleMessage: z.string().min(1),
  }),
});

export const pageSchema = (image: ImageFn) =>
  z.object({
    title: z.string().min(1),
    description: z.string().max(160),
    photo: imageWithAlt(image).optional(),
  });

export const projectSchema = (image: ImageFn) =>
  z
    .object({
      slug: z.enum(PROJECT_SLUGS),
      title: z.string().min(1),
      order: z.number().int().min(1).max(99),
      outcome: z.string().min(1).max(110),
      summary: z.string().min(1).max(280),
      kind: z.array(z.enum(['web', 'mobile', 'iot', 'hardware', 'ai'])).min(1),
      year: z.number().int(),
      status: z.enum(PROJECT_STATUSES),
      team: z
        .object({
          size: z.number().int().min(1),
          context: z.string().optional(),
          myPart: z.array(z.string().min(1)).default([]),
        })
        .refine((t) => t.size === 1 || t.myPart.length > 0, 'Team projects must list myPart'),
      client: z.object({ name: z.string().min(1), permission: z.boolean() }).optional(),
      links: z
        .object({
          live: urlOrTbd.optional(),
          repo: urlOrTbd.optional(),
          repoNote: z.string().min(1).optional(),
          video: urlOrTbd.optional(),
        })
        .default({}),
      thumbnail: imageWithAlt(image),
      hero: imageWithAlt(image),
      stack: z.array(z.string().min(1)).min(1),
      decisions: z.array(z.string().min(1)).optional(),
      metrics: z
        .array(
          z.object({
            label: z.string().min(1),
            value: z.string().min(1),
            source: z.string().min(1),
          }),
        )
        .optional(),
      videos: z
        .array(
          z.object({
            mp4: z.string().min(1),
            webm: z.string().optional(),
            poster: image(),
            captions: z.string().optional(),
            durationSec: z.number().int().min(1),
            title: z.string().min(1),
          }),
        )
        .optional(),
      beforeAfter: z
        .array(
          z.object({
            before: image(),
            after: image(),
            alt,
            viewport: z.enum(['desktop', 'mobile']),
            url: z.string().min(1),
          }),
        )
        .optional(),
      argument: z
        .array(
          z.object({
            topic: z.enum(['Icon', 'Colour', 'Type']),
            mine: z.string().min(1),
            theirs: z.string().min(1),
            final: z.string().min(1),
            verdict: z.enum(['Conceded', 'Won', 'Blended']),
          }),
        )
        .optional(),
    })
    .refine((p) => p.status !== 'live' || Boolean(p.links.live), {
      error: 'status "live" requires links.live',
      path: ['links', 'live'],
    });

/** Cross-entry checks the per-entry schema can't do: unique order and slug. */
export function projectCollectionRefinement(projects: { slug: string; order: number }[]): string[] {
  const errors: string[] = [];
  const seenOrder = new Map<number, string>();
  const seenSlug = new Set<string>();
  for (const p of projects) {
    if (seenSlug.has(p.slug)) errors.push(`Duplicate slug ${p.slug}`);
    seenSlug.add(p.slug);
    const other = seenOrder.get(p.order);
    if (other) errors.push(`Duplicate order ${p.order}: ${other} and ${p.slug}`);
    else seenOrder.set(p.order, p.slug);
  }
  return errors;
}

type Stubbed<T extends (image: ImageFn) => z.ZodType> = z.infer<ReturnType<T>>;
export type Site = z.infer<typeof siteSchema>;
export type Project = Stubbed<typeof projectSchema>;
export type Page = Stubbed<typeof pageSchema>;
