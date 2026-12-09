import { KIND_LABELS, STATUS_LABELS } from './labels';
import { mainLink, sortByOrder, type MainLink } from './projects';
import type { Project, ProjectSlug } from './schemas';

export interface LightboxItem {
  slug: ProjectSlug;
  title: string;
  tags: string[];
  summary: string;
  image: { src: string; srcset: string; sizes: string; width: number; height: number; alt: string };
  mainLink: MainLink | null;
  note: string | null;
  href: string;
}

/** The JSON the home page embeds for the project lightbox (F22). */
export function toLightboxItems(
  projects: Array<Project & { heroImage: LightboxItem['image'] }>,
): LightboxItem[] {
  return sortByOrder(projects).map((p) => {
    const { link, note } = mainLink(p);
    const status = STATUS_LABELS[p.status];
    return {
      slug: p.slug,
      title: p.title,
      tags: [
        ...p.kind.map((k) => KIND_LABELS[k] ?? k),
        String(p.year),
        ...(status ? [status] : []),
      ],
      summary: p.summary,
      image: p.heroImage,
      mainLink: link,
      note,
      href: `/work/${p.slug}`,
    };
  });
}

/**
 * JSON safe to embed in a <script> element: "<" is escaped so no text in the data can
 * close the tag or open a comment. JSON.parse reads it back unchanged.
 */
export function lightboxJson(items: unknown): string {
  return JSON.stringify(items).replace(/</g, '\\u003c');
}
