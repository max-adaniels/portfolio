# More Transitions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Smooth the six moments that still snap: lightbox browsing and close, theme switch, Under the hood, route dots, copy email.

**Architecture:** Items 1–3 change TypeScript (`lightbox.ts`, `theme-toggle.ts`) and use the View Transitions API the site already uses. Items 4–6 are CSS transitions. All motion is gated by `prefers-reduced-motion` (JS: the existing `motionOK()` / a `matchMedia` check; CSS: the global reduce rule in `base.css`).

**Tech Stack:** Astro, TypeScript, plain CSS, Playwright e2e (chromium + webkit).

**Spec:** `docs/superpowers/specs/2026-12-11-more-transitions-design.md`

## Global Constraints

- Tokens: `--dur-hover` 150ms, `--dur-panel` 240ms, `--dur-page` 400ms, `--ease`; new `--dur-theme: 250ms` in `tokens.css`.
- Off under `prefers-reduced-motion: reduce`; end states apply at once.
- Lightbox history behaviour unchanged: Back closes, browsing replaces the URL, refresh shows the full page. Every test in `lightbox.spec.ts`, `theme.spec.ts`, `keyboard.spec.ts` keeps passing.
- No dependencies.

## Review Focus

1. **Lightbox history with motion on.** `lightbox.spec.ts` runs everything under reduced motion, so the new async paths are untested there. Back closing, focus return, scroll restore and a card clicked mid-close must work with motion on — tests in Task 2.
2. **Rapid browsing** (arrow key held or clicked fast) must land on the last project asked for, not an earlier one whose image decoded later — test in Task 1.
3. **Closing after browsing to a card that is off screen** must not morph to an off-screen spot — test in Task 2.
4. **Theme switch under reduced motion** still flips at once and stays saved — test in Task 3.
5. **Under the hood in WebKit** (no `interpolate-size`) still opens and shows its content — test in Task 4.

All new tests go in `tests/e2e/motion.spec.ts`. It already has `recordTransitions` / `recorded(page)` (records `"<pseudo>|<animationName>"` for view-transition animations); reuse them.

---

### Task 1: Lightbox browsing slides by direction

**Files:**

- Modify: `src/scripts/lightbox.ts` (`go()`), `src/styles/components.css` (replace `.lb-content.is-fading` / `@keyframes lb-fade`, ~lines 763–773)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces: `go(step: number): void` now waits for the target image to decode (`Promise.race` of `decode()` on a preloaded `Image` with the target `srcset`/`sizes`/`src`, and a 300ms timeout). It then calls `render`, `replaceState`, and sets `.lb-content` classes `is-sliding` plus `data-dir="next" | "prev"`. A `browseToken` counter drops stale calls. CSS: `@keyframes lb-slide { from { opacity: 0; transform: translateX(var(--lb-dx)); } }`, `.lb-content.is-sliding { animation: lb-slide var(--dur-panel) var(--ease); }`, `[data-dir='next'] { --lb-dx: 24px }`, `[data-dir='prev'] { --lb-dx: -24px }`.

- [ ] **Step 1: Write the failing tests** (motion on, desktop 1280×800, `/`, open the first card)
  - `next slides in from the right`: click `.lb-next`; poll `.lb-content` `animationName` → `lb-slide`, and `getPropertyValue('--lb-dx').trim()` → `24px`.
  - `previous slides in from the left`: click `.lb-prev`; same, `-24px`.
  - `rapid browsing lands on the last project asked for`: press `ArrowRight` 3 times with no wait; `#lb-title` polls to the title of the 4th card (`.waypoint[data-slug]` nth(3) `.waypoint-title` text), and URL ends with that card's slug.
- [ ] **Step 2: Run, expect FAIL** — `npx playwright test tests/e2e/motion.spec.ts -g "slides|rapid"` → `animationName` is `lb-fade`. The rapid test may already pass; it guards the new async path.
- [ ] **Step 3: Implement** per Interfaces. Remove `lb-fade`. Under reduced motion, `go` renders at once (no wait, no classes).
- [ ] **Step 4: Run, expect PASS**, plus `npx playwright test tests/e2e/lightbox.spec.ts`.
- [ ] **Step 5: Commit** — `feat: lightbox browsing slides by direction`

### Task 2: Lightbox close morphs back into the card

**Files:**

- Modify: `src/scripts/lightbox.ts` (`finishClose()`, the dialog `close` listener)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces: `cleanup(): void` — the current body of the `close` listener (remove `lb-open`, `scrollTo(0, savedY)`, focus the card, drop a stray history entry); the listener calls it, and it stays a no-op when `lb-open` is already gone. `finishClose()` morphs when motion is OK, `startViewTransition` exists, and the current project's card thumbnail intersects the viewport (`getBoundingClientRect()` vs `innerHeight`). The morph unnames the other thumbnails (as `openAt` does), names `img` `lb-hero` in the old state, and inside the update callback unnames `img`, names the thumbnail `lb-hero`, then calls `dialog.close()` and `cleanup()`. It restores names on `finished`. Otherwise it closes as today.

