# Smoother Transitions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make existing motion ease instead of snap: nav underline draws in, link underlines thicken smoothly, mobile menu and page changes fade in gently.

**Architecture:** CSS only, in the existing `@layer` files. Each change reuses the motion tokens. The global reduced-motion rule in `base.css` already strips animations and transitions; tests confirm the end states still show.

**Tech Stack:** Astro, plain CSS (`src/styles/*.css`), Playwright e2e (chromium + webkit).

**Spec:** `docs/superpowers/specs/2026-12-11-smoother-transitions-design.md`

## Global Constraints

- Durations: `--dur-hover` (150ms) for hovers, `--dur-panel` (240ms) for the menu, `--dur-page` (400ms) for pages; easing `--ease`.
- Everything off under `prefers-reduced-motion: reduce`; end states (underline shown, menu shown) still appear.
- Touch targets stay ≥ 44px; hover must not shift layout.
- CSS only; no JavaScript, no dependencies.
- No new content animations; lightbox, cards, buttons and header hide are untouched.

## Review Focus

1. Keyboard focus on a nav link shows the underline, same as hover — test in Task 1.
2. Reduced motion: nav underline still appears on hover, with no transition — test in Task 1.
3. Hover does not change the nav link's box size (no layout shift) — test in Task 1.
4. Mobile menu under reduced motion opens with no animation and is visible at once — test in Task 3.
5. Dark theme: the underline uses `currentColor`, so it follows the theme with no extra rule — covered by using `currentColor` in Task 1 (no separate test).

All new tests go in `tests/e2e/motion.spec.ts`, using `gotoClean` from `./helpers`.

---

### Task 1: Nav underline draws in from the left

**Files:**

- Modify: `src/styles/layout.css` (`.nav-links a` and `.nav-links a:hover`, ~lines 66–77)
- Test: `tests/e2e/motion.spec.ts` (create)

**Interfaces:**

- Produces: `.nav-links a::after` — 2px bar, `background: currentColor`, `transform-origin: left`, rest `transform: scaleX(0)`, shown `scaleX(1)` on `:hover` and `:focus-visible`, `transition: transform var(--dur-hover) var(--ease)`. The link gets `position: relative`; the old `text-decoration: underline` hover rule is removed.

- [ ] **Step 1: Write the failing tests** (desktop viewport, `/`, first `.nav-links a`)
  - `nav underline is hidden at rest and drawn on hover`: `::after` computed `transform` is `matrix(0, 0, 0, 1, 0, 0)` at rest; after `hover()` it polls to `matrix(1, 0, 0, 1, 0, 0)` (or `none`); `transition-property` includes `transform`.
  - `nav underline shows on keyboard focus`: focus the link via keyboard (Tab until focused); `::after` transform polls to scaleX 1.
  - `nav link does not move on hover`: `boundingBox()` before and after hover are equal.
  - `nav underline shows without motion under reduced motion`: `emulateMedia({ reducedMotion: 'reduce' })`, hover; `::after` transform is scaleX 1 immediately and `transition-duration` is `0s`.
- [ ] **Step 2: Run, expect FAIL** — `npx playwright test tests/e2e/motion.spec.ts` → the `::after` transform reads `none` (no pseudo-element yet).
- [ ] **Step 3: Implement** the `::after` bar in `layout.css` per Interfaces; place it at `bottom` inside the 44px box so it sits under the text (about `bottom: 10px`, `left/right: 0`).
- [ ] **Step 4: Run, expect PASS** — same command, all 4 pass in chromium and webkit.
- [ ] **Step 5: Commit** — `git add src/styles/layout.css tests/e2e/motion.spec.ts` → `feat: nav underline draws in from the left`

### Task 2: Link underline thickness eases

**Files:**

- Modify: `src/styles/base.css` (`a` rule, ~line 65); `src/styles/components.css` (`.next-project .next-title`, ~line 583)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces: `a { transition: text-decoration-thickness var(--dur-hover) var(--ease), text-decoration-color var(--dur-hover) var(--ease); }` and the same thickness transition on `.next-project .next-title`.

- [ ] **Step 1: Write the failing test** `body links ease their underline`: on `/about`, the first `main a` that is not a `.btn` has computed `transition-property` containing `text-decoration-thickness` and `transition-duration` starting `0.15s`.
- [ ] **Step 2: Run, expect FAIL** — `transition-property` is `all` with `0s`.
- [ ] **Step 3: Implement** per Interfaces. Check `.btn`, `.waypoint` and `.nav-links a` keep their own `transition` (they set it explicitly, so they override).
- [ ] **Step 4: Run, expect PASS**, plus `npx playwright test tests/e2e/link-arrows.spec.ts` still passes.
- [ ] **Step 5: Commit** — `feat: link underlines thicken smoothly`

### Task 3: Mobile menu fades in

**Files:**

- Modify: `src/styles/layout.css` (inside the `max-width: 767.98px` block, `.site-header.menu-open .header-nav`, ~line 97)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces: `@keyframes menu-in { from { opacity: 0; transform: translateY(-6px); } }`, applied as `animation: menu-in var(--dur-panel) var(--ease)` on the open menu. Closing stays instant.

- [ ] **Step 1: Write the failing tests** (viewport 375×812, `/`, click `.menu-button`)
  - `mobile menu fades in when opened`: `.header-nav` computed `animation-name` is `menu-in`.
  - `mobile menu opens at once under reduced motion`: with reduced motion, `animation-name` is `none` and the first nav link is visible.
- [ ] **Step 2: Run, expect FAIL** — `animation-name` is `none` in the first test.
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run, expect PASS**, plus `npx playwright test tests/e2e/keyboard.spec.ts` (menu keyboard behaviour) still passes.
- [ ] **Step 5: Commit** — `feat: mobile menu fades in`

### Task 4: Page changes fade in with a small drift

**Files:**

- Modify: `src/styles/base.css` (the `prefers-reduced-motion: no-preference` block, ~line 111)
- Test: `tests/e2e/motion.spec.ts`

**Interfaces:**

- Produces: `@keyframes page-in { from { opacity: 0; transform: translateY(8px); } }` and `::view-transition-new(root) { animation-name: page-in; }` inside the existing no-preference block; the old page keeps the default fade-out. Must not touch the `lb-hero` rules if they are present after a merge.

- [ ] **Step 1: Write the failing test** `page transition uses the page-in animation`: on `/`, read `document.styleSheets` (catching cross-origin errors) and assert some rule's `cssText` contains `::view-transition-new(root)` and `page-in`.
- [ ] **Step 2: Run, expect FAIL** — no such rule.
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run, expect PASS**; then in the browser preview, click Work → About and watch the new page rise in; the lightbox open (if merged) still morphs.
- [ ] **Step 5: Commit** — `feat: pages fade in with a small drift`

### Task 5: Full check

- [ ] Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`; all pass (e2e: previous count + 8 new tests per browser).
- [ ] Commit the spec and plan: `git add docs/superpowers` → `docs: smoother transitions design and plan`
