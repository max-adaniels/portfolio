import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { projectCollectionRefinement } from './schemas';
import { sortByOrder } from './projects';

export type ProjectEntry = CollectionEntry<'projects'>;

/** All projects sorted by order, after cross-entry checks (unique order/slug, 1:1 case studies). */
export async function getProjects(): Promise<ProjectEntry['data'][]> {
  const entries = await getCollection('projects');
  const studies = await getCollection('case-studies');
  const data = entries.map((e) => e.data);
  const errors = projectCollectionRefinement(data);
  for (const p of data) {
    if (!studies.some((s) => s.data.project.id === p.slug)) {
      errors.push(`Project ${p.slug} has no case study`);
    }
  }
  for (const s of studies) {
    if (!data.some((p) => p.slug === s.data.project.id)) {
      errors.push(`Case study ${s.id} points at unknown project ${s.data.project.id}`);
    }
  }
  if (errors.length) throw new Error(`Content errors:\n  ${errors.join('\n  ')}`);
  return sortByOrder(data);
}

export async function getSite() {
  const site = await getEntry('site', 'site');
  if (!site) throw new Error('src/content/site.yaml is missing');
  return site.data;
}

export const KIND_LABELS: Record<string, string> = {
  web: 'Web',
  mobile: 'Android',
  iot: 'IoT',
  hardware: 'Hardware',
  ai: 'AI',
};

export const STATUS_LABELS: Record<string, string | undefined> = {
  'in-progress': 'In the works',
  launching: 'Launching soon',
};
