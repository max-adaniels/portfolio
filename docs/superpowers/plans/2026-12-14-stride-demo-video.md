# Stride Demo Video Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Record a made-up-data walkthrough of Stride and show it on the portfolio's Stride page, with Stride marked complete.

**Architecture:** Stride runs locally against a local Supabase (journey-test setup). Local-only tooling in `Stride/demo-video/` generates synthetic FIT files, seeds a demo owner through the real UI, and records a clean pass with Playwright. ffmpeg turns the recording into an iPhone-safe MP4 and a poster. The portfolio gets a `videos:` entry and updated copy.

**Tech Stack:** Playwright, `@garmin/fitsdk`, Supabase CLI (Docker), ffmpeg 9.1, Astro content YAML/MDX, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-stride-demo-video-design.md`

## Global Constraints

- No real data: owner is `owner@example.test`; every run, weight and HR value is made up; route on the Sea Point promenade, Cape Town.
- Stride repo gets no tracked changes: `demo-video/` is added to `Stride/.git/info/exclude`.
- Never point demo tooling at the live Supabase; refuse any `API_URL` not on `127.0.0.1`/`localhost` (same guard as `playwright.journeys.config.ts`).
- Video: 1280×720, 75–90 s, H.264 with no B-frames, constant 30 fps, keyframe ≤ 2 s, one silent AAC audio track, `+faststart`, ≤ ~10 MB (pinned by `tests/unit/video-files.test.ts`).
- Nothing committed or pushed in either repo without the owner's yes.

## Review Focus

1. Real data leaking into frames (e.g. an import picks up `Stride/activities/`): the seed only reads generated files from `demo-video/out/fit/`; check the poster and a frame from each scene by eye.
2. Coaching panel empty or saying "not enough runs": seed ≥ 16 runs over 8 weeks so comparison and Trends have history; check the run page scene shows findings.
3. Map tiles not loading locally (MapTiler key limited to the production domain): if tiles are blank, record with Stride's OpenStreetMap fallback, or set the local tile URL env to OSM; check a run-page frame.
4. Video fails on iPhone: `video-files.test.ts` covers the encoding automatically once the file exists.
5. Stale "In the works"/"Repo public when finished" copy left anywhere: grep the portfolio for those phrases after Task 4.

---

### Task 1: Local Stride with a demo owner and 16 synthetic runs

**Files:**
- Create: `Stride/demo-video/make-runs.ts`, `Stride/demo-video/playwright.demo.config.ts`, `Stride/demo-video/seed.spec.ts`
- Modify: `Stride/.git/info/exclude` (add `demo-video/`)

**Interfaces:**
- Produces: `makeRun(opts: { start: Date; km: number; paceSecPerKm: number; avgHr: number; seed: number }): Uint8Array` and writes `demo-video/out/fit/<11-digit id>_ACTIVITY.fit` files; a signed-in storage state at `demo-video/out/state.json`.

- [ ] Start Docker Desktop, then `npx supabase start` in `Stride/`. Expected: status prints `API URL: http://127.0.0.1:54321`.
- [ ] `make-runs.ts`: Forerunner 55-style FIT (same message set as `tests/fixtures/build-fit.ts`, continuous running, no run/walk) along an out-and-back promenade polyline starting near (-33.9045, 18.3990); HR and pace vary per run with noise from `seed`. 16 runs, 2 per week for 8 weeks ending yesterday; mix easy 5 km, one long 10–12 km, one tempo; pace improves ~2 % over the 8 weeks.
- [ ] Config: same local-only guard and `webServer` as the journeys config, `testDir: "."`, `use.bypassCSP: true`, viewport 1280×720.
- [ ] `seed.spec.ts`: reset owner, sign in via Mailpit link, Settings max HR 190 / resting 55, import all 16 files in one go (expect `16 imported · 0 already imported · 0 failed`), add 6 body-log weights 74.8→73.6 kg, add privacy zone at the route start (r = 300 m), save storage state.
- [ ] Run: `npx playwright test -c demo-video/playwright.demo.config.ts seed.spec.ts`. Expected: 1 passed; `/activities` lists 16 runs.

### Task 2: Record the walkthrough

**Files:**
- Create: `Stride/demo-video/record.spec.ts`

