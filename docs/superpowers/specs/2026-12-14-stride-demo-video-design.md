# Stride demo video: design

Date: 2026-12-14 · Size: small change (short design)

## Intent
Stride is finished and live. The portfolio still shows it as "in progress" with no video. Add a
walkthrough video to the Stride case study page, the same way Wishwreath has one, and bring its
text up to date.

## Goals
- A 75–90 s silent screen recording with short on-screen captions, 1280×720 MP4, under ~10 MB.
- Shows a runner's path: Dashboard → import a watch file → run page (map, charts, coaching) →
  comparison with earlier runs → Trends → body log / privacy zones / install to phone.
- Portfolio: `videos:` entry with poster, status complete, public repo link, case study rewritten.

## Non-goals / anti-goals
- No real data. Nothing from the owner's account (runs, weight, heart rate, home route) appears.
- No changes committed to the Stride repo; demo tooling stays local (`.git/info/exclude`).
- Nothing committed or pushed in the portfolio without the owner's yes.

## Approaches
- **A. Made-up runner on a local Supabase (picked by owner).** Reuse the journey-test setup
  (local Supabase in Docker, emailed link from Mailpit, `owner@example.test`). Generate ~16
  synthetic Forerunner 55 FIT files over 8 weeks with varied distance, pace and heart rate on a
  made-up public route, import them, then record a clean pass.
- B. Owner's live account: most real, but puts personal health and route data in a public video.
  Rejected.

## How (Claude's calls)
- Tooling in `Stride/demo-video/` (locally excluded): a FIT generator built on
  `tests/fixtures/build-fit.ts` ideas, a seeding Playwright spec and a recording Playwright spec.
- Route: a loop on the Sea Point promenade, Cape Town (public place, not the owner's area).
- Recording: Playwright `recordVideo` at 1280×720 with CSP bypassed in that context only, so a
  caption overlay can be injected. ffmpeg trims waits and encodes H.264 MP4 + poster PNG.
- Portfolio files: `public/video/stride/demo.mp4`, `src/assets/projects/stride/demo/poster.png`.

## Checks
- Portfolio: `format:check`, `lint`, `typecheck`, `test`, `build`, and the Stride e2e specs.
- Watch the video plays on `/work/stride` in the preview.
