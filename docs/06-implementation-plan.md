# 06 · Implementation plan: Max Daniels portfolio

Feature IDs refer to [01-product-requirements.md](01-product-requirements.md). Build test-first where there's logic (schemas, toggles, slider, TBD check); visual work is verified with Playwright screenshots + axe.

Effort: S ≈ half a day, M ≈ 1 day, L ≈ 2–3 days (one person with a coding agent).

## Phase 0 · Foundations (M)

**Goal:** an empty Astro site deployed with all checks in CI.
**Tasks:** scaffold Astro 5 + strict TS; ESLint, Prettier (`endOfLine: "auto"`), Vitest, Playwright (Chromium + WebKit), axe, Lighthouse CI; GitHub Actions workflow; `vercel.json` with security headers (02); public repo `max-adaniels/portfolio`; Vercel project + preview deploys.
**Depends on:** nothing.
**Acceptance:** `npm run lint`, `typecheck`, `test`, `build`, `test:e2e` all pass locally and in CI; preview URL serves a "Hello" page with all headers (`curl -I`).

> **Agent prompt:** "Read `docs/02-technical-requirements.md`. Scaffold Phase 0 of `docs/06-implementation-plan.md`: Astro 5 static site, strict TypeScript, ESLint + Prettier (endOfLine auto), Vitest, Playwright with Chromium and WebKit, @axe-core/playwright, Lighthouse CI with the budgets in 02, a GitHub Actions workflow running format check, lint, `astro check`, unit tests, build, e2e and Lighthouse. Add `vercel.json` with the security headers in 02. Don't add any pages beyond a placeholder index. Stop any dev server you start."

## Phase 1 · Design tokens, fonts and layout shell (M)

**Goal:** the visual system from 04 exists as CSS and a base layout.
**Tasks:** `tokens.css` (colours both themes, type scale, spacing, motion); self-hosted Zodiak + Atkinson Hyperlegible Next/Mono with fallback metrics; base layout with header, skip link, footer, contact block shell; theme boot script (no flash) with CSP hash; theme toggle (F14); icons (6 inline SVGs).
**Depends on:** Phase 0.
**Acceptance:** both themes pass axe with 0 serious issues; no CLS on font swap (Lighthouse CLS < 0.02); theme persists across reloads with no flash (e2e).

> **Agent prompt:** "Read `docs/04-design-brief.md` fully. Implement Phase 1 of `docs/06-implementation-plan.md`: tokens as CSS custom properties exactly as specified, self-hosted fonts with fallback metric overrides, the base layout (header, skip link, footer, contact block shell), and the theme toggle (F14) with an inline boot script whose hash is added to the CSP in `vercel.json`. Write the e2e for no-flash theme persistence first."

## Phase 2 · Content model and validation (M)

**Goal:** every content file from 05 exists with schemas; draft content in place.
**Tasks:** `content.config.ts` with all collections and refinements (05); remark plugin enforcing case-study H2 order; `TBD` check script and `build:launch` (F19); seed YAML/MDX for all five projects from the facts table in 01 (TBD where unknown); `site.yaml` copy from 04.
**Depends on:** Phase 0.
**Acceptance:** unit tests prove each validation rule in 05 rejects bad data; `npm run build` passes with a Draft ribbon; `npm run build:launch` fails listing every TBD with file and line.

> **Agent prompt:** "Read `docs/05-backend-schema.md` and the 'Content facts' table in `docs/01-product-requirements.md`. Implement Phase 2: content collections and zod schemas exactly as in 05, the case-study heading-order check, and the TBD launch check (F19). Write failing unit tests for each validation rule first. Seed content only from the facts in 01 — never invent numbers, testimonials or client names; use TBD instead."

## Phase 3 · Home page with route line (L)

**Goal:** `/` complete (F1, F2, F10).
**Tasks:** hero; principles strip; waypoint cards; route line SVG with CSS scroll-driven drawing, IntersectionObserver fallback, static no-JS state, reduced-motion state; status tags.
**Depends on:** Phases 1–2.
**Acceptance:** hero fits first viewport at 375×667 and 1440×900 (Playwright screenshot); route draws on scroll in Chromium and fallback works in WebKit/Firefox; reduced-motion shows full line; Lighthouse ≥ 95 performance; JS ≤ 60 KB gz.

