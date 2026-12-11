# Smoother transitions — short design

**Intent.** Motion across the site should feel smoother, not busier. Things that already move
should ease instead of snap. No new effects beyond that. (Max, 2026-12-11)

**Goals**

- Navbar links: a 2px underline draws in from the left on hover and focus, and shrinks back the
  same way on hover-out. (Max picked this over a fade.)
- Text links: the 1px → 2px hover thickening eases instead of jumping.
- Mobile menu: fades and drops in a few pixels when opened instead of popping in. _(My call:
  it's the other abrupt moment on the site.)_
- Page-to-page navigation: the new page fades in with a small upward drift (about 8px) instead of
  the plain crossfade. _(My call: subtle, and it uses the view transition that is already on.)_

**Non-goals.** No new animations on content (no scroll reveals, no parallax, no staggered lists).
No changes to the lightbox, cards, buttons or header hide, which already ease well.

**Anti-goals.** Anything that delays reading or clicking, or that a visitor would notice as an
effect rather than as polish.

**Constraints**

- Reuse the motion tokens in `tokens.css`: `--dur-hover` (150ms) for hovers, `--dur-panel`
  (240ms) for the menu, `--dur-page` (400ms) for pages, and `--ease`.
- Everything stays off under `prefers-reduced-motion` (the global rule in `base.css` already
  does this; the nav underline must still show, just without motion).
- Hover and touch targets stay at least 44px; the underline must not shift layout.
- CSS only; no JavaScript or dependencies.

**Approaches considered (nav underline)**

1. **Draw in from the left** (picked): a `::after` bar scaled with `transform: scaleX(0 → 1)`,
   origin left. Noticeable, fits the site's "route" idea, and is cheap to animate.
2. **Fade in:** keep `text-decoration` and transition its colour from transparent. Quieter, but
   barely noticeable, which defeats the request.

**Left to the builder:** exact drift distances (within a few pixels), whether the current page's
nav link shows its underline, and the test that checks the reduced-motion case.
