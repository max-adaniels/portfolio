# More transitions — short design

**Intent.** Add smooth motion to the six moments that still snap, in the same spirit as the
first pass (`2026-12-11-smoother-transitions-design.md`): polish, not effects. Max asked for
lightbox browsing first and picked all six from the shortlist. (2026-12-11)

**Goals**

1. **Lightbox browsing:** Next slides the new project in from the right (about 24px) while it
   fades in; Previous from the left. The swap waits for the new image to decode (capped at
   300ms, like the open) so the picture never pops in late. Replaces the current `lb-fade` blink.
2. **Lightbox close:** the reverse of the open. The image shrinks back into its card's thumbnail
   (view transition, `lb-hero`, 400ms), with the page scrolled back before the "after" snapshot.
   If the card's thumbnail isn't on screen or view transitions are missing, close as today.
3. **Theme switch:** the whole page crossfades between light and dark in 250ms (a view
   transition around the `data-theme` change), instead of every colour flipping at once.
4. **"Under the hood" sections:** the body slides open and closed (`::details-content` with
   `interpolate-size`, 240ms) where supported (Chromium); elsewhere it opens instantly as now.
5. **Route dots:** a reached dot's fill eases in (`background-color`, 240ms).
6. **Copy email:** the green "copied" colour eases in and out (`color`, `border-color`, 150ms).

**Non-goals.** No new motion on content that doesn't change state; no scroll reveals; no change
to the lightbox open, nav, links, menu or page changes from the first pass.

**Anti-goals.** Anything that delays clicking, reading or keyboard use; anything that breaks the
lightbox's history behaviour (Back closes, browsing replaces, refresh shows the full page).

**Constraints**

- Motion tokens only: `--dur-hover` 150ms, `--dur-panel` 240ms, `--dur-page` 400ms, `--ease`.
  The theme crossfade's 250ms is the one new value; it gets a token (`--dur-theme`).
- Off under `prefers-reduced-motion`; end states still apply at once.
- Every existing lightbox, theme and keyboard e2e test keeps passing.
- No dependencies. JavaScript only where CSS can't do it (items 1–3).

**Approaches.** Each item has one sensible way, given what the site already uses (view
transitions for the lightbox open and page changes; CSS transitions elsewhere). Rejected:
a circular "reveal" for the theme switch (flashier than the site's tone), and JS height
animation for item 4 (more code for a progressive enhancement CSS now handles).

**Left to the builder:** exact slide distance (20–32px), how the theme view transition avoids
fighting other named elements (it may use a view-transition type to keep its own duration),
and test design for each item.
