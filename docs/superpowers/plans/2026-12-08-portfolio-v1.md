# Max Daniels Portfolio v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and launch the static portfolio site described in `docs/01`–`06`: home with route line and project lightbox, five case studies, Simple view, about/contact/privacy/404, SEO, with every check from the docs automated.

**Out of this plan:** F20 (project filter) and F21 (field notes) are "later" in the spec.

**Architecture:** Astro 5 static output on Vercel. Content lives in YAML/MDX collections validated by zod schemas that are defined in plain TS (`src/lib/schemas.ts`) so they can be unit tested without Astro. Interactivity is a handful of small vanilla TS modules; preferences (theme, view) are applied by one inline boot script whose CSP hash is checked by a test.

**Tech Stack:** Astro 5, TypeScript (strict), plain CSS, zod, Vitest, Playwright (Chromium + WebKit), @axe-core/playwright, @lhci/cli, satori + @resvg/resvg-js, @astrojs/mdx, @astrojs/sitemap, Vercel.

**Spec:** `docs/README.md` and `docs/01-product-requirements.md` … `docs/06-implementation-plan.md` (all paths relative to the repo root `C:\Users\maxad\Desktop\PROJECTS\portfolio`). Feature IDs (F1–F22) refer to `docs/01`.

## Global Constraints

- **Never commit or push without asking Max.** Every "Commit" step means: show the staged diff summary, ask, then `git commit -F <message-file>` (quotes in `-m` break the Windows shell). End messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Windows: shell is PowerShell 5.1 (no `&&` in the shell; npm scripts may use it). Prettier `endOfLine: "auto"`. Respect `.gitattributes`; never convert a file's line endings.
- Look up current Astro, Playwright, satori and Vercel APIs with context7 before using them (context7 needs `/mcp` auth; if unavailable, read the official docs site).
- Static output only. No server code, no database, no cookies, no forms, no third-party embeds or CDNs at runtime.
- Budgets (02): home JS ≤ 60 KB gz; CSS ≤ 30 KB gz; fonts ≤ 120 KB; lightbox script ≤ 6 KB gz, other scripts < 2 KB gz each; Lighthouse mobile Performance ≥ 95, Accessibility 100, Best practices 100, SEO 100; CLS < 0.02.
- Colours, fonts, type scale, spacing, radii, motion durations and copy: exactly as in `docs/04-design-brief.md`. No other hues. No team colours.
- Banned copy: "passionate", "pixel-perfect", "cutting-edge", "seamless", "leverage", "Hi, I'm Max 👋", "crafting digital experiences", emoji in body copy.
- Never invent facts: numbers, testimonials, client names, dates. Unknown → `TBD`.
- Team credit wording (F5), verbatim: SmartHydro — "Android app + Simple Mode; firmware / hardware". Odyssey — "design system + UI; login, settings, language and notifications; backend / API work".
- Wishwreath images only from `src/assets/projects/wishwreath/demo/`. Never screenshots of config files or anything showing keys.
- Reduced motion and Simple view remove all motion; Simple view never hides information.
- Tap targets ≥ 44×44 px; focus ring 2 px `--accent`, 3 px offset, never removed.
- Playwright: own server on port 5199, `reuseExistingServer: false`, `workers: 1`. Stop any dev server you start.

## Review Focus

1. **Back after browsing in the lightbox:** open SmartHydro, press → three times, press browser Back once → lightbox closes and the URL is `/` (prev/next use `replaceState`, only opening uses `pushState`). Test in Task 15.
2. **Scroll position:** open the lightbox after scrolling halfway down the home page, close it → page is at the same scroll position and the page behind didn't scroll while open. Test in Task 15.
3. **Storage blocked** (Safari private mode, cookies blocked): `localStorage` throws → toggles still work for the session, no console errors, boot script doesn't throw. Test in Task 4 and Task 13.
4. **Clipboard denied or unavailable:** Copy email falls back to selecting the address and announcing "Press Ctrl+C to copy" (⌘C on Mac). Test in Task 19.
5. **Narrow screens and long text:** at 320 px wide, no page (including the lightbox and the longest project title/summary) scrolls horizontally. Test in Task 22.

---

## File structure

```
portfolio/
  astro.config.mjs            static output, build.format 'file', mdx, sitemap, remark heading check
  package.json                scripts below
  tsconfig.json  eslint.config.js  .prettierrc  .gitattributes
  vitest.config.ts  playwright.config.ts  lighthouserc.json  vercel.json
  .github/workflows/ci.yml
  scripts/
    check-launch.ts           F19: fails on TBD in content (uses src/lib/tbd.ts)
    check-inline-scripts.ts   fails if dist HTML has executable inline scripts other than boot
    measure-js.ts             prints gzipped JS/CSS bytes referenced by a built page
  src/
    content.config.ts         collections wired to src/lib/schemas.ts
    content/site.yaml  projects/*.yaml  case-studies/*.mdx  pages/about.mdx  pages/privacy.mdx
    lib/
      schemas.ts              zod schemas + types (no Astro imports)
      tbd.ts                  TBD finder
      projects.ts             ordering, neighbours, mainLink
      lightbox-data.ts        builds the lightbox JSON
      contrast.ts             WCAG contrast
      slider.ts               before/after maths
      footer.ts               footer line picker
      remark-heading-order.ts case-study H2 check
    scripts/                  client code
      boot.inline.js          theme + view before paint (hashed in CSP)
      prefs.ts                safe localStorage
      theme-toggle.ts  simple-view.ts  route-line.ts  lightbox.ts
      before-after.ts  copy-email.ts  video.ts  console-hello.ts
    styles/ tokens.css  fonts.css  base.css  layout.css  components.css  simple.css
    layouts/BaseLayout.astro
    components/ Header, Footer, SkipLink, Icon, ThemeToggle, SimpleViewToggle, ContactBlock,
                DraftRibbon, Hero, Principles, RouteLine, WaypointCard, StatusTag, Lightbox,
                UnderTheHood, MyPart, VideoPlayer, BeforeAfter, ArgumentAside, Seo (.astro)
    pages/ index.astro  work/[slug].astro  about.astro  privacy.astro  404.astro  og/[slug].png.ts
    assets/projects/<slug>/…  assets/og/ (TTF fonts for satori)
  public/ fonts/  video/  robots.txt  max-daniels-cv.pdf (later)
  tests/unit/*.test.ts  tests/e2e/*.spec.ts  tests/e2e/helpers.ts
```

`package.json` scripts: `dev`, `build` (`astro check && astro build && tsx scripts/check-inline-scripts.ts`), `build:launch` (`tsx scripts/check-launch.ts && npm run build`), `preview` (`astro preview --port 5199`), `test` (vitest run), `test:e2e` (playwright test), `lint`, `format`, `format:check`, `typecheck` (`astro check`), `lhci` (`lhci autorun`).

---

### Task 1: Scaffold, tooling and CI (Phase 0)

