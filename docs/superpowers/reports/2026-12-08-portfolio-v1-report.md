# Portfolio v1: build report (Tasks 1–22)

Branch `feat/portfolio-v1`, local only, nothing pushed. Task 23 (GitHub repo, Vercel import, real content, device checks) is yours.

## Where it stands

- Gate on the final commit: format, lint, typecheck clean. Unit 95/95. E2E 209 passed, 3 skipped (WebKit-only skips, listed in the rulings). Lighthouse passes on `/`, `/work/smart-hydro`, `/work/beautiful-you` and `/about`: performance ≥ 0.98, accessibility, best practices and SEO all 1, CLS < 0.02.
- Budgets: home JS 3.2 KB gz (cap 60 KB). CSS 6.2 KB gz (cap 30 KB).
- `npm run build:launch` fails on purpose until every `TBD` is filled and `public/max-daniels-cv.pdf` exists. It now also flags the `TBD` domain in `astro.config.mjs` and `public/robots.txt`.

## Final review

A fresh reviewer read the whole branch. I fixed five findings, each test-first:

1. **Production would have been a draft.** Vercel runs `npm run build` by default, which would show the "Draft — not for sharing" ribbon and skip the TBD gate. `vercel.json` now runs `npm run build:vercel`: the launch build on production deploys, the draft build on previews.
2. **Scrolling on a phone moved the before/after slider.** A touch now starts a drag only after a mostly sideways move.
3. **A quick double Esc on the lightbox** could leave the home page unable to scroll, or step back off the site. Cleanup now runs on the dialog's own close, and only one Back is taken.
4. **The lightbox's main button linked to `/TBD`** for SmartHydro and Odyssey in draft previews. A `TBD` URL now counts as no link, so "Available on request" shows instead.
5. **The privacy page understated what is processed.** It now says that Vercel receives IP addresses and browser details with each request, and that the theme and Simple view choices stay in local storage on your device.

## Deferred minors

- After closing the lightbox, pressing Forward shows the home page under a `/work/x` URL.
- The copy-email fallback tells phone users "Press Ctrl+C", but they have no keyboard.

## For Task 23

- Set the real domain in `astro.config.mjs` (`site`) and `public/robots.txt`.
- Fill every `TBD` (`npm run build:launch` lists them with file and line) and add the CV PDF.
- Confirm Wishwreath's status: it is live, but it is tagged "In the works" until you decide on links.
- Device checks still open: iOS Safari scroll lock in the lightbox, the Safari clipboard, Safari Tab order, and the view transition from the lightbox to the case page.
- `/about` CLS measures 0.018 against a 0.02 cap. If it ever trips, preload Atkinson 700.

## Rulings I made (all, in order, from the ledger)

