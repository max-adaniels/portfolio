# 02 · Technical requirements: Max Daniels portfolio

Feature IDs refer to [01-product-requirements.md](01-product-requirements.md).

## Approaches considered

| Approach | Trade-offs | Verdict |
|---|---|---|
| **Astro (static) + TypeScript + small vanilla/Preact islands** | Ships zero JS by default, content collections with schemas fit a content-heavy site, built-in View Transitions, image optimisation, MDX. Max already shipped Beautiful You on Astro, so it's familiar and shows range next to Next.js projects. | **Chosen.** Fastest pages, least JS, best fit for "simple, fluid". |
| Next.js 15 (App Router) | Max's most-used stack (Stride, Wishwreath). Heavier client runtime for a site with almost no interactivity; more to keep within the JS budget. | Rejected: power the site doesn't need. |
| Hand-written HTML/CSS/JS | Lightest possible, total control. No content schemas, no image pipeline, manual repetition across five case studies. | Rejected: content editing (F19) and image handling get painful. |

## Stack (decisions)

| Layer | Choice | Reason |
|---|---|---|
| Framework | **Astro 7** (upgraded from 5 in Dec 2026), static output, Node 22.23.4+ | Zero-JS default, content collections, View Transitions, image pipeline |
| Language | **TypeScript (strict)** | Matches Max's other projects; schema types flow into components |
| Styling | **Plain modern CSS** with custom properties (design tokens), CSS nesting, `@layer`, container queries | No utility-class soup in a repo engineers will read; tokens map 1:1 to 04 |
| Interactivity | Small **vanilla TS** modules loaded as Astro `<script>`s (toggle, slider, copy button, route line fallback, project lightbox) | Each feature is < 2 KB except the lightbox (≤ 6 KB gz); no framework runtime needed |
| Lightbox (F22) | Native `<dialog>` + `showModal()`, History API (`pushState`/`popstate`), project data embedded as JSON in the home page | Browser handles focus trapping, Esc and the backdrop; no library |
| Content | Astro content collections: MDX for case-study bodies, YAML for project metadata and site copy, validated with **zod** | F19; build fails on bad data |
| Images | `astro:assets` (AVIF + WebP, responsive `srcset`, width/height set) | Performance + no layout shift |
| Video | Self-hosted MP4 (H.264) + WebM, posters, WebVTT captions | No third-party embeds (F9) |
| Fonts | Self-hosted WOFF2, subset to Latin, `font-display: swap`, preload the two critical files | Privacy (no Google Fonts requests), speed |
| OG images | `satori` + `@resvg/resvg-js` at build time | Per-page social cards (F17) |
| Analytics | **Vercel Web Analytics** | Cookieless, no banner (F16) |
| Hosting | **Vercel** (static), preview deploy per branch | Max already uses Vercel; free tier is enough |
| Repo | Public GitHub repo `max-adaniels/portfolio` | The site's own code is part of the showcase |
| CI | GitHub Actions: format check, lint, typecheck (`astro check`), unit tests, build, e2e + axe, Lighthouse CI | Same discipline as Faceoff/Wishwreath |
| Testing | **Vitest** (units), **Playwright** (Chromium + WebKit e2e), **@axe-core/playwright**, **Lighthouse CI** | |
| Lint/format | ESLint (typescript-eslint, astro plugin), Prettier with `endOfLine: "auto"` | Windows checkouts are CRLF (lesson from Faceoff) |

## Third-party services

| Service | Use | Data sent |
|---|---|---|
| Vercel | Hosting, analytics | Page path, referrer, country, device type (no cookies, no IP stored by the site) |
| GitHub | Code hosting, CI | None from visitors |
| LinkedIn | Outbound links only | None until the visitor clicks |

No Google Fonts, no YouTube/LinkedIn embeds, no tag managers, no chat widgets.

## Authentication

None. The site is fully public. Content editing happens in the repo.

## Performance budgets (F1, F2)

- LCP < 1.8 s on Moto G Power / Slow 4G (Lighthouse mobile); CLS < 0.02; INP < 100 ms.
- Home page JS ≤ 60 KB gzipped total; CSS ≤ 30 KB gzipped; fonts ≤ 120 KB total.
- Hero image (if any) ≤ 80 KB AVIF; thumbnails ≤ 30 KB each; lazy below the fold.
- Videos never load before a click (`preload="none"`).
- Lighthouse CI fails the build below: Performance 95, Accessibility 100, Best practices 100, SEO 100.

## Security

- Static site, no server code, no secrets in the repo.
- Security headers via `vercel.json`: `Content-Security-Policy` (self only; `script-src 'self'` plus hashes for the inline theme/simple-view boot script — lesson from Faceoff), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation off), `Strict-Transport-Security`.
- Outbound links: `rel="noopener noreferrer"` on `target="_blank"` (and prefer same-tab).
- Screenshots from SmartHydro and Odyssey are reviewed before commit for keys, tokens, emails, or personal data (Odyssey's `google-services.json` and SmartHydro's device key must never appear).
- Wishwreath screenshots use demo data only.

## Accessibility (WCAG 2.2 AA, aiming for AAA text contrast where cheap)

- Semantic landmarks, one `h1` per page, logical heading order.
- All interactive elements keyboard operable with a visible 2px focus ring (04).
- `prefers-reduced-motion`: route line static, no View Transition animations, no reveal effects.
- Simple view (F6) is an accessibility feature as well as a UX one.
- Captions on any video with speech; alt text on every content image, written in the content files.
- Tap targets ≥ 44×44 px.
- axe: zero serious/critical violations on every page in both themes and both views.

## Browser and device support

- Latest 2 versions of Chrome, Edge, Firefox, Safari (macOS + iOS), Samsung Internet.
- Scroll-driven animations (F2) are progressive: where `animation-timeline: view()` is unsupported (currently Firefox stable without the flag), use a tiny `IntersectionObserver` fallback; with no JS, the line is shown fully drawn.
- View Transitions: progressive; navigation works normally without them.
- `<dialog>` (F22) is supported in all target browsers; if `showModal` is missing, cards act as plain links.
- Lightbox hero images load on open (not with the home page), with the next project's image prefetched while the lightbox is open.
- Widths 320 px to 2560 px; tested at 375, 768, 1024, 1440.

## Privacy and compliance

- Max is in South Africa → **POPIA** applies. The site collects no personal information directly (no forms, no cookies). Vercel Web Analytics is aggregate and cookieless.
- `/privacy` page (F18) states this, names Vercel as processor (cross-border: servers outside SA), and gives the contact email.
- Client names (Beautiful You, Emeris) are shown only once permission is confirmed (open question in 01).

## Environments

| Env | URL | Trigger |
|---|---|---|
| Local | `http://localhost:4321` | `npm run dev` |
| Preview | Vercel preview URL per PR | Push to any branch |
| Production | `https://<project>.vercel.app`, later custom domain (TBD) | Merge to `main` |

Builds: `npm run build` (allows `TBD` placeholders, shows a "Draft" ribbon), `npm run build:launch` (fails on any `TBD`, used for production).

## Decided vs open

**Decided:** everything in the tables above.

**Open:**
- Custom domain name and registrar.
- Whether to add Vercel Speed Insights (adds a small script; default no).