> **Agent prompt:** "Read `docs/03-app-flow.md` (Home) and `docs/04-design-brief.md` (Waypoint card, Motion, Imagery). Build Phase 3: the home page with hero, principles strip and the scroll-drawn route line linking five waypoint cards. Use `animation-timeline: view()` with an IntersectionObserver fallback and a fully drawn static state for no-JS and reduced motion. Add Playwright tests for first-viewport fit and reduced motion."

## Phase 4 · Case study template and five pages (L)

**Goal:** all `/work/<slug>` pages (F3, F4, F5, F9, F10).
**Tasks:** template with fixed section order; Under the hood `<details>`; My part block; video component (click-to-play, poster, captions, error fallback); Next project loop; View Transition from thumbnail to hero; fill MDX bodies from 01 facts.
**Depends on:** Phases 2–3.
**Acceptance:** all five pages build; F5 text matches 01 exactly; no video bytes requested before click (network assertion in e2e); Next project loops; `<details>` works with JS disabled.

> **Agent prompt:** "Read `docs/03-app-flow.md` (case study template), `docs/04-design-brief.md` (Details panel, Video) and `docs/05-backend-schema.md` (project, caseStudy). Build Phase 4: the case-study template, Under the hood panels, My part block, the click-to-play video component and Next-project loop, then render all five projects. Credit team work exactly as listed in F5 of 01. Test that videos make no network request before click."

## Phase 5 · Simple view (M)

**Goal:** the signature toggle on every page (F6).
**Tasks:** toggle component; boot script applies `data-view="simple"` before paint; `?simple=1` override; CSS for simple layout; lazy media suppressed while on; tooltip.
**Depends on:** Phases 3–4.
**Acceptance:** e2e: toggle persists, no flash, `?simple=1` works, no thumbnail image requests in simple view, all text content identical between views (DOM text comparison), axe clean in both views.

> **Agent prompt:** "Read F6 in `docs/01-product-requirements.md` and the Simple view notes in 03 and 04. Implement Phase 5 test-first: write e2e tests for persistence, no-flash, `?simple=1`, no thumbnail requests, and identical text content between views, then build the toggle. Add the boot script hash to the CSP."

## Phase 6 · Project lightbox and extras (L)

**Goal:** the project lightbox on the home page (F22), the Beautiful You before/after slider (F7) and the Odyssey argument aside (F8).
**Tasks:** `mainLink()` helper and lightbox JSON built at build time (05); lightbox on `<dialog>` with URL sync (`pushState` on open and on prev/next, `popstate` closes), ←/→ keys, arrows, focus return, thumbnail→image View Transition, next-image prefetch; plain-link behaviour for modified clicks, no JS, missing `showModal` and Simple view. Then the accessible slider (`role="slider"`, arrow/Home/End keys, pointer drag, value text) with a stacked fallback, and the argument aside rendered from `project.argument` (hidden when empty).
**Depends on:** Phases 3–5.
**Acceptance:** unit tests for `mainLink()` (every status/link combination) and slider maths; e2e: click opens the lightbox and the URL becomes `/work/<slug>`; Back closes it and focus returns to the card; Esc and backdrop close it; → from Stride wraps to SmartHydro; refreshing `/work/<slug>` shows the full page; Ctrl-click opens the page; in Simple view a click goes to the page; axe clean with the lightbox open in both themes; slider keyboard operation; aside absent when no data.

> **Agent prompt:** "Read F22, F7 and F8 in `docs/01-product-requirements.md`, the lightbox section of `docs/03-app-flow.md`, the matching components in `docs/04-design-brief.md` and the main-link rule in `docs/05-backend-schema.md`. Build Phase 6 test-first. Start with unit tests for `mainLink()` and e2e tests for the lightbox's URL, Back, Esc, focus-return, wrap-around, refresh, modified-click and Simple-view behaviour, then build the lightbox on a native `<dialog>` with no library. Then build the before/after slider with full keyboard support and a stacked no-JS fallback, and the Odyssey 'The argument' aside rendered only from real data."

## Phase 7 · About, contact, CV, privacy, 404, easter eggs (M)