**Files:**
- Create: everything at the root listed above except `vercel.json`; `src/pages/index.astro` (placeholder `<h1>Max Daniels</h1>`); `tests/unit/smoke.test.ts`; `tests/e2e/smoke.spec.ts`; `.github/workflows/ci.yml`

**Interfaces:**
- Produces: the npm scripts above; Playwright base URL `http://localhost:5199`; `tests/e2e/helpers.ts` exporting `gotoClean(page: Page, path: string): Promise<void>` (clears storage, then navigates).

- [ ] **Step 1:** `git init` in `C:\Users\maxad\Desktop\PROJECTS\portfolio`; add `.gitattributes` with `* text=auto` and `*.{png,jpg,avif,webp,woff2,ttf,mp4,webm,pdf} binary`. `docs/` already exists; keep it.
- [ ] **Step 2:** Scaffold Astro 5 minimal template (TypeScript strict) into the repo root without overwriting `docs/`. `astro.config.mjs`: `output: 'static'`, `build: { format: 'file', inlineStylesheets: 'never' }`, `vite: { build: { assetsInlineLimit: 0 } }`, `site: 'https://TBD.vercel.app'`.
- [ ] **Step 3:** Add Vitest, Playwright (chromium, webkit), @axe-core/playwright, ESLint (typescript-eslint + eslint-plugin-astro), Prettier (+ prettier-plugin-astro, `endOfLine: "auto"`), tsx, @lhci/cli. Write the smoke tests: unit `expect(1 + 1).toBe(2)`; e2e `test('home has the name heading')` asserting `getByRole('heading', { level: 1, name: 'Max Daniels' })` is visible.
- [ ] **Step 4:** `playwright.config.ts`: `webServer: { command: 'npm run build && npm run preview', port: 5199, reuseExistingServer: false }`, `workers: 1`, projects chromium + webkit. Confirm `astro preview` serves `/` and (later) `/work/x` with `format: 'file'`; if it doesn't serve extensionless URLs, note it in the task report.
- [ ] **Step 5:** `lighthouserc.json`: `ci.collect.staticDistDir: "./dist"`, urls `/` (more added in Task 22), assertions `categories:performance ≥ 0.95`, `accessibility = 1`, `best-practices = 1`, `seo = 1`.
- [ ] **Step 6:** `ci.yml` on push and PR: Node 22, `npm ci`, `format:check`, `lint`, `typecheck`, `test`, `build`, `npx playwright install chromium webkit`, `test:e2e`, `lhci`. (Wishwreath lesson: `--with-deps` failed on the runner. Add it back only if browsers fail to launch.)
- [ ] **Step 7:** Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`. Expected: all pass, e2e shows 2 passed (chromium, webkit).
- [ ] **Step 8:** Commit (ask Max) — `chore: scaffold Astro site with tooling and CI`.

### Task 2: Security headers and the inline-script guard

**Files:**
- Create: `vercel.json`, `src/scripts/boot.inline.js` (placeholder: `document.documentElement.dataset.boot = '1';`), `scripts/check-inline-scripts.ts`, `tests/unit/csp.test.ts`

**Interfaces:**
- Produces: `cspHash(source: string): string` in `src/lib/csp.ts` → `'sha256-<base64>'`. Later tasks that change `boot.inline.js` must update the hash in `vercel.json` (this test fails until they do).

- [ ] **Step 1: Write failing tests** in `tests/unit/csp.test.ts`:
  - `vercel.json CSP contains the boot script hash`: read `src/scripts/boot.inline.js` as UTF-8 exactly as Astro will emit it, `expect(csp).toContain(cspHash(src))`.
  - `CSP is self-only`: CSP string contains `default-src 'self'`, `script-src 'self' 'sha256-`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `media-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'none'`, and no `unsafe-eval`, no `*`.
  - `other headers present`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- [ ] **Step 2:** Run `npm test -- csp`. Expected: FAIL (no vercel.json).
- [ ] **Step 3:** Implement `cspHash` in `src/lib/csp.ts` (Node `crypto` sha256, base64). Write `vercel.json` with `cleanUrls: true`, `trailingSlash: false` and the headers on `source: "/(.*)"`.
- [ ] **Step 4:** Implement `scripts/check-inline-scripts.ts`: walk `dist/**/*.html`; for every `<script>` without `src` whose `type` is not `application/json` or `application/ld+json`, its content must hash to a value present in `vercel.json`'s CSP; otherwise print file + first 80 chars and exit 1.
- [ ] **Step 5:** Include the boot script in `index.astro` head via `<script is:inline set:html={bootSrc} />` (`import bootSrc from '../scripts/boot.inline.js?raw'`). Run `npm test` and `npm run build`. Expected: PASS; build ends without guard errors.
- [ ] **Step 6:** Commit (ask Max) — `feat: security headers with CSP hash guard`.

