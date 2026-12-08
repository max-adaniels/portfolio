# 05 · Backend schema: Max Daniels portfolio

Feature IDs refer to [01-product-requirements.md](01-product-requirements.md).

## Decision: no database, no server

The site is static (see 02). There are no accounts, no forms and no stored visitor data, so there is **no database and no SQL**. All "data" is content in the repo, validated at build time by zod schemas through Astro content collections. This is the schema the builder implements.

If a database is ever needed (e.g. a contact form, F-later), revisit 02 and 05 together; don't bolt one on.

## Where each kind of data lives

| Data | Location | Format | Public? |
|---|---|---|---|
| Site copy (hero, principles, contact microcopy, easter eggs) | `src/content/site.yaml` | YAML (singleton) | Yes |
| Projects (metadata) | `src/content/projects/<slug>.yaml` | YAML | Yes |
| Case-study bodies | `src/content/case-studies/<slug>.mdx` | MDX | Yes |
| About page | `src/content/pages/about.mdx` | MDX | Yes |
| Privacy page | `src/content/pages/privacy.mdx` | MDX | Yes |
| Images | `src/assets/projects/<slug>/…` | AVIF/WebP/PNG source | Yes (built) |
| Videos | `public/video/<slug>/…` | MP4, WebM, VTT, poster | Yes |
| CV | `public/max-daniels-cv.pdf` | PDF | Yes |
| Visitor analytics | Vercel (processor) | Aggregate | No (Max only, Vercel dashboard) |

Never stored anywhere: visitor names, emails, IPs, cookies.

## Entities

### `site` (singleton, `src/content/site.yaml`)

| Field | Type | Req | Notes |
|---|---|---|---|
| `name` | string | ✓ | "Max Daniels" |
| `positioning` | string ≤ 90 chars | ✓ | Hero line (F1) |
| `whatIDo` | string ≤ 160 chars | ✓ | Hero sentence |
| `principles` | array(3) of `{ title: string ≤ 40, body: string ≤ 140 }` | ✓ | Home strip |
| `email` | email | ✓ | TBD until supplied |
| `linkedin` | url | ✓ | TBD |
| `github` | url | ✓ | `https://github.com/max-adaniels` |
| `siteRepo` | url | ✓ | Site source link |
| `location` | string | ✓ | "South Africa · SAST (UTC+2)" |
| `cvPath` | string | ✓ | `/max-daniels-cv.pdf` |
| `contactMicrocopy` | string | ✓ | F12 |
| `footerLines` | array of string, min 1 | ✓ | F15 |
| `easterEggs` | `{ copyrightTooltip, notFoundTitle, notFoundLine, consoleMessage }` | ✓ | F15 |

### `project` (`src/content/projects/<slug>.yaml`)

| Field | Type | Req | Notes |
|---|---|---|---|
| `slug` | enum `smart-hydro \| odyssey \| beautiful-you \| wishwreath \| stride` | ✓ | File name; route `/work/<slug>` |
| `title` | string | ✓ | "SmartHydro" |
| `order` | int 1–99, unique | ✓ | F2 order |
| `outcome` | string ≤ 110 | ✓ | One-line human outcome |
| `summary` | string ≤ 280 | ✓ | Lightbox description (F22): problem → what changed |
| `kind` | array of enum `web \| mobile \| iot \| hardware \| ai` (min 1) | ✓ | Tags |
| `year` | int | ✓ | |
| `status` | enum `live \| launching \| in-progress \| complete` | ✓ | F10 |
| `team` | `{ size: int ≥ 1, context?: string, myPart: string[] }` | ✓ | `size: 1` = solo; `myPart` required when `size > 1` (F5) |
| `client` | `{ name: string, permission: boolean }` | — | Name shown only if `permission: true` |
| `links` | `{ live?: url, repo?: url, repoNote?: string, video?: url }` | — | `repoNote` e.g. "Available on request" |
| `thumbnail` | image() + `alt: string` | ✓ | 16:10 |
| `hero` | image() + `alt: string` | ✓ | Case-study top image and the lightbox image (F22); shares `view-transition-name` |
| `stack` | array of string | ✓ | Under the hood (F4) |
| `decisions` | array of string | — | Notable engineering decisions, shown in Under the hood (F4) |
| `metrics` | array of `{ label: string, value: string, source: string }` | — | Only verified numbers; `source` mandatory |
| `videos` | array of `{ mp4: string, webm?: string, poster: image(), captions?: string, durationSec: int, title: string }` | — | F9 |
| `beforeAfter` | array of `{ before: image(), after: image(), alt: string, viewport: 'desktop' \| 'mobile' }` | — | F7, Beautiful You only |
| `argument` | array of `{ topic: 'Icon' \| 'Colour' \| 'Type', mine: string, theirs: string, final: string, verdict: 'Conceded' \| 'Won' \| 'Blended' }` | — | F8, Odyssey only |
| `ogImage` | generated | — | Built from title + outcome (F17) |

