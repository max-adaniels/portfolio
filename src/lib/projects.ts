import type { ProjectStatus } from './schemas';

export function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order);
}

/** Previous and next project by `order`, wrapping at both ends. */
export function neighbours<T extends { slug: string; order: number }>(
  items: T[],
  slug: string,
): { prev: T; next: T } {
  const sorted = sortByOrder(items);
  const i = sorted.findIndex((p) => p.slug === slug);
  if (i === -1) throw new Error(`Unknown project slug: ${slug}`);
  const n = sorted.length;
  return { prev: sorted[(i - 1 + n) % n], next: sorted[(i + 1) % n] };
}

export type MainLink = { kind: 'live' | 'repo' | 'video'; url: string; label: string };

interface LinkSource {
  status: ProjectStatus;
  links?: { live?: string; repo?: string; repoNote?: string; video?: string };
}

/** The one main action for a project (F22, rule in docs/05). */
export function mainLink(p: LinkSource): { link: MainLink | null; note: string | null } {
  // Draft content may say TBD; never turn that into a link to /TBD.
  const real = (url?: string) => (url && url !== 'TBD' ? url : undefined);
  const links = {
    ...p.links,
    live: real(p.links?.live),
    repo: real(p.links?.repo),
    video: real(p.links?.video),
  };
  let link: MainLink | null = null;
  if (p.status === 'live' && links.live) {
    link = { kind: 'live', url: links.live, label: 'Visit the live site ↗' };
  } else if (links.repo) {
    link = { kind: 'repo', url: links.repo, label: 'View the code ↗' };
  } else if (links.video) {
    link = { kind: 'video', url: links.video, label: 'Watch the demo ↗' };
  }
  if (link) return { link, note: null };
  return {
    link: null,
    note: p.status === 'launching' ? 'Live site coming soon' : (links.repoNote ?? null),
  };
}