### Task 3: Design tokens, fonts and contrast test (Phase 1)

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/fonts.css`, `src/styles/base.css`, `src/lib/contrast.ts`, `tests/unit/contrast.test.ts`, `public/fonts/*`

**Interfaces:**
- Produces: CSS custom properties exactly as named in 04 (`--paper`, `--paper-raised`, `--ink`, `--ink-muted`, `--rule`, `--border-strong`, `--accent`, `--on-accent`, `--success`, `--step-5`…`--step--1`, `--space-1`…`--space-10`, `--dur-hover: 150ms`, `--dur-panel: 240ms`, `--dur-page: 400ms`, `--ease: cubic-bezier(0.2, 0.7, 0.2, 1)`, `--radius-btn: 6px`, `--radius-card: 4px`, `--radius-panel: 8px`, `--radius-lightbox: 10px`). Light values on `:root`, dark on `[data-theme="dark"]`, and on `:root:not([data-theme])` inside `@media (prefers-color-scheme: dark)`.
- Produces: `contrastRatio(fg: string, bg: string): number` (hex `#RRGGBB`).

- [ ] **Step 1: Write failing test** `tests/unit/contrast.test.ts`: parse both theme blocks of `tokens.css`; assert `contrastRatio(ink, paper) ≥ 15`, `(ink-muted, paper) ≥ 6`, `(accent, paper) ≥ 5`, `(on-accent, accent) ≥ 5.5`, `(success, paper) ≥ 5.5`, `(border-strong, paper) ≥ 3`, and the same pairs on `paper-raised` ≥ 4.5 for text tokens — in both themes. Also `contrastRatio('#1D1C1A', '#F5F2EB')` rounds to `15.23`.
- [ ] **Step 2:** Run `npm test -- contrast`. Expected: FAIL.
- [ ] **Step 3:** Implement `contrastRatio` (WCAG 2.x relative luminance) and write `tokens.css` with the hex values from 04.
- [ ] **Step 4:** Fonts: download **Zodiak** 400/700 WOFF2 from fontshare.com (ask Max before downloading; keep the licence file in `public/fonts/`), install `@fontsource/atkinson-hyperlegible-next` (400, 500, 700, 400 italic) and `@fontsource/atkinson-hyperlegible-mono` (400); if either package doesn't exist, download from the Braille Institute's official page instead (ask Max). Subset to Latin, copy WOFF2 to `public/fonts/`. `fonts.css`: `@font-face` with `font-display: swap`, plus fallback faces (`Zodiak Fallback` from Georgia, `Atkinson Fallback` from Arial/system) using `size-adjust`/`ascent-override`/`descent-override` measured with a metrics tool (e.g. `@capsizecss/metrics`). Total font bytes ≤ 120 KB.
- [ ] **Step 5:** `base.css`: `@layer reset, base, layout, components, utilities;` body `--step-0`/1.65 Atkinson on `--paper`, `:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }`, link styles (underline offset 3px, 2px on hover), `prefers-reduced-motion` resets transitions/animations to none.
- [ ] **Step 6:** Run `npm test`. Expected: PASS. Run `npm run build` and check `dist/fonts` total size ≤ 120 KB (`Get-ChildItem dist\fonts | Measure-Object Length -Sum`).
- [ ] **Step 7:** Commit (ask Max) — `feat: design tokens, self-hosted fonts`.

### Task 4: Layout shell, header, footer, theme toggle (Phase 1, F14)

**Files:**
- Create: `src/layouts/BaseLayout.astro`, `src/components/{SkipLink,Header,Footer,Icon,ThemeToggle}.astro`, `src/scripts/prefs.ts`, `src/scripts/theme-toggle.ts`, `src/styles/layout.css`, `src/styles/components.css`, `tests/unit/prefs.test.ts`, `tests/e2e/theme.spec.ts`
- Modify: `src/scripts/boot.inline.js`, `vercel.json` (new hash), `src/pages/index.astro` (use layout)

**Interfaces:**
- Produces: `BaseLayout` props `{ title: string; description: string; ogImage?: string; noIndex?: boolean }` with slots `default`; renders `SkipLink` → `#main`, `Header`, `<main id="main">`, slot, `ContactBlock` placeholder `<section id="contact">`, `Footer`.
- Produces: `readPref(key: 'theme' | 'view'): string | null`, `writePref(key: 'theme' | 'view', value: string): void` — both swallow storage exceptions.
- Produces: `<html data-theme="light|dark">` (attribute absent = follow system) and boot script contract: reads `theme` pref; sets `data-theme` only when a pref exists. Must not throw when `localStorage` throws.
- Produces: `Icon` props `{ name: 'copy' | 'external' | 'play' | 'menu' | 'close' | 'arrow' }`, 20 px, 1.5 px stroke, `aria-hidden="true"`.

- [ ] **Step 1: Write failing tests.** `prefs.test.ts`: `readPref returns null when localStorage.getItem throws`; `writePref does not throw when setItem throws`. `theme.spec.ts`: `theme toggle persists across reload` (click "Dark theme" → reload → `html[data-theme=dark]`); `no flash of wrong theme` (set pref dark via `addInitScript`, assert `data-theme` is `dark` in a `page.on('domcontentloaded')` handler before first paint — evaluate `document.documentElement.dataset.theme` at `domcontentloaded`); `toggle works when storage throws` (`addInitScript` that makes `Storage.prototype.getItem/setItem` throw → toggle still flips `data-theme`, and `page.on('pageerror')` collects nothing).
- [ ] **Step 2:** Run `npm test -- prefs` and `npx playwright test theme`. Expected: FAIL.
- [ ] **Step 3:** Implement `prefs.ts`, the boot script (try/catch around storage), `ThemeToggle` (real `<button aria-pressed>` with visible label "Dark theme", hidden without JS via `[data-js]` gate set by the boot script), header per 03/04 (sticky, 64 px, raised + border after 8 px scroll, hides on scroll down and shows on scroll up — static under reduced motion and in Simple view — mobile "Menu" sheet with links and both toggles; Simple view toggle slot left empty until Task 13). Add e2e `header hides on scroll down and returns on scroll up`, footer shell (Privacy link, "Source on GitHub", © year). Update the CSP hash.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Expected: PASS (csp test passes with new hash).
- [ ] **Step 5:** Commit (ask Max) — `feat: base layout, header, footer and theme toggle`.

### Task 5: Content schemas and the TBD launch check (Phase 2, F19)

**Files:**
- Create: `src/lib/schemas.ts`, `src/lib/tbd.ts`, `src/content.config.ts`, `scripts/check-launch.ts`, `src/components/DraftRibbon.astro`, `tests/unit/schemas.test.ts`, `tests/unit/tbd.test.ts`
- Modify: `src/layouts/BaseLayout.astro` (render `DraftRibbon` first in `<body>`)

**Interfaces:**
- Produces (`schemas.ts`):
  - `PROJECT_SLUGS = ['smart-hydro','odyssey','beautiful-you','wishwreath','stride'] as const`; `type ProjectSlug`.
  - `type ProjectStatus = 'live' | 'launching' | 'in-progress' | 'complete'`.
  - `siteSchema`, `pageSchema(image: () => z.ZodTypeAny)`, `projectSchema(image: () => z.ZodTypeAny)` with every field and refinement from `docs/05`, plus optional `decisions: string[]` (notable engineering decisions shown in Under the hood, F4) (including `summary ≤ 280`, `outcome ≤ 110`, `metrics[].source` required, `team.size > 1 ⇒ myPart.length > 0`, `status === 'live' ⇒ links.live`, non-empty alt on every image object). `projectCollectionRefinement(projects): string[]` returns errors for duplicate `order`/`slug`.
  - Types `Project`, `Site`, `Page` = `z.infer<…>` with `image` as `unknown`.
- Produces (`tbd.ts`): `interface TbdHit { file: string; path: string; line?: number; value: string }`; `findTbd(data: unknown, file: string): TbdHit[]` (walks objects/arrays; `path` like `links.live` or `principles[1].body`); `scanTextForTbd(text: string, file: string): TbdHit[]` (line numbers, 1-based). Match: `/\bTBD\b/`.
- Produces: `import.meta.env.PUBLIC_DRAFT` true unless `LAUNCH=1`; `DraftRibbon` renders "Draft — not for sharing" when draft.

- [ ] **Step 1: Write failing tests.** `schemas.test.ts` (use `() => z.object({ src: z.string(), alt: z.string().min(1) })` as the image stub): one test per rule — rejects `team {size: 6, myPart: []}`; rejects `status: 'live'` without `links.live`; rejects a metric without `source`; rejects `summary` of 281 chars; rejects empty alt; rejects slug `'portfolio'`; accepts a valid SmartHydro fixture; `projectCollectionRefinement` reports duplicate `order: 2`. `tbd.test.ts`: finds `TBD` in `links.live` with path `links.live`; finds `principles[1].body`; ignores `TBDX` and `stbd`; `scanTextForTbd` reports line 3 for `a\nb\nTBD here`.
- [ ] **Step 2:** Run `npm test -- schemas tbd`. Expected: FAIL.
- [ ] **Step 3:** Implement `schemas.ts` and `tbd.ts`. Wire `content.config.ts` (glob loaders per 05) to these schemas using Astro's `image()`.
- [ ] **Step 4:** Implement `scripts/check-launch.ts`: parse every YAML under `src/content` (`yaml` package) with `findTbd`, every MDX with `scanTextForTbd`; print `file:line path → value` per hit and exit 1 if any; also exit 1 if `public/max-daniels-cv.pdf` is missing. `build:launch` sets `LAUNCH=1`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit (ask Max) — `feat: content schemas and TBD launch check`.

### Task 6: Case-study heading order check

**Files:**
- Create: `src/lib/remark-heading-order.ts`, `tests/unit/heading-order.test.ts`
- Modify: `astro.config.mjs` (add to `markdown.remarkPlugins` for MDX)

**Interfaces:**
- Produces: `REQUIRED_H2 = ['The person and the problem', 'What I built', 'What changed', "The detail I'm proud of"] as const`; `checkHeadingOrder(h2s: string[]): string[]` (error messages; extra H2s allowed between, but the four must all appear in this order); `remarkHeadingOrder()` — applies only to files under `src/content/case-studies/`, throws with the file path and errors.

- [ ] **Step 1: Write failing tests:** all four in order → `[]`; missing "What changed" → one error naming it; "What I built" before "The person and the problem" → order error; extra H2 "A note" between two required ones → `[]`.
- [ ] **Step 2:** Run `npm test -- heading-order`. Expected: FAIL.
- [ ] **Step 3:** Implement with `unist-util-visit` (depth 2 headings, text content).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: enforce case-study section order`.

### Task 7: Seed content

**Files:**
- Create: `src/content/site.yaml`, `src/content/projects/{smart-hydro,odyssey,beautiful-you,wishwreath,stride}.yaml`, `src/content/case-studies/<same>.mdx`, `src/content/pages/{about,privacy}.mdx`, placeholder images in `src/assets/projects/<slug>/` (neutral grey 1600×1000 PNGs named `hero.png`, `thumb.png`; Wishwreath under `demo/`)

**Interfaces:**
- Consumes: schemas from Task 5.
- Produces: content entries consumed by every page task.

- [ ] **Step 1:** Write `site.yaml` from 01 and 04: `positioning` = the draft line in README, `whatIDo` (draft, TBD-marked if unsure), three `principles` (first: title "If it needs a manual, I'm not done."), `email: TBD`, `linkedin: TBD`, `github: https://github.com/max-adaniels`, `siteRepo: https://github.com/max-adaniels/portfolio`, `location: "South Africa · SAST (UTC+2)"`, `contactMicrocopy: "Tell me what's annoying you. I'll probably ask why."`, footer lines and easter-egg copy verbatim from 04.
- [ ] **Step 2:** Write the five project YAMLs using only the "Content facts" table in 01: `order` 1–5 (SmartHydro, Odyssey, Beautiful You, Wishwreath, Stride); statuses `complete`, `complete`, `launching`, `in-progress`, `in-progress`; team blocks per Global Constraints (SmartHydro size 6, context "Client project, INSY7315 WIL"; Odyssey size 4, context "PROG7314"; others size 1); `client` for SmartHydro `{ name: Emeris, permission: false }`, Beautiful You `{ name: Beautiful You, permission: false }`; `links.video: TBD` for SmartHydro and Odyssey; `links.repoNote: "Available on request"` (SmartHydro, Odyssey), `"Repo public when finished"` (Wishwreath, Stride); no `metrics`.
- [ ] **Step 3:** Write the five MDX bodies with the four required H2s, 80–200 words each, in Max's voice per 04, only from 01's facts; mark gaps `TBD`.
- [ ] **Step 4:** Write `about.mdx` (≤ 600 words: How I work — start with the person; question the brief; fight for ideas, pick battles, link `/work/odyssey#the-argument`; keep it simple — Outside of code: Arsenal, Springboks, gaming, running → `/work/stride`) and `privacy.mdx` (02 Privacy section; Vercel named as processor; contact email TBD).
- [ ] **Step 5:** Run `npm run build`. Expected: PASS with Draft ribbon. Run `npm run build:launch`. Expected: FAIL listing each TBD as `file:line path → value` (at minimum `site.yaml email`, `site.yaml linkedin`, both `links.video`, and the missing CV).
- [ ] **Step 6:** Run banned-phrase check: `rg -i --count "passionate|pixel-perfect|cutting-edge|seamless|leverage" src/content`. Expected: no output.
- [ ] **Step 6b:** Add `tests/unit/content-rules.test.ts`: `wishwreath images come only from demo/` (every image path in `wishwreath.yaml` contains `/wishwreath/demo/`); `banned phrases absent` (same regex over `src/content/**`, expect 0 matches). Run `npm test`. Expected: PASS.
- [ ] **Step 7:** Commit (ask Max) — `content: seed site and project content from the docs`.

### Task 8: Project helpers (ordering, neighbours, main link)

**Files:**
- Create: `src/lib/projects.ts`, `tests/unit/projects.test.ts`

**Interfaces:**
- Produces:
  - `sortByOrder<T extends { order: number }>(items: T[]): T[]` (new array).
  - `neighbours<T extends { slug: string; order: number }>(items: T[], slug: string): { prev: T; next: T }` (wraps; throws on unknown slug).
  - `type MainLink = { kind: 'live' | 'repo' | 'video'; url: string; label: string }`.
  - `mainLink(p: { status: ProjectStatus; links?: { live?: string; repo?: string; repoNote?: string; video?: string } }): { link: MainLink | null; note: string | null }`. Labels: `'Visit the live site ↗'`, `'View the code ↗'`, `'Watch the demo ↗'`. Rule from 05: live only when `status === 'live'`; then repo; then video; `note` is null when `link` exists, else `'Live site coming soon'` if `status === 'launching'`, else `links.repoNote ?? null`.

- [ ] **Step 1: Write failing tests:** `neighbours` of `stride` → next `smart-hydro`, prev `wishwreath`; of `smart-hydro` → prev `stride`. `mainLink`: live+live URL → live; `launching` with `links.live` set → not live, falls to repo/video/none; repo beats video; video only → video; none + launching → note "Live site coming soon"; none + in-progress + repoNote "Repo public when finished" → that note; none + nothing → `{ link: null, note: null }`. A table test over the five seeded YAMLs: SmartHydro and Odyssey → `video` (once URLs are filled; with `TBD` the URL is the string `TBD`, so assert `kind` only), Beautiful You → null + "Live site coming soon", Wishwreath and Stride → null + "Repo public when finished".
- [ ] **Step 2:** Run `npm test -- projects`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: project ordering and main-link helpers`.

### Task 9: Home page — hero, principles, waypoint cards (Phase 3, F1, F2, F10)

**Files:**
- Create: `src/components/{Hero,Principles,WaypointCard,StatusTag}.astro`, `tests/e2e/home.spec.ts`
- Modify: `src/pages/index.astro`, `src/styles/components.css`

**Interfaces:**
- Consumes: `site` entry; `projects` collection; `sortByOrder`.
- Produces: `WaypointCard` props `{ project: Project; index: number }` renders `<a class="waypoint" href="/work/{slug}" data-slug="{slug}">` containing thumbnail with `style="view-transition-name: thumb-{slug}"`, title, outcome, `StatusTag`. `StatusTag` props `{ status: ProjectStatus; kinds: string[]; year: number }` — label "In the works" for `in-progress`, "Launching soon" for `launching` (with the 6 px accent dot), nothing extra for others. Home has `<section id="work" aria-labelledby="work-title">`.

- [ ] **Step 1: Write failing tests** in `home.spec.ts`: `hero fits first viewport` at 375×667 and 1440×900 — the h1, positioning line and "Let's talk" button bounding boxes are within the viewport; `exactly one filled button in hero` (`.hero .btn-primary` count 1); `five waypoints in order` (`.waypoint` titles equal `['SmartHydro','Odyssey','Beautiful You','Wishwreath','Stride']`); `status tags` (Wishwreath and Stride show "In the works", Beautiful You "Launching soon"); `waypoints are links to case studies` (hrefs `/work/<slug>`).
- [ ] **Step 2:** Run `npx playwright test home`. Expected: FAIL.
- [ ] **Step 3:** Implement per 03 (Home) and 04 (type scale, Waypoint card, Status tag, responsive table). "See the work ↓" links to `#work`; "Let's talk" to `#contact`; about teaser links `/about`. Thumbnails via `<Image>` with `loading="lazy"`, width/height, 16:10.
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: home hero, principles and waypoints`.

### Task 10: Route line (Phase 3, F2)

**Files:**
- Create: `src/components/RouteLine.astro`, `src/scripts/route-line.ts`, `tests/e2e/route-line.spec.ts`

**Interfaces:**
- Produces: `RouteLine` renders an absolutely positioned SVG (`aria-hidden="true"`) inside `#work` with one static, slightly wobbly path through the waypoint dots (`.waypoint-dot`), `stroke: var(--accent)`, 2 px, round caps. CSS: `stroke-dasharray`/`stroke-dashoffset` animated by `animation-timeline: view()` under `@supports (animation-timeline: view())` and `prefers-reduced-motion: no-preference`. `route-line.ts`: only when `CSS.supports('animation-timeline: view()')` is false, an `IntersectionObserver` sets `--route-progress` (0–1) and toggles `.is-reached` on dots. No JS / reduced motion / Simple view → `html` lacks `data-route-animate`, line fully drawn and all dots filled.
- Path: an SVG sized by CSS to the `#work` track, `viewBox="0 0 100 1000"`, `preserveAspectRatio="none"`, `vector-effect: non-scaling-stroke`; waypoint `n` sits at y = `(n − 0.5) × 200`. Wobble = fixed x offsets `[0, 3, -2, 4, -3, 2]` at the midpoints between waypoints, so the path is identical on every build.

- [ ] **Step 1: Write failing tests:** `reduced motion shows the full line` (`page.emulateMedia({ reducedMotion: 'reduce' })` → path's computed `stroke-dashoffset` is `0px` and all five dots have `.is-reached` or the filled style); `no JS shows the full line` (context `javaScriptEnabled: false`, same assertions); `fallback fills dots on scroll` (in WebKit, scroll `#work` last card into view → last dot reached); `line is decorative` (svg `aria-hidden="true"`).
- [ ] **Step 2:** Run `npx playwright test route-line`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run test:e2e`; then `npm run build` and confirm home JS: sum of `dist/_astro/*.js` referenced by `dist/index.html`, gzipped, ≤ 60 KB (script: `tsx scripts/measure-js.ts index.html` — add it here, printing total gz bytes).
- [ ] **Step 5:** Commit (ask Max) — `feat: scroll-drawn route line with fallbacks`.

### Task 11: Case-study template (Phase 4, F3, F4, F5, F10)

**Files:**
- Create: `src/pages/work/[slug].astro`, `src/components/{UnderTheHood,MyPart}.astro`, `tests/e2e/case-study.spec.ts`

**Interfaces:**
- Consumes: `projects`, `case-studies` collections; `neighbours`, `mainLink`.
- Produces: page structure in 03 order; hero image with `style="view-transition-name: thumb-{slug}"`; `<details class="under-the-hood"><summary>Under the hood</summary>` (two columns: `stack` as a mono list | `decisions` as prose bullets when present; then links — repo, or `repoNote`), `MyPart` only when `team.size > 1`, client name only when `client.permission`. "Next project →" link to `neighbours(...).next`. Section ids: `the-problem`, `what-i-built`, `what-changed`, `the-detail`, `under-the-hood`, `my-part`, `the-argument` (Task 17).
- Cross-document View Transitions: in `base.css`, `@view-transition { navigation: auto; }` inside `@media (prefers-reduced-motion: no-preference)`; disabled in Simple view (`html[data-view=simple]` sets `view-transition-name: none` on thumbs/heroes).

- [ ] **Step 1: Write failing tests:** for each slug, sections appear in 03 order (by heading text); `Under the hood works without JS` (JS disabled, click summary → content visible); `team credit exact` (SmartHydro "My part" contains "Android app + Simple Mode" and "firmware / hardware"; Odyssey contains "design system + UI", "login, settings, language and notifications", "backend / API work"; Beautiful You has no "My part"); `client names hidden without permission` (no "Emeris" text on `/work/smart-hydro` while `permission: false`); `next project loops` (Stride's next → `/work/smart-hydro`); `in-progress note` (Stride shows "Repo public when finished").
- [ ] **Step 2:** Run `npx playwright test case-study`. Expected: FAIL.
- [ ] **Step 3:** Implement per 03 and 04 (12-col grid, text cols 2–8, media breakout to 10).
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: case-study template and five project pages`.

### Task 12: Video player (F9)

**Files:**
- Create: `src/components/VideoPlayer.astro`, `src/scripts/video.ts`, `tests/e2e/video.spec.ts`, `public/video/smart-hydro/sample.mp4` (2 s silent clip generated with ffmpeg, < 100 KB)
- Modify: `src/content/projects/smart-hydro.yaml` (temporary `videos` item pointing at the sample, `title: TBD`, so `build:launch` blocks until Task 23 swaps in the real video)

**Interfaces:**
- Produces: `VideoPlayer` props `{ mp4: string; webm?: string; poster: ImageMetadata; captions?: string; durationSec: number; title: string; linkedin?: string }`. Renders poster `<img>` + 56 px play `<button aria-label="Play video: {title} ({m:ss})">`; on click `video.ts` swaps in `<video controls preload="none" playsinline>` with sources and `<track kind="captions">`, then calls `play()`. On `error`: keep poster, show "Video didn't load — watch it on LinkedIn" with the link. No JS: the button is replaced by a plain link to the MP4.

- [ ] **Step 1: Write failing tests:** `no video bytes before click` (collect `page.on('request')` for `.mp4|.webm` on `/work/smart-hydro` → 0); `click plays` (after click, `video` element exists and `paused === false` or `readyState > 0`); `error shows fallback` (route `**/*.mp4` to 404 → fallback text visible with LinkedIn link); `duration label` shows `0:02`.
- [ ] **Step 2:** Run `npx playwright test video`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: click-to-play video with fallback`.