### `caseStudy` (`src/content/case-studies/<slug>.mdx`)

Front-matter: `project: reference('projects')` (✓). Body must contain these H2s in order (checked by a remark plugin at build time): `The person and the problem`, `What I built`, `What changed`, `The detail I'm proud of`. "Under the hood", "My part" and "Next project" are rendered from `project` data, not written in MDX.

### `page` (`src/content/pages/<slug>.mdx`)

Front-matter: `title` (✓), `description` (✓ ≤ 160), `photo?: image()` + `photoAlt`.

### Relationships

- `caseStudy.project` → `project` (1:1; build fails if any project lacks a case study or vice versa).
- "Next project" = project with the next `order`, wrapping to the lowest. The lightbox's previous/next arrows use the same order.
- **Lightbox main link** (F22) is derived, not stored, by one tested function `mainLink(project)`:
  1. `links.live` if `status` is `live` → "Visit the live site ↗"
  2. else `links.repo` → "View the code ↗"
  3. else `links.video` → "Watch the demo ↗"
  4. else none; the note under "Read the full story" is "Live site coming soon" when `status` is `launching`, otherwise `links.repoNote`.
- The home page embeds a JSON array of `{ slug, title, tags, summary, hero (src, srcset, alt, width, height), mainLink, note }` for the lightbox, built from the collection at build time.

### Indexes

Not applicable (no database). Collections are sorted by `order` at build time; uniqueness of `order` and `slug` is enforced in the schema refinement.

## Validation rules (build-time)

1. Any string equal to or containing `TBD` → warning in `npm run build`, **error** in `npm run build:launch` (F19).
2. `team.size > 1` requires non-empty `team.myPart`.
3. `client.permission: false` → client name never rendered (component checks).
4. `status: launching | in-progress` → `links.live` may be empty; `status: live` requires `links.live`.
5. Every image has non-empty alt text.
6. `metrics[].source` required, so no number appears without a source.
7. Wishwreath images must live under `src/assets/projects/wishwreath/demo/` (path check) — reminder that only demo data is allowed.

## Roles and permissions

| Entity | Visitor | Max (repo owner) | CI |
|---|---|---|---|
| site, project, caseStudy, page | Read (rendered) | Create / Read / Update / Delete via git | Read + validate |
| Images, videos, CV | Read | CRUD via git | Read + optimise |
| Analytics | — | Read (Vercel dashboard) | — |

No row-level rules: there are no rows.

## Retention and deletion

- Content lives in git history forever; to remove something sensitive, delete it **and** rewrite history (or rotate the secret if one leaked).
- Vercel Analytics retention follows Vercel's plan defaults; no export kept by Max.

## Backups

Git (GitHub remote + local clones) is the backup. Large source videos and original photos are kept outside the repo in Max's own storage (TBD location).

## File storage

- Optimised images: generated at build by `astro:assets`.
- Videos: committed to `public/video` only after compression (target ≤ 8 MB each, 1080p max, H.264 CRF 26). If the repo grows > 200 MB, move videos to Vercel Blob and keep the same paths via rewrites.

## Logging

No runtime logging (static). Build logs on Vercel; CI logs on GitHub Actions. A CSP `report-to` endpoint is not used (no server to receive it).

## Content type sketch (TypeScript, from zod)

```ts
// src/content.config.ts (sketch)
const status = z.enum(['live', 'launching', 'in-progress', 'complete']);
const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      slug: z.enum(['smart-hydro', 'odyssey', 'beautiful-you', 'wishwreath', 'stride']),
      title: z.string(),
      order: z.number().int().min(1).max(99),
      outcome: z.string().max(110),
      kind: z.array(z.enum(['web', 'mobile', 'iot', 'hardware', 'ai'])).min(1),
      year: z.number().int(),
      status,
      team: z.object({ size: z.number().int().min(1), context: z.string().optional(), myPart: z.array(z.string()).default([]) })
        .refine((t) => t.size === 1 || t.myPart.length > 0, 'Team projects must list myPart'),
      // … remaining fields as in the table above
    }),
});
```
