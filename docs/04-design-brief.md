# 04 · Design brief: Max Daniels portfolio

Feature IDs refer to [01-product-requirements.md](01-product-requirements.md). Everything here is decided; a builder should never have to pick a colour, font or spacing value.

> **Changed on 2026-12-09 at Max's request ("Blueprint").** Headings are Archivo Expanded instead of Zodiak, and the palette is cool grey, navy and cobalt instead of warm paper and rust. `src/styles/tokens.css` holds the current values. The route line now ends at the last waypoint, and each dot fills the moment the line reaches it. Colour and font values below are historical.

## Brand personality

**Calm on the surface, conviction underneath, with a sense of humour.**

| Trait | Shows up as | Never |
|---|---|---|
| Calm | Generous space, warm paper colours, slow and short motion, one accent | Gradients, glow, glass, busy backgrounds |
| Conviction | Short, opinionated copy; strong serif headlines; one clear action per screen | Hedging ("I'm passionate about…"), skill bars, buzzwords |
| Simplicity for real people | Simple view toggle (F6), plain words, legible type | Jargon on the business-facing layer |
| Humour | Microcopy, 404, footer, tooltips (F15) | Jokes in headings or anywhere that slows a task |
| Journeys | A single hand-drawn route line linking the work (F2), waypoint markers | Literal maps as decoration, globe graphics, team colours |

**Visual idea in one line:** *a well-kept field notebook* — warm paper, dark ink, one rust-coloured trail marker drawing a route through the work.

## Voice and tone

- First person, short sentences, British/South African spelling ("colour", "optimise").
- Say the human outcome first, the tech second.
- Allowed edge: "I'll probably question your brief. That's the point."
- Banned phrases: "passionate", "pixel-perfect", "cutting-edge", "seamless", "leverage", "Hi, I'm Max 👋", "crafting digital experiences". No emoji in body copy.

## Colour palette

Contrast ratios measured with the WCAG formula (see verification in README).

### Light theme (default when system is light)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--paper` | `#F5F2EB` | Page background | — |
| `--paper-raised` | `#FBF9F5` | Cards, details panels, header on scroll | — |
| `--ink` | `#1D1C1A` | Body text, headings | 15.2:1 on paper |
| `--ink-muted` | `#5E5A52` | Secondary text, captions, meta | 6.1:1 on paper |
| `--rule` | `#DAD4C8` | Hairlines and dividers only (decorative) | 1.3:1 (not for meaning) |
| `--border-strong` | `#8A8478` | Input/toggle outlines, card outlines that must be seen | 3.3:1 on paper (UI ≥ 3:1) |
| `--accent` | `#B0441C` | The route line, links, primary button fill, focus ring, active toggle | 5.1:1 on paper |
| `--on-accent` | `#FFFFFF` | Text on the primary button | 5.7:1 on accent |
| `--success` | `#2F6B45` | "Email copied" confirmation | 5.7:1 on paper |

### Dark theme

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--paper` | `#141311` | Page background | — |
| `--paper-raised` | `#1E1D1A` | Cards, panels | — |
| `--ink` | `#EDE8DE` | Text | 15.2:1 |
| `--ink-muted` | `#A8A296` | Secondary text | 7.3:1 |
| `--rule` | `#34312C` | Hairlines (decorative) | — |
| `--border-strong` | `#6E695F` | UI outlines | 3.4:1 |
| `--accent` | `#E2774B` | Route, links, primary button, focus | 6.2:1 |
| `--on-accent` | `#141311` | Text on the primary button | 6.2:1 |
| `--success` | `#7CC39A` | Confirmation | 9.0:1 |

**Rules**
- Accent appears at most **once per viewport as a filled area** (the primary button). Everywhere else it's a line or text.
- Links: accent colour + 1px underline offset 3px; underline thickens to 2px on hover.
- No other hues. Project screenshots bring their own colour; the frame stays neutral.
- No team colours (Arsenal red, Springbok green/gold) anywhere in the UI.

## Typography

| Role | Font | Weights | Why |
|---|---|---|---|
| Display (h1–h2, waypoint names) | **Zodiak** (Indian Type Foundry, Fontshare — free licence, self-host) | 400, 700 | A serif with sharp, confident character; not one of the default "AI portfolio" fonts |
| Body and UI | **Atkinson Hyperlegible Next** (Braille Institute, OFL) | 400, 500, 700 + 400 italic | Designed for legibility for low-vision readers — the font itself is the "simple for real people" argument |
| Data/labels (tags, stack lists, dates) | **Atkinson Hyperlegible Mono** (OFL) | 400 | Same family, used sparingly for "notebook" labels |