### Task 13: Simple view (Phase 5, F6)

**Files:**
- Create: `src/components/SimpleViewToggle.astro`, `src/scripts/simple-view.ts`, `src/styles/simple.css`, `tests/e2e/simple-view.spec.ts`
- Modify: `src/scripts/boot.inline.js` (+ `vercel.json` hash), `src/components/Header.astro`, `WaypointCard.astro` (thumbnail wrapper), `RouteLine.astro`

**Interfaces:**
- Produces: `html[data-view="simple"]` contract. Boot script: `?simple=1` → simple (and writes pref); `?simple=0` → standard (writes pref); else pref `view`. Toggle: `<button aria-pressed>` labelled "Simple view" with tooltip text "Inspired by SmartHydro's Simple Mode." (`title` + visible-on-focus tooltip element). `simple.css`: single column, `max-width: 68ch`, `--step-0: 1.1875rem`, hides `.route-line`, thumbnails, paper grain, all transitions; before/after pairs stacked; images other than before/after replaced by `figcaption` alt text.
- Thumbnail suppression: thumbnails stay normal `<img loading="lazy">`; `simple.css` sets their container to `display: none`, and browsers don't fetch lazy images inside hidden containers. The e2e below proves it in both browsers; if WebKit still fetches, switch thumbnails to `data-src` swapped in by a 10-line script only in standard view.