**Goal:** remaining pages and personality (F11, F12, F13, F15, F18).
**Tasks:** `/about` from MDX; contact block with copy button and `aria-live`; CV link hidden until the PDF exists (build check); `/privacy`; `/404` with offside flag SVG; rotating footer line; © tooltip; console message.
**Depends on:** Phases 1–2.
**Acceptance:** copy button announces confirmation (e2e with clipboard permission); 404 served with status 404 on Vercel; no easter egg changes layout (screenshot diff).

> **Agent prompt:** "Read 03 (About, Privacy, 404, Contact) and the easter-egg copy in 04. Build Phase 7: about page, contact block with an accessible copy-to-clipboard button, CV link that only renders when `public/max-daniels-cv.pdf` exists, privacy page, 404 page and the footer/console easter eggs. All copy comes from `src/content/site.yaml`."

## Phase 8 · SEO, analytics, social cards (S)

**Goal:** F16, F17.
**Tasks:** per-page meta; OG images with satori; `Person` JSON-LD; sitemap; robots; Vercel Web Analytics.
**Depends on:** Phases 3–7.
**Acceptance:** Lighthouse SEO 100; OG image exists for each page; no cookies set (e2e checks `document.cookie` and response headers).

> **Agent prompt:** "Implement Phase 8 from `docs/06-implementation-plan.md`: meta tags, build-time OG images with satori, Person JSON-LD, sitemap, robots.txt, and Vercel Web Analytics. Add an e2e asserting the site sets no cookies."

## Phase 9 · Real content, polish and launch (M + waiting on Max)

**Goal:** production launch.
**Tasks:** replace every TBD with Max's real content (see README open questions); compress and add videos; screenshot review for secrets/personal data; copy edit against the banned-phrases list (04); cross-browser pass (incl. a real iPhone and Android phone); Lighthouse on production; domain (if bought).
**Depends on:** all phases + content from Max.
**Acceptance:** `npm run build:launch` passes; launch checklist complete.

> **Agent prompt:** "Run the launch checklist in `docs/06-implementation-plan.md`. Report every unchecked item with evidence (command + output). Don't change copy without listing the change."

## After launch

- **F20 Project filter** (S): add when the project count passes six.
- **F21 Field notes** (M): new `notes` collection, index and post template reusing the case-study column.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Looks generic despite the brief | Fails the core goal | Hallway test after Phase 3 with 3 people; compare against the anti-goals in 01 |
| Content not ready (CV, photo, permissions, numbers) | Launch slips | Build with TBDs; `build:launch` lists exactly what's missing |
| Secrets leak through screenshots of private repos | Security incident for team/client | Manual screenshot review step in Phase 9; never screenshot config files |
| Scroll-driven animation support differs | Broken route line on some browsers | Fallback + static state, tested in WebKit |
| Videos bloat the repo | Slow clones/deploys | Compression target; move to Vercel Blob if > 200 MB |
| Overclaiming team work | Credibility loss in interviews | F5 wording fixed in content; schema refinement requires `myPart` |

## Testing plan

- **Unit (Vitest):** schemas and refinements, TBD checker, slider maths, next-project order, footer rotation.
- **E2E (Playwright, Chromium + WebKit):** journeys J1–J4 from 03; theme and Simple view persistence/no-flash; keyboard-only navigation of every page; video no-preload; copy button; 404 status.
- **Accessibility:** axe on every page × 2 themes × 2 views; manual VoiceOver (iOS) and NVDA (Windows) pass in Phase 9.
- **Performance:** Lighthouse CI budgets on every PR.
- **Visual:** Playwright screenshots at 375 / 768 / 1440 for home and one case study.

## Launch checklist

- [ ] `npm run build:launch` passes (no TBD left)
- [ ] CV PDF, photo, email, LinkedIn in place
- [ ] Client permissions confirmed (Beautiful You, Emeris) or names hidden
- [ ] Screenshots reviewed for keys, emails, personal data; Wishwreath demo data only
- [ ] Videos compressed, captioned where speech exists
- [ ] Lighthouse mobile on production: ≥ 95 / 100 / 100 / 100
- [ ] axe clean in both themes and both views
- [ ] Real-device check: iPhone Safari, Android Chrome, Windows Edge
- [ ] `curl -I` shows security headers on production
- [ ] OG cards checked with LinkedIn Post Inspector
- [ ] 404 returns status 404
- [ ] Hallway test: 3 people can say what Max does after the first screen
- [ ] Custom domain connected (if bought) and canonical URLs updated