Fallback stacks: Zodiak → `Georgia, "Times New Roman", serif`; Atkinson Next → `system-ui, -apple-system, "Segoe UI", sans-serif`; Mono → `ui-monospace, "Cascadia Mono", Menlo, monospace`. Use `size-adjust`/`ascent-override` on fallback `@font-face` to stop layout shift.

**Scale** (fluid with `clamp`, 375 → 1440 px):

| Token | Size | Line height | Font | Use |
|---|---|---|---|---|
| `--step-5` | clamp(2.75rem, 2rem + 3.6vw, 5rem) | 1.02 | Zodiak 400, letter-spacing −0.02em | Home h1 only |
| `--step-4` | clamp(2.125rem, 1.7rem + 2vw, 3.25rem) | 1.08 | Zodiak 400 | Case-study h1 |
| `--step-3` | clamp(1.625rem, 1.4rem + 1vw, 2.125rem) | 1.15 | Zodiak 700 | h2 |
| `--step-2` | clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem) | 1.3 | Atkinson 700 | h3, waypoint names on mobile |
| `--step-1` | 1.1875rem | 1.6 | Atkinson 400 | Lead paragraphs |
| `--step-0` | 1.0625rem (17 px) | 1.65 | Atkinson 400 | Body |
| `--step--1` | 0.875rem | 1.5 | Mono 400, uppercase, letter-spacing 0.06em | Tags, labels, meta |

Simple view raises `--step-0` to 1.1875rem and caps line length at 68ch. Body line length elsewhere: 60–72ch.

## Spacing and grid

- Base unit 4 px. Tokens: `--space-1` 4, `-2` 8, `-3` 12, `-4` 16, `-5` 24, `-6` 32, `-7` 48, `-8` 64, `-9` 96, `-10` 144 (px).
- Section spacing: `--space-9` mobile, `--space-10` desktop.
- Layout: 12-column grid, max content width 1200 px, gutters 24 px (mobile 20 px side padding). Case-study text column spans 7 columns starting at column 2; media can break out to 10 columns.
- Route line (F2) lives in a dedicated left track (columns 1–2 desktop; a 24 px left rail on mobile).

## Components

**Primary button** ("Let's talk")
- Fill `--accent`, text `--on-accent`, Atkinson 700 `--step-0`, padding 14×22 px, radius 6 px, min height 48 px.
- Hover: background darkens 8% (`color-mix(in oklab, var(--accent), black 8%)`); a small → nudges 3 px right (150 ms).
- Active: translateY(1px). Focus: 2 px `--accent` outline, 3 px offset, on `--paper`.
- Only one primary button per screen.

**Text link button** ("See the work ↓", "Next project →"): accent text, underline as links.

**Toggle** (Simple view, theme): pill 44×26 px track, `--border-strong` outline, knob `--ink`; on = track `--accent`, knob `--on-accent`. Label always visible next to it ("Simple view"), never icon-only. `aria-pressed`. Tooltip on hover/focus: "Inspired by SmartHydro's Simple Mode."

**Waypoint card** (F2): no box by default — a numbered waypoint dot (12 px circle, 2 px `--accent` ring, filled once the route reaches it), the project name in Zodiak `--step-3`, outcome line in `--ink-muted`, mono tags, and a thumbnail (16:10, radius 4 px, 1 px `--rule` border). Hover: thumbnail lifts 4 px with `--rule` → `--border-strong` border, title underline appears. Whole card is one link.

**Project lightbox** (F22)
- Backdrop: `--paper` at 92% opacity with a 6 px blur (light and dark); the page behind stays faintly visible, like a sheet laid on the notebook.
- Panel: `--paper-raised`, 1 px `--rule` border, radius 10 px, max 1100 × 90vh, padding `--space-6`. Desktop: image on the left (60%), text on the right (40%). Below 768 px: full-screen sheet, image on top (16:10), text below, scrolls inside.
- Image: framed like the waypoint thumbnail (1 px `--rule`, radius 4 px), `object-fit: contain` on `--paper` so screenshots are never cropped.
- Text column: mono tags, title in Zodiak `--step-3`, description `--step-1`, then the main link as the **primary button** (label says where it goes: "Visit the live site ↗", "View the code ↗", "Watch the demo ↗"), then "Read the full story →" as a text link. With no main link, "Read the full story →" takes the primary button style and a muted note sits under it.
- Close: 44 px square text button "Close ✕" top right, `--ink`.
- Arrows: 44 px circles, 1 px `--border-strong`, `--ink` arrow glyph, placed at the panel's left and right edges (desktop) or in a bottom bar with the position "2 / 5" in mono between them (mobile). The neighbouring project's name shows on hover/focus.
- Motion: opening morphs the clicked thumbnail into the lightbox image (View Transition, 400 ms); switching projects cross-fades the image and text (240 ms); none of this under reduced motion.
- The route line and waypoint dots stay visible behind the backdrop; the current project's dot is filled so the visitor knows where they are.