- [ ] **Step 1: Write failing tests:** `toggle persists` (click → reload → `data-view=simple`); `no flash` (pref simple via `addInitScript`; `data-view` is `simple` at `domcontentloaded`); `?simple=1 forces on` and `?simple=0 forces off`; `no thumbnail requests in simple view` (with pref simple, load `/`, scroll to bottom, count requests to `/_astro/*thumb*` → 0); `same text in both views` (`/` and `/work/odyssey`: `innerText` of `main` with whitespace collapsed is identical in both views — hidden alt-text captions excluded by comparing only elements without `.simple-only`); `works when storage throws` (toggle flips attribute, no `pageerror`).
- [ ] **Step 2:** Run `npx playwright test simple-view`. Expected: FAIL.
- [ ] **Step 3:** Implement; update the CSP hash.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: Simple view toggle`.

### Task 14: Lightbox data

**Files:**
- Create: `src/lib/lightbox-data.ts`, `tests/unit/lightbox-data.test.ts`

**Interfaces:**
- Consumes: `mainLink`, `sortByOrder`.
- Produces: `interface LightboxItem { slug: ProjectSlug; title: string; tags: string[]; summary: string; image: { src: string; srcset: string; sizes: string; width: number; height: number; alt: string }; mainLink: MainLink | null; note: string | null; href: string }` and `toLightboxItems(projects: Array<Project & { heroImage: LightboxItem['image'] }>): LightboxItem[]` (sorted by order; `href = /work/{slug}`; `tags = [kinds joined as labels…, String(year), status label if any]`).

- [ ] **Step 1: Write failing tests:** output sorted by order; Beautiful You item has `mainLink: null`, `note: 'Live site coming soon'`; tags for Stride end with `'In the works'`; `href` is `/work/stride`; summary passed through unchanged.
- [ ] **Step 2:** Run `npm test -- lightbox-data`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: lightbox data builder`.