- [ ] **Step 1: Write the failing tests** (motion on, 1280×800)
  - `closing morphs the image back into its card`: open the first card, arm `recordTransitions`, click `.lb-close`; dialog closes; recorded names include `::view-transition-group(lb-hero)|…` (match on prefix `::view-transition-group(lb-hero)`).
  - `closing far from the card does not morph`: open the first card, press `ArrowLeft` (wraps to the last project), arm the recorder, press `Escape`; dialog closes; no recorded name starts with `::view-transition-group(lb-hero)` — only if that last card is off screen (assert this precondition first with its bounding box vs viewport height; `test.skip` if it is on screen).
  - `with motion on, Back closes, restores scroll and focus`: scroll to the second card, record `scrollY`, open it, `page.goBack()`; dialog closed, `scrollY` equal, card focused, URL `/`.
  - `with motion on, a card clicked mid-close opens and stays open`: open card A, click `.lb-close`, immediately click card B; dialog open with B's title after 1s.
- [ ] **Step 2: Run, expect FAIL** — the morph test finds no `lb-hero` group on close. The others guard behaviour.
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run, expect PASS**, plus `npx playwright test tests/e2e/lightbox.spec.ts`.
- [ ] **Step 5: Commit** — `feat: lightbox close morphs back into the card`

### Task 3: Theme switch crossfades

**Files:**

- Modify: `src/scripts/theme-toggle.ts` (click handler), `src/styles/tokens.css` (add `--dur-theme: 250ms`), `src/styles/base.css` (no-preference block)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces: the click handler wraps the `data-theme` change in `document.startViewTransition` when motion is OK and the API exists. It adds `html.theme-switching` before and removes it on `finished`. CSS: `html.theme-switching::view-transition-group(*) { animation-duration: var(--dur-theme); }`.

- [ ] **Step 1: Write the failing tests**
  - `theme switch crossfades`: on `/`, arm the recorder, also capture `effect.getTiming().duration` for `::view-transition-old(root)`; click the theme toggle; expect the root old/new pair was recorded with duration 250, and `data-theme` changed.
  - `theme switch under reduced motion flips at once`: reduced motion; click; nothing recorded; `data-theme` changed; `localStorage` theme pref saved (the key `theme.spec.ts` reads).
- [ ] **Step 2: Run, expect FAIL** — nothing recorded in the first test.
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run, expect PASS**, plus `npx playwright test tests/e2e/theme.spec.ts`.
- [ ] **Step 5: Commit** — `feat: theme switch crossfades`

### Task 4: Under the hood slides open

**Files:**

- Modify: `src/styles/components.css` (`.under-the-hood`, ~line 486)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces, inside `@supports (interpolate-size: allow-keywords)`: `.under-the-hood { interpolate-size: allow-keywords; }`, `::details-content` with `block-size: 0; overflow: clip; transition: block-size var(--dur-panel) var(--ease), content-visibility var(--dur-panel) allow-discrete;` and `[open]::details-content { block-size: auto; }`.

- [ ] **Step 1: Write the failing tests** (on `/work/smart-hydro`)
  - `under the hood slides open` (chromium only): `getComputedStyle(details, '::details-content').transitionProperty` contains `block-size`.
  - `under the hood opens in every browser`: click its `summary`; `.uth-body` becomes visible.
- [ ] **Step 2: Run, expect FAIL** — the first test fails (`all`).
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run, expect PASS**, plus `npx playwright test tests/e2e/case-study.spec.ts`.
- [ ] **Step 5: Commit** — `feat: under the hood slides open`

### Task 5: Route dots and copy email ease

**Files:**

- Modify: `src/styles/components.css` (`html[data-route-animate] .waypoint-dot`, ~line 393; `.btn` transition, ~line 36)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces: `.waypoint-dot` (in the animate block) `transition: background-color var(--dur-panel) var(--ease)`. `.btn` transition adds `color` and `border-color` at `var(--dur-hover)`.

- [ ] **Step 1: Write the failing tests**
  - `route dots ease their fill`: on `/`, first `.waypoint-dot` `transitionProperty` contains `background-color`, duration `0.24s`.
  - `copy email button eases its colour`: `[data-copy]` `transitionProperty` contains `color` and `border-color`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run, expect PASS**, plus `npx playwright test tests/e2e/route-line.spec.ts tests/e2e/contact.spec.ts`.
- [ ] **Step 5: Commit** — `feat: route dots and copy email ease`

### Task 6: Full check

- [ ] Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`; all pass.
- [ ] Commit the spec and plan: `git add docs/superpowers` → `docs: more transitions design and plan`