- Ruling: commits are local per task without Co-Authored-By trailer — Max's explicit instruction overrides plan Global Constraints — none
- Pre-flight: T5 schemas -> T7 content: T7 seeds `email/linkedin/links.video: TBD` but 05 types them email/url. Ruling: schema accepts the literal "TBD" for url/email fields (tbdOr helper) — spec F19 says TBD placeholders must build in draft and fail only build:launch — cost if wrong: a typo'd TBD-like value slips through; check-launch still catches TBD.
- Pre-flight: T23 needs Max (GitHub repo, Vercel import, real content, devices). Ruling: run T1–T22 natively, stop before T23 — external/outward-facing actions — none.
- Ruling: context7 needs /mcp auth and is unavailable; use built-in knowledge of Astro 5 / Playwright APIs and verify by running — cost if wrong: API drift caught by build/tests.
- Task 2: Ruling: added scripts/update-csp-hash.ts helper + X-Frame-Options/object-src/font-src extras beyond plan — keeps hash updates mechanical; extra headers only tighten — none
- Task 3: fonts dist total 107356 B (<=120 KB). Ruling: Zodiak TTFs + licence copied to src/assets/og now (needed in Task 21) — saves a second download — none. Ruling: fallback metrics computed once with @capsizecss (not kept as a dependency) — values are static CSS — re-measure if fonts change.
- Task 4: Ruling: header CTA 'Let's talk' + mobile Menu sheet with Esc close; no-JS mobile header wraps links inline — 03/04 header spec — none
- Task 5: Ruling: image fields are `{ src: image(), alt }` and unit tests stub image as `() => z.string()` (plan's stub put alt inside image()) — matches 05 "image() + alt" — none.
- Task 5: Ruling: build:launch is detected via npm_lifecycle_event === 'build:launch' or LAUNCH=1 (no cross-env on Windows) — same effect — none.
- Task 5: Ruling: site singleton uses an inline loader over site.yaml; cross-entry projectCollectionRefinement runs when pages load projects (src/lib/content.ts, Task 7/9) — content.config can't see all entries — none.
- Task 7: Ruling: years set to 2026 and stacks/decisions taken from Max's Obsidian project notes (01's facts table has no years/stacks) — real facts, not invented — cost: Max may prefer fewer stack items.
- Task 7: Ruling: Wishwreath stays status in-progress (01 facts say live, but Max decided no link until repos are public; status live would require links.live) — cost: tag says "In the works" for a live app; Max can change.
- Task 7: Ruling: placeholder image alt texts contain "(TBD)" so build:launch blocks until real screenshots replace them — none.
- Task 9: Ruling: heading-order check normalises curly apostrophes (Astro smartypants turns I'm into I’m) — found when build failed; unit test added RED→GREEN — none.
- Task 9: Ruling: header "Let's talk" uses the outline button so the hero keeps the only filled button on screen (04: one primary in hero) — cost: slightly less prominent header CTA.
- Task 9: Ruling: src/lib/content.ts getProjects() runs projectCollectionRefinement + 1:1 case-study check at build — none.
- Task 10: Ruling: waypoint rows are equal height (grid-auto-rows 1fr, no gap) and the path spans 0→1000, so dots sit on the static path and the drawn head tracks 60% of the viewport — plan's (n-0.5)*200 layout assumes equal rows — cost: some rows get extra whitespace.
- Task 10: Ruling: data-route-animate is 'css' or 'fallback' (plan: presence only), so a test can force the IntersectionObserver path in every browser — none.
- Task 11: Ruling: Odyssey "detail I'm proud of" rewritten to the journey world map (03 names it; seed text used the design system) — spec wins — none.
- Task 11: Ruling: section order tested via [data-section] ids; MDX h2s mapped to the-problem/what-i-built/what-changed/the-detail by a SectionH2 component; the-argument expectation added in Task 17 — none.
- Task 11: Ruling: header shows mainLink label/note (TBD URLs hidden) so in-progress pages show "Repo public when finished" visibly (03 states) — none.
- Task 12: Ruling: sample clip recorded with Chromium MediaRecorder (no ffmpeg on the machine; 3 KB MP4 + WebM) — avoids downloading a binary — none.
- Task 12: Ruling: videos render after the case body (before Under the hood), not inside "What I built" — MDX can't take the player mid-section without per-file imports — cost: video sits after "The detail" text.
- Task 12: Ruling: LinkedIn link in the error message only renders when links.video is a real URL (TBD in draft) — test checks message text only — none.
- Task 12: Ruling: watchdog fails the player when nothing loaded and network idle for 2 s (WebKit-Windows never fires error on 404) — found by e2e — cost: none for working videos.
- Task 13: Ruling: thumbnail-request test counts any /_astro image on home (placeholder thumbs dedupe to hero.* filenames) — found when test passed before implementation — none.
- Task 13: Ruling: Simple view keeps the video player (it is information, not decoration); only the case hero image becomes an alt-text caption, and thumbnails/route/dots hide — 01 "never hides information" — cost: a poster image still shows in Simple view.
- Task 14: Ruling: kind/status labels moved to src/lib/labels.ts (no astro:content import) so lightbox-data is unit-testable — none.
- Task 15: Ruling: scroll-kept test opens via element.click() (Playwright's click scrolls the card into view first and moved the page 53 px) — test now isolates the lightbox — none.
- Task 16: Ruling: added required `url` to beforeAfter schema items (frame URL text came from the plan, not content) — keeps the domain in content, not code — cost if wrong: one schema field to drop
- Task 16: Ruling: new site on the left of the handle, so the value (percent of new site) moves with ArrowRight and the pointer — cost if wrong: swap sides in CSS
- Task 17: Ruling: About-link click test moved to Task 18 (no /about page yet); Task 17 tests the #the-argument anchor directly — cost if wrong: none, Task 18 adds the click test
- Task 17: Ruling: aside text is TBD in all mine/theirs/final cells until Max supplies them (brief says so) — build:launch will block on them
- Task 18: Ruling: added src/layouts/ProsePage.astro shared by /about and /privacy (not in the file list) — avoids two copies of the same page — cost if wrong: inline it
- Task 19: Ruling: "copy announces" skipped in WebKit (Playwright grants clipboard permissions only in Chromium); WebKit still runs the fallback test — cost if wrong: a Safari-only clipboard bug goes unseen until device checks
- Task 19: Ruling: added src/lib/cv.ts cvExists() + unit test, used by ContactBlock and Header (replaces the empty cv slot) — cost if wrong: none
- Task 19: Ruling: LinkedIn link hidden while TBD; email shows TBD in draft so the gap is visible — build:launch blocks both
- Task 20: Ruling: footer lines share one grid cell (inactive ones visibility:hidden) instead of min-height one line — the longest line wraps on phones, so one-line min-height would still shift — cost if wrong: none
- Task 20: Ruling: footer GitHub link now reads site.siteRepo instead of a hard-coded URL — cost if wrong: none
- Task 21: Ruling: OG PNG via satori -> sharp (sharp pinned to the version Astro already ships), Atkinson from the @fontsource .woff (satori reads WOFF, not WOFF2) — no extra renderer dependency — cost if wrong: swap in @resvg/resvg-js
- Task 21: Ruling: sitemap excludes /privacy and /404 (both noindex) — cost if wrong: none
- Task 21: Ruling: check-launch now also scans astro.config.mjs and public/robots.txt for TBD (site domain feeds canonicals, sitemap, robots) — cost if wrong: none
- Task 21: Ruling: Vercel analytics script 404s in local preview (no /_vercel there); harmless, only real on Vercel — cost if wrong: a console error in local runs
- Task 22: Ruling: Vercel analytics tag emitted only when VERCEL=1 at build (not every PROD build) — locally it 404s and fails LHCI best-practices (errors-in-console) — cost if wrong: no analytics if Vercel ever stops setting VERCEL=1
- Task 22: Ruling: added public/favicon.svg (missing favicon 404 also logged a console error) — cost if wrong: none
- Task 22: Ruling: Tab-order and skip-link tests skipped in WebKit (Tab skips links unless the macOS setting is on); target-size, axe and overflow run in both — cost if wrong: a Safari-only focus bug goes unseen until device checks
- Task 22: Ruling: overflow test checks scrollWidth vs clientWidth per element and on .lb-panel (a box check cannot see a spilled word); verified it fails with overflow-wrap off — cost if wrong: none
- Task 22: Ruling: WebKit "preloaded but not used" font warning left as is — preload URLs match the @font-face src exactly; Safari warns when first use comes after load — cost if wrong: a wasted preload on Safari
- Final: Ruling: JSON in set:html does not escape </script> — content is author-controlled, not exploitable — cost if wrong: a page breaks if Max writes </script> in content
- Final: Ruling: bfcache restore with dialog open, cross-document VT from the lightbox, iOS scroll lock — left to Task 23 device checks — cost if wrong: cosmetic glitches on some devices
- Final: Ruling: Wishwreath stays "In the works" though live — Max to confirm before launch