### Task 15: Project lightbox (Phase 6, F22)

**Files:**
- Create: `src/components/Lightbox.astro`, `src/scripts/lightbox.ts`, `tests/e2e/lightbox.spec.ts`
- Modify: `src/pages/index.astro` (embed `<script type="application/json" id="lightbox-data">` from `toLightboxItems`, render `<Lightbox />`), `src/styles/components.css`

**Interfaces:**
- Consumes: `LightboxItem[]` JSON; `.waypoint[data-slug]` links from Task 9.
- Produces: `<dialog id="project-lightbox" aria-labelledby="lb-title">` with close button ("Close ✕"), image, mono tags, `h2#lb-title`, summary, primary action, "Read the full story →", prev/next buttons (`aria-label="Previous project: {title}"` / `"Next project: {title}"`), position text `n / 5` (mobile).
- Behaviour contract (`lightbox.ts`):
  - Intercept plain left clicks on `.waypoint` only when `HTMLDialogElement.prototype.showModal` exists and `html` is not `data-view="simple"`; ignore clicks with `metaKey|ctrlKey|shiftKey|altKey` or `button !== 0`.
  - Open: remember `scrollY` and the opener; `history.pushState({ lightbox: slug }, '', '/work/' + slug)`; render item; `showModal()`; `document.documentElement.classList.add('lb-open')` (`overflow: hidden`); prefetch next item's image (`new Image().src`). Use `document.startViewTransition` for the thumbnail→image morph when supported and motion allowed.
  - Prev/next (buttons, ←/→ keys while open): `history.replaceState` to the new slug; cross-fade 240 ms (motion allowed).
  - Close (Esc via `cancel` event, close button, backdrop click = click whose target is the dialog element itself): if `history.state?.lightbox` then `history.back()` (the `popstate` handler does the actual close); else close directly. Actual close: `dialog.close()`, remove `lb-open`, `scrollTo(0, savedY)`, focus the `.waypoint` of the item currently shown.
  - `popstate` while open → actual close. Loading `/work/<slug>` directly never opens a lightbox (it's the case-study page).
  - Image error → replace with a framed box containing the alt text.
  - No main link → "Read the full story →" gets `.btn-primary`; note shown under it in `--ink-muted`.

- [ ] **Step 1: Write failing tests** in `lightbox.spec.ts`:
  - `click opens lightbox and sets URL` (click SmartHydro → dialog open, URL `/work/smart-hydro`, `h2` "SmartHydro").
  - `Back closes and restores focus` (→ `page.goBack()` → dialog closed, URL `/`, focused element is the SmartHydro `.waypoint`).
  - `Back after browsing closes in one step` (Review Focus 1: open SmartHydro, press ArrowRight ×3, `goBack()` once → closed, URL `/`, focus on the Wishwreath card).
  - `Esc and backdrop close` (each separately).
  - `wraps around` (open Stride, ArrowRight → "SmartHydro"; ArrowLeft → "Stride").
  - `scroll position kept` (Review Focus 2: scroll to `#work` bottom, record `scrollY`, open, close → same `scrollY` ±2; while open, wheel scroll doesn't change `scrollY`).
  - `refresh shows full page` (open, `page.reload()` → no open dialog, case-study h1 "SmartHydro").
  - `modified click opens the page` (Ctrl+click in a new page/popup or same tab → case-study page loads; assert no dialog open in the original page).
  - `Simple view goes straight to page` (`?simple=1`, click → URL `/work/smart-hydro` and case-study h1).
  - `no main link state` (Beautiful You: "Read the full story →" has class `btn-primary`, note "Live site coming soon" visible; Stride note "Repo public when finished").
  - `main link label` (SmartHydro primary reads "Watch the demo ↗" — skip assertion of href while it's TBD).
  - `image error fallback` (route the hero image URL to 404 → alt text box visible).
- [ ] **Step 2:** Run `npx playwright test lightbox`. Expected: FAIL.
- [ ] **Step 3:** Implement per the contract and 04 (Project lightbox component).
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: PASS in Chromium and WebKit. Check lightbox script gz size ≤ 6 KB with `scripts/measure-js.ts`.
- [ ] **Step 5:** Commit (ask Max) — `feat: project lightbox`.

### Task 16: Before/after slider (F7)

**Files:**
- Create: `src/lib/slider.ts`, `src/components/BeforeAfter.astro`, `src/scripts/before-after.ts`, `tests/unit/slider.test.ts`, `tests/e2e/before-after.spec.ts`
- Modify: `src/pages/work/[slug].astro` (render when `project.beforeAfter` non-empty)

**Interfaces:**
- Produces: `nextSliderValue(current: number, key: string): number | null` — ArrowLeft/ArrowDown −5, ArrowRight/ArrowUp +5, PageDown −10, PageUp +10, Home 0, End 100, clamp 0–100, unknown key → `null`. `percentFromPointer(clientX: number, left: number, width: number): number` — clamp 0–100, one decimal.
- Component: browser-chrome frame (URL text "beautifulyou.co.za"), labels "Before"/"After", handle `role="slider"` `aria-valuemin=0` `aria-valuemax=100` `aria-valuenow` `aria-valuetext="{n}% showing the new site"`, `aria-label="Compare old and new site"`. No JS or Simple view → two stacked figures with captions "Before" and "After".

- [ ] **Step 1: Write failing tests:** unit — `nextSliderValue(50,'ArrowRight') === 55`, `(98,'ArrowRight') === 100`, `(3,'ArrowLeft') === 0`, `(40,'Home') === 0`, `(40,'End') === 100`, `(40,'PageUp') === 50`, `(40,'a') === null`; `percentFromPointer(150, 100, 200) === 25`, `(50, 100, 200) === 0`, `(400, 100, 200) === 100`. e2e (needs a `beforeAfter` entry: add placeholder before/after images to `beautiful-you.yaml`) — focus handle, press End → `aria-valuenow=100`; drag to the middle → 45–55; JS disabled → two figures with "Before" and "After".
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement (clip-path on the "after" image driven by a CSS variable).
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: accessible before/after slider`.

### Task 17: Odyssey "The argument" aside (F8)

**Files:**
- Create: `src/components/ArgumentAside.astro`, `tests/e2e/argument.spec.ts`
- Modify: `src/pages/work/[slug].astro`, `src/content/projects/odyssey.yaml` (`argument` rows: Icon → verdict Conceded; Colour → Won; Type → Blended; `mine`/`theirs`/`final` text `TBD` until Max supplies them)

**Interfaces:**
- Produces: `<aside id="the-argument" aria-labelledby="arg-title">` with mono heading "THE ARGUMENT", one row per item: topic, Mine, Theirs, Final, verdict. Renders nothing when `argument` is empty/absent. Text only — no swatches unless real values are supplied later.

- [ ] **Step 1: Write failing tests:** Odyssey has `#the-argument` with three rows and verdicts "Conceded", "Won", "Blended" in that order; `/work/stride` has no `#the-argument`; About's link `/work/odyssey#the-argument` scrolls the aside into view.
- [ ] **Step 2:** Run `npx playwright test argument`. Expected: FAIL.
- [ ] **Step 3:** Implement per 04 (Aside).
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: Odyssey argument aside`.

### Task 18: About, privacy and 404 pages (F11, F15, F18)

**Files:**
- Create: `src/pages/about.astro`, `src/pages/privacy.astro`, `src/pages/404.astro`, `tests/e2e/pages.spec.ts`

**Interfaces:**
- Consumes: `pages` collection; `site.easterEggs.notFoundTitle` / `notFoundLine`.
- Produces: `/about` (photo slot renders only if `photo` set), `/privacy`, `404.html` with the offside-flag inline SVG (`aria-hidden`), buttons "Home" (`/`) and "See the work" (`/#work`). 404 and privacy use `noIndex`.

- [ ] **Step 1: Write failing tests:** `/about` has one h1, word count of `main` prose ≤ 600, link to `/work/odyssey#the-argument` and `/work/stride`, no element with role `progressbar` or text matching `/\d+%/` (no skill bars); `/privacy` mentions "Vercel" and "cookies"; `/does-not-exist` shows "This page is offside." and has links to `/` and `/#work`.
- [ ] **Step 2:** Run `npx playwright test pages`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: about, privacy and 404 pages`.

### Task 19: Contact block and CV link (F12, F13)

**Files:**
- Create: `src/components/ContactBlock.astro`, `src/scripts/copy-email.ts`, `tests/e2e/contact.spec.ts`
- Modify: `src/layouts/BaseLayout.astro` (replace placeholder), `src/components/Header.astro` (CV link)

**Interfaces:**
- Produces: `<section id="contact" aria-labelledby="contact-title">` with "Let's talk." (Zodiak), microcopy, `<a href="mailto:{email}">` in mono, Copy button (`<button type="button" data-copy="{email}">Copy</button>`), `<p aria-live="polite" class="copy-status">`, LinkedIn, GitHub, CV, location. CV links render only when `public/max-daniels-cv.pdf` exists at build time (`fs.existsSync` in frontmatter).
- `copy-email.ts`: `navigator.clipboard.writeText`; success → button text "Copied ✓" in `--success` for 2 s and status "Email copied"; failure or no clipboard API → select the address text (Range) and status "Press Ctrl+C to copy" (`⌘C` when `navigator.platform` / `userAgentData.platform` is macOS).

- [ ] **Step 1: Write failing tests:** `copy announces` (grant `clipboard-read`/`clipboard-write` in Chromium; click Copy → status "Email copied", clipboard text equals the email); `copy fallback` (Review Focus 4: `addInitScript` deleting `navigator.clipboard` → status "Press Ctrl+C to copy" and `getSelection().toString()` equals the email); `mailto works without JS`; `CV link hidden without the file` (no `a[href="/max-daniels-cv.pdf"]` while the file is absent); every page has `#contact`.
- [ ] **Step 2:** Run `npx playwright test contact`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: contact block with accessible copy`.

### Task 20: Easter eggs (F15)

**Files:**
- Create: `src/lib/footer.ts`, `src/scripts/console-hello.ts`, `tests/unit/footer.test.ts`, `tests/e2e/easter-eggs.spec.ts`
- Modify: `src/components/Footer.astro`

**Interfaces:**
- Produces: `pickFooterLine(lines: string[], random: () => number = Math.random): string` (throws on empty array). Footer renders `footerLines[0]` at build time; a tiny script swaps in a random line after load (same element, same height — `min-height` set to one line). © year has `title` and a focusable tooltip showing `copyrightTooltip` ("COYG · Go Bokke"). `console-hello.ts` logs `consoleMessage` once.

- [ ] **Step 1: Write failing tests:** unit — `pickFooterLine(['a','b','c'], () => 0.99) === 'c'`, `(…, () => 0) === 'a'`, empty array throws. e2e — footer line is one of the three lines in `site.yaml`; © tooltip text "COYG · Go Bokke" appears on focus; console receives the message once; footer height is equal before and after the swap (no layout shift).
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5:** Commit (ask Max) — `feat: footer and console easter eggs`.

### Task 21: SEO, social cards and analytics (Phase 8, F16, F17)

**Files:**
- Create: `src/components/Seo.astro`, `src/pages/og/[slug].png.ts`, `src/assets/og/` (Zodiak and Atkinson **TTF/OTF** — satori can't read WOFF2), `public/robots.txt`, `tests/e2e/seo.spec.ts`
- Modify: `astro.config.mjs` (@astrojs/sitemap), `BaseLayout.astro`

**Interfaces:**
- Produces: `Seo` props `{ title: string; description: string; path: string; ogImage: string; noIndex?: boolean; jsonLd?: object }` → `<title>`, meta description, canonical (`site` + path), Open Graph + Twitter `summary_large_image`, optional `application/ld+json`. Home passes a `Person` JSON-LD (`name`, `url`, `sameAs` [GitHub, LinkedIn], `jobTitle: "Software engineer"`).
- OG endpoint: `getStaticPaths` for `home`, `about` and the five slugs → 1200×630 PNG: paper background, title in Zodiak, outcome in Atkinson, a short accent route stroke.
- Analytics: `<script defer src="/_vercel/insights/script.js"></script>` in the layout, only when `import.meta.env.PROD` (external, so CSP-safe).

- [ ] **Step 1: Write failing tests:** every page has a unique `<title>` and a description ≤ 160 chars; `og:image` URL returns 200 with `content-type: image/png`; home has JSON-LD with `"@type":"Person"`; `/sitemap-index.xml` lists the case studies; `/robots.txt` points to the sitemap; `no cookies` — after visiting all pages, `context.cookies()` is empty and no response has `set-cookie`.
- [ ] **Step 2:** Run `npx playwright test seo`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run test:e2e` and `npm run build`. Expected: PASS; inline-script guard passes (JSON-LD is allowed).
- [ ] **Step 5:** Commit (ask Max) — `feat: SEO, social cards and analytics`.

### Task 22: Accessibility, overflow and performance sweep

**Files:**
- Create: `tests/e2e/a11y.spec.ts`, `tests/e2e/overflow.spec.ts`, `tests/e2e/keyboard.spec.ts`
- Modify: `lighthouserc.json` (urls: `/`, `/work/smart-hydro`, `/work/beautiful-you`, `/about`), any component that fails

**Interfaces:**
- Consumes: everything.

- [ ] **Step 1: Write the tests:** `a11y` — axe (`wcag2a, wcag2aa, wcag21aa, wcag22aa`) on every page × light/dark × standard/simple, plus home with the lightbox open in both themes → zero `serious`/`critical`. `overflow` (Review Focus 5) — at 320×640 on every page, and on `/` with each of the five lightboxes open, `document.documentElement.scrollWidth <= 320`; then in the open lightbox replace the summary text via `page.evaluate` with a 280-character string containing one 40-character unbroken word, and the title with a 60-character string → still no horizontal overflow (needs `overflow-wrap: anywhere` on those elements). `keyboard` — Tab from the top reaches skip link first; skip link moves focus to `main`; every interactive element on `/` is reachable and shows an outline of 2 px (computed `outline-width`); all buttons/links ≥ 44×44 px (bounding boxes) except inline text links in prose.
- [ ] **Step 2:** Run `npm run test:e2e`. Fix every failure in the owning component (not in the test).
- [ ] **Step 3:** Run `npm run build` then `npm run lhci`. Expected: Performance ≥ 95, Accessibility 100, Best practices 100, SEO 100 on all four URLs; CLS < 0.02. Run `tsx scripts/measure-js.ts index.html` → ≤ 60 KB gz; CSS total ≤ 30 KB gz.
- [ ] **Step 4:** Run the full gate: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, `npm run lhci`. Expected: all pass; paste outputs in the task report.
- [ ] **Step 5:** Commit (ask Max) — `test: accessibility, overflow and performance gates`.

### Task 23: Deploy preview, then launch (Phase 9)

**Files:**
- Modify: content files and assets as Max supplies them; `astro.config.mjs` `site`.

- [ ] **Step 1:** With Max: create the public GitHub repo `max-adaniels/portfolio` and push (ask first). Import into Vercel (Max does the import and any account steps). Confirm the preview URL serves the site.
- [ ] **Step 2:** `curl.exe -I https://<preview-url>/` → all headers from Task 2 present. Load the preview in Chrome with devtools open → no CSP violations in the console on every page.
- [ ] **Step 3:** Replace TBDs from Max's answers (README open questions 1–8): email, LinkedIn, CV PDF, photo, permissions (set `client.permission`), real numbers with `source`, Odyssey argument text, LinkedIn video URLs. Swap the sample video for compressed real videos (H.264 CRF 26, ≤ 1080p, ≤ 8 MB each; WebVTT captions if speech). Replace placeholder screenshots with real ones after Max and you review each image for keys, emails, personal data; Wishwreath from demo data only.
- [ ] **Step 4:** Run `npm run build:launch`. Expected: PASS (no TBD, CV present). Run the full gate from Task 22.
- [ ] **Step 5:** Real devices: iPhone Safari, Android Chrome, Windows Edge — open each page, both toggles, lightbox, slider, video, copy button. VoiceOver and NVDA pass on home + one case study. Record results in `docs/launch-check.md`.
- [ ] **Step 6:** LinkedIn Post Inspector on `/` and one case study → correct card. `/does-not-exist` → status 404 (`curl.exe -I`).
- [ ] **Step 7:** Hallway test with 3 people (Max runs it): can they say what Max does after the first screen? Note answers in `docs/launch-check.md`.
- [ ] **Step 8:** Domain (if bought): connect in Vercel, update `site` in `astro.config.mjs`, rebuild, recheck canonical and OG URLs.
- [ ] **Step 9:** Commit and push (ask Max) — `content: launch content`. Promote to production in Vercel only when Max says so.