**Interfaces:**
- Consumes: `out/state.json`, one extra file `make-runs.ts` writes as the newest run (today, held back from Task 1).
- Produces: `demo-video/out/raw.webm` and `demo-video/out/cuts.json` (`{ start: number; end: number; caption: string }[]`, seconds into the raw video).

- [ ] Context with `recordVideo: { dir: "out", size: { width: 1280, height: 720 } }` and the saved state. A helper `caption(text)` injects a fixed bottom bar (ink background, white text, 20 px) and logs a cut start; each scene waits for content to settle before the cut starts.
- [ ] Scenes and captions: Dashboard "Your week at a glance" → Import today's run "Drop in a watch file" → run page map + charts "Route, pace and heart rate" → Coaching "Plain feedback: what went well, what to fix" → comparison panel "Compared with your earlier runs" → Trends "Eight weeks of progress" → Body "Weight and resting heart rate" → Settings privacy zone "Home stays hidden on every map" → closing card "Stride: a private running log. github.com/max-adaniels/stride".
- [ ] Run: `npx playwright test -c demo-video/playwright.demo.config.ts record.spec.ts`. Expected: 1 passed; `raw.webm` exists; `cuts.json` sums to 75–90 s.

### Task 3: Encode MP4 and poster into the portfolio

**Files:**
- Create: `portfolio/public/video/stride/demo.mp4`, `portfolio/src/assets/projects/stride/demo/poster.png`
- Test: `portfolio/tests/unit/video-files.test.ts` (existing; picks up the new folder automatically)

- [ ] Run `npx vitest run tests/unit/video-files.test.ts` after creating an empty `public/video/stride/`. Expected: FAIL (no `demo.mp4`).
- [ ] ffmpeg: trim and concat the `cuts.json` ranges from `raw.webm`, add `anullsrc=r=48000:cl=stereo` as the audio, `-c:v libx264 -preset slow -crf 26 -bf 0 -r 30 -g 60 -keyint_min 60 -sc_threshold 0 -pix_fmt yuv420p -c:a aac -b:a 32k -shortest -movflags +faststart`.
- [ ] Poster: frame from the run-page scene, 1280×720 PNG.
- [ ] Re-run the test. Expected: all 4 checks PASS for `public/video/stride/demo.mp4`; file ≤ ~10 MB.

### Task 4: Mark Stride complete and add the video

**Files:**
- Modify: `src/content/projects/stride.yaml`, `src/content/case-studies/stride.mdx`
- Test: `tests/unit/projects.test.ts`, `tests/unit/lightbox-data.test.ts`, `tests/e2e/case-study.spec.ts`, `tests/e2e/home.spec.ts`

- [ ] Update tests first: `projects.test.ts` seeded row becomes `['stride', 'repo', null]`; `lightbox-data.test.ts` "In the works" test checks that a `complete` Stride has no "In the works" tag (fixture there is synthetic; keep its in-progress case generic, rename it); `case-study.spec.ts` "in-progress note" becomes "Stride shows its video": `.video-player` count 1 and no `.status-tag` in `.case-header`; `home.spec.ts` status tags: `card('stride').locator('.status-tag')` count 0.
- [ ] Run `npm test`. Expected: the Stride rows FAIL.
- [ ] `stride.yaml`: `status: complete`; `links.repo: https://github.com/max-adaniels/stride` (drop `repoNote`); `summary` without "in progress"; `thumbnail`/`hero` from the poster (`demo/poster.png`) with an alt that says demo data; `videos: [{ mp4: /video/stride/demo.mp4, poster: ../../assets/projects/stride/demo/poster.png, durationSec: <real>, title: Stride walkthrough with a made-up runner }]`; add decisions on privacy zones clipped on the server and the installable offline app.
- [ ] `stride.mdx`: rewrite "What I built", "What changed", "The detail I'm proud of" in the owner's plain voice from the Obsidian hub facts (rules-based coaching with evidence, comparisons, Trends, body log, privacy zones, offline install, A+ headers, 1,124 unit tests). No personal numbers.
- [ ] Run `npm test`. Expected: PASS.

### Task 5: Full checks and visual check

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npx playwright test`. Expected: all pass.
- [ ] Preview `/work/stride`: click play; the video plays; screenshot. Grep for "In the works|Repo public when finished" in `src/`: 0 hits for Stride.
- [ ] Stop the local Supabase (`npx supabase stop`) and the server. Ask the owner before any commit.