**Status tag**: mono `--step--1`, 1 px `--border-strong` outline, radius 999 px, padding 2×10. "In the works" and "Launching soon" add a 6 px accent dot before the text.

**Details panel** ("Under the hood", F4): `--paper-raised`, 1 px `--rule` border, radius 8 px, summary row 56 px tall with a + that rotates to × (motion-safe). Content in two columns on desktop: Stack (mono list) | Decisions (prose).

**Before/after slider** (F7): framed in a neutral browser chrome (three grey dots, URL bar text "beautifulyou.co.za"), handle 44 px circle `--paper-raised` with `--ink` ↔ glyph, labels "Before" and "After" in mono tags pinned top-left/right.

**Aside** ("The argument", F8): left border 3 px `--accent`, heading in mono "THE ARGUMENT", three rows (Icon · Colour · Type) each showing "Mine / Theirs / Final" with a tiny verdict ("Conceded", "Won", "Blended").

**Video**: 16:9 or device-shaped frame, poster, a 56 px play button (`--paper-raised` circle, `--ink` triangle), duration label in mono.

**Contact block** (F12): large Zodiak line "Let's talk.", microcopy, email in Mono `--step-1` with Copy button (outline style), then LinkedIn / GitHub / CV as text links in a row. On copy: label changes to "Copied ✓" in `--success` for 2 s and `aria-live` announces it.

**Header**: 64 px tall, `--paper` at top, becomes `--paper-raised` with a 1 px `--rule` bottom border after 8 px of scroll. Mobile: wordmark + "Let's talk" + a "Menu" text button opening a full-width sheet with links and both toggles.

## Imagery and iconography

- Screenshots in realistic but neutral device frames (simple 1 px outline + radius, no glossy mockups).
- Photos: real photos only (SmartHydro tower, Max). Slightly warm grade to sit on paper; never stock photos.
- Icons: none in body copy. Where needed (copy, external link, play, menu): 1.5 px stroke, 20 px, hand-drawn-looking line set drawn in-house as inline SVG (6 icons total). No icon library.
- The route line: an SVG path with a slight hand-drawn wobble (generated once, stored as a static path), 2 px stroke `--accent`, round caps, dashed segments between waypoints that "fill in" as you scroll.
- Optional texture: a 2% opacity paper-grain SVG noise on `--paper` (light theme only). Disabled in Simple view.

## Motion

- Durations: 150 ms (hover), 240 ms (panels), 400 ms (page View Transitions). Easing `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Route line draws with scroll (F2); waypoint dots fill when reached.
- Page transitions: the case-study thumbnail morphs into the case-study hero image (View Transitions `view-transition-name` per project).
- Everything above is removed under `prefers-reduced-motion: reduce` and in Simple view.
- No parallax, no reveal-on-scroll fades for text (text is always just there).

## Responsive behaviour

| Width | Behaviour |
|---|---|
| < 640 px | Single column; route line becomes a 24 px left rail; header collapses to Menu; thumbnails full width above titles |
| 640–1023 px | Two-column hero text; waypoints alternate image left/right |
| ≥ 1024 px | Full grid; route line in its own track; case-study media breaks out |
| ≥ 1600 px | Content stays at 1200 px max; side space stays empty paper |

## Accessibility targets

- Text contrast ≥ 4.5:1 (all tokens above exceed it; body ≥ 15:1); UI outlines ≥ 3:1.
- Focus: 2 px `--accent` outline + 3 px offset on everything focusable, never removed.
- Tap targets ≥ 44×44 px.
- Skip link "Skip to content" as the first focusable element.
- Zoom to 200% without horizontal scrolling at 1280 px.

## Per-page consistency notes

- **Home:** the only page with `--step-5` and the route line. One primary button in the hero; the contact block has the second. The lightbox has exactly one primary button of its own.
- **Case studies:** identical section order and headings (F3) across all five; only the "project extra" slot differs. Tags row always: kind · year · status · role.
- **About:** no route line; one photo; same body column as case studies.
- **404 / privacy:** plain text column, no imagery except the 404's small hand-drawn "offside flag" SVG.
- **Simple view on any page:** same content, same order, single column; it must never hide information, only decoration.

## Easter egg copy (F15, editable in `src/content/site.yaml`)

- Footer rotation: "Built calmly. Argued about thoroughly." · "No dashboards were harmed in the making of this site." · "Simple took longer. It always does."
- © tooltip: "COYG · Go Bokke"
- 404: "This page is offside." / "VAR check complete: this page doesn't exist."
- Console: "Hey, you opened devtools. The source is on GitHub — and yes, I'll take feedback."
