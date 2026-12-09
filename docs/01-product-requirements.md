# 01 · Product requirements: Max Daniels portfolio

## Problem and goal

Max is a software engineer whose work all follows one thread: take something overcomplicated and make it simple enough for a non-technical person to learn quickly and benefit from. Generic portfolios (trendy default fonts, no identity, effects for their own sake) contradict that message.

**Goal:** get Max hired, either as an employee at a tech company or as a freelancer for business owners. The site itself must prove the pitch: calm, fluid, easy to use, with a few moments of real craft.

**One-line positioning (draft, Max to edit):** "I take messy, real-world processes and turn them into tools people can learn in minutes."

## Target users and roles

| Role | Who | What they need in the first 30 seconds | What they do next |
|---|---|---|---|
| **Tech hiring manager / engineer** | Reviews candidates for a developer role | Range, depth, evidence of real users, code quality | Opens "Under the hood", checks the site's own repo, downloads CV, emails |
| **Recruiter** | Non-technical screener | Who Max is, what Max has built, where Max is based, how to get in touch | Skims Simple view, downloads CV |
| **Business owner** | Has a messy process, considering a freelancer | "Max has solved a problem like mine before and would be easy to work with" | Reads a before→after story, emails |
| **Visitor (owner)** | Max | Edit content without touching components | Edits MDX/JSON content files, pushes |

There are no accounts and no sign-in. Everyone sees the same public site.

## Success measures

- A first-time visitor can say what Max does after the first screen (hallway test with 3 people).
- Every project page answers "who had the problem, what changed for them" above the fold.
- Lighthouse mobile: Performance ≥ 95, Accessibility 100, Best practices 100, SEO 100.
- Total JS on the home page ≤ 60 KB gzipped; site works fully with JS disabled (except progressive enhancements).
- At least one "Let's talk" email per month once applications are going out (tracked manually).
- Visitors spend time in case studies (Vercel Analytics: page views per visit ≥ 2).

## Scope

**In:** home, project lightbox, five project case studies, about/how-I-work, CV download, contact, Simple view toggle, light/dark theme, 404, privacy note, cookieless analytics, SEO/social cards.

**Out (v1):** blog, CMS admin UI, contact form with a backend, testimonials (none exist yet — never invent any), multiple languages, live embedded app demos, comments, newsletter.

**Anti-goals (failure even if it "works"):**
- Looks like a template or AI-generated portfolio: default trendy fonts, gradient blobs, glassmorphism, emoji bullets, "Hi, I'm Max 👋 a passionate developer".
- Scroll-jacking, preloaders, custom cursors, or anything that makes the site harder to use.
- Overclaiming: presenting team work as solo work, quoting unverified numbers.
- Real family data from Wishwreath, or any secret from a private repo, appearing on the site.

## Features

Priority: **must** = launch blocker, **should** = in v1 if at all possible, **later** = after launch.

### F1 · Home hero
One calm first screen: name, the positioning line, a one-sentence "what I do", and a single primary action ("Let's talk") plus a quiet secondary ("See the work ↓").
*Story:* As a recruiter, I know who Max is and what Max does without scrolling.
*Acceptance:* Fits in the first viewport at 375×667 and 1440×900; exactly one filled button; no animation blocks reading; text is real HTML (not an image). **Must.**

### F2 · Work list with route line
The five projects as "waypoints" on a single hand-drawn route line that draws itself as the visitor scrolls (the Stride/Odyssey map motif). Each waypoint: project name, one-line human outcome, kind tag (Web · IoT · Android · In the works), thumbnail.
*Story:* As any visitor, I can scan all the work in one pass and pick what interests me.
*Acceptance:* Order: SmartHydro, Odyssey, Beautiful You, Wishwreath, Stride. Line drawing is tied to scroll position via CSS scroll-driven animation with a static fallback; reduced-motion shows the full line immediately; each card is one link to `/work/<slug>` with a visible focus ring, and a plain click opens the project lightbox (F22). **Must.**

### F22 · Project lightbox
Clicking a project opens it in a gallery-style lightbox over the home page: one large hero image, the title and tags, a short description (problem → what changed, ≤ 280 characters), **one main link** and "Read the full story →" (the case study, F3). Previous/next arrows move between projects in the F2 order without closing.
*Main link per project* (picked automatically from the project's links, in this order: live site → repo → video):

| Project | Main link now |
|---|---|
| SmartHydro | Watch the demo (LinkedIn video) |
| Odyssey | Watch the demo (LinkedIn video) |
| Beautiful You | None until launch; shows "Live site coming soon", then the live site |
| Wishwreath | None until the repo is public (the live app is family-only) |
| Stride | None until the repo is public (the live app is owner-only) |

When a project has no main link, "Read the full story →" becomes the main button.
*Story:* As a recruiter, I click through all five projects in under a minute and only open the full story for the ones that interest me.
*Acceptance:* Built on a native `<dialog>` opened with `showModal()`. Focus moves into the dialog and returns to the clicked card on close. Closes with Esc, the close button, a backdrop click or browser Back. The address bar shows `/work/<slug>` while it's open, so loading or sharing that URL gives the full case-study page. ← and → keys and on-screen arrows switch projects. Swiping on touch is not required. Cmd/Ctrl/middle-click opens the case-study page normally. With JS off or Simple view on, cards go straight to the case-study page. Reduced motion: no zoom animation. **Must.**

### F3 · Case study pages
One page per project, all sharing one structure:
1. **The person and the problem** (before)
2. **What I built** (with screenshots/video)
3. **What changed** (after; real outcomes only)
4. **The detail I'm proud of**
5. **Under the hood** (F4)
6. **My part** (team credit, F5)
7. Next project link

*Story:* As a business owner, I recognise my kind of problem and see what changed.
*Acceptance:* Sections 1–4 readable without any technical knowledge; every claim has a source in the content file; "Next project" loops. **Must.**

### F4 · "Under the hood" panels
A native `<details>` disclosure per case study containing stack, architecture sketch, notable engineering decisions, test counts (only verified ones), and links (repo or "available on request").
*Story:* As an engineer, I can dig into the technical depth without the business reader having to see it.
*Acceptance:* Closed by default; works without JS; state survives Simple view toggle; opening animates height only when motion is allowed. **Must.**

### F5 · Team credit block
For team projects, a short block: team size, client/module, and exactly which parts Max built.
- SmartHydro (team of six, client Emeris, INSY7315 WIL): **Android app + Simple Mode; firmware / hardware.**
- Odyssey (team of four, PROG7314): **design system + UI; login, settings, language and notifications; backend / API work.**
*Acceptance:* Present on both team case studies; wording never says "I built SmartHydro/Odyssey" alone. **Must.**

### F6 · Simple view toggle (signature feature)
> **Removed on 2026-12-09 at Max's request.** The toggle, its styles and the `?simple=1` URL are gone from the site. Any other mention of Simple view in these docs is historical. The text below is kept as a record.

A switch in the header labelled "Simple view". When on, the whole site becomes a single-column, text-first, image-light reading version: no route line, no thumbnails, no motion, larger text, all "Under the hood" panels still available. It's the site doing literally what Max does for users (SmartHydro's Simple Mode is the direct inspiration — the toggle's tooltip says so).
*Story:* As a recruiter skimming 40 portfolios, I flip to Simple view and read everything in two minutes. As a low-vision or low-bandwidth visitor, I get a lighter page.
*Acceptance:* Toggle is a real `button` with `aria-pressed`; preference persists in `localStorage`; applied before first paint (no flash); the URL `?simple=1` forces it on (shareable); works on every page; lazy media isn't downloaded while on. **Must.**

### F7 · Beautiful You before/after
A draggable comparison slider between the old site and the new one (desktop and mobile screenshot pairs).
*Acceptance:* Keyboard operable (arrow keys move 5%, Home/End), has a `role="slider"` with value text; falls back to two stacked images with labels without JS and in Simple view. Live link added once the site launches (status "Launching soon" until then). **Should.**

### F8 · Odyssey "The argument" aside
A small aside in the Odyssey case study telling the design-debate story: options considered for icon, colour and typography; Max conceded the icon, won the colour scheme, and the typography became a blend. Shows rejected vs final swatches/specimens side by side.
*Story:* As a hiring manager, I see Max has strong opinions and still collaborates.
*Acceptance:* Uses real rejected options if Max has them (TBD), otherwise text only — never fabricated swatches. **Should.**

### F9 · Video demos
SmartHydro and Odyssey case studies show the demo videos. Videos are self-hosted MP4/WebM (exported from Max's LinkedIn uploads) with poster images, `preload="none"`, captions where speech exists, plus a link to the LinkedIn post.
*Acceptance:* No third-party embed scripts; play only on click; muted autoplay never. **Must.**

### F10 · "In the works" state
Stride and Wishwreath (and Beautiful You until launch) carry an "In the works" or "Launching soon" tag and a "Repo public when finished" note. Wishwreath shows only screenshots made with fake demo data ("two families use it" stated as text).
*Acceptance:* Tag is driven by the project's `status` field; changing it in content updates everywhere. **Must.**

### F11 · About / How I work
A short, opinionated page in Max's voice: how Max works (questions the brief, fights for ideas, picks the right battles), the "simple for real people" principle, and a human section: Arsenal, the Springboks, gaming, running (Stride exists because of it). Includes a photo of Max (TBD).
*Acceptance:* ≤ 600 words; at least one concrete story (the Odyssey argument, linked); no skill-bar charts or percentage ratings. **Must.**

### F12 · Contact ("Let's talk")
A contact block at the end of every page and as the target of every "Let's talk" button: email (mailto + copy-to-clipboard button with confirmation), LinkedIn, GitHub, CV download, and location/time zone ("South Africa · SAST, UTC+2"). Microcopy with personality, e.g. "Tell me what's annoying you. I'll probably ask why."
*Acceptance:* Copy button announces "Email copied" via `aria-live`; works without JS (mailto); no form, no stored personal data. **Must.**

### F13 · CV download
A PDF CV at `/max-daniels-cv.pdf`, linked from header and contact.
*Acceptance:* File is TBD (Max supplies); link hidden by build check until the file exists. **Must.**

### F14 · Theme (light/dark)
Follows system preference, with a manual toggle. Both themes meet contrast targets (04).
*Acceptance:* No flash of wrong theme; preference persists. **Should.**

### F15 · Easter eggs
Small personality rewards that never block a task:
- 404 page: "This page is offside." with a VAR-style "Check complete: page not found" line and a link home.
- Footer line rotates on each visit from a short list (e.g. "Built calmly. Argued about thoroughly.").
- A hidden detail for fellow fans: hovering the footer © year shows a tiny tooltip ("COYG · Go Bokke") — no team colours anywhere in the design.
- A friendly `console.log` message for developers who open devtools, pointing to the repo.
*Acceptance:* None affect layout or accessibility; all text is in one content file. **Should.**

### F16 · Analytics
Vercel Web Analytics (cookieless, no personal data, no consent banner needed) for page views and referrers.
*Acceptance:* No cookies set by the site (checked in devtools); privacy note explains it. **Should.**

### F17 · SEO and social sharing
Per-page title/description, Open Graph and Twitter cards (generated images per case study at build time), `Person` JSON-LD on home, sitemap, robots.txt, canonical URLs.
*Acceptance:* Sharing a case study link on LinkedIn shows its own card. **Must.**

### F18 · Privacy note
A short `/privacy` page: what analytics collects, no cookies, no forms, contact for questions.
*Acceptance:* Linked in footer. **Must.**

### F19 · Content editing
All copy and project data live in content files (MDX + YAML/JSON) validated by schemas, so Max can edit without touching components. A build check fails on any remaining `TBD` placeholder in production content.
*Acceptance:* `npm run build:launch` fails while any `TBD` remains; `npm run build` (preview) allows them. **Must.**

### F20 · Project filter
Filter chips on the work list (All · Web · Mobile · IoT · In the works).
*Acceptance:* Only once there are > 6 projects. **Later.**

### F21 · Blog / field notes
Short write-ups (e.g. "What a Forerunner 55 file taught me"). **Later.**

## Content facts (sources: Max's answers in chat + Max's Obsidian notes)

| Project | Facts usable now | Still TBD |
|---|---|---|
| **SmartHydro** | IoT hydroponic tower for rural/arid farming (Namibia), client Emeris; monitor pH, EC, temperature, humidity, light, water level; control lights/fans/pump; offline mode over Bluetooth so no API costs are required; Simple Mode for less tech-savvy users; lower hardware cost than legacy systems; team of six | Cost-reduction figure; screenshots chosen; video files; permission to name Emeris publicly |
| **Odyssey** | Android (Kotlin, Jetpack Compose) group trip planning; AI itinerary generation; photo sharing; gamification (countries visited, trip counts); detailed journey world map; four languages; team of four | Video file; design-debate rejected options; permission/comfort naming teammates |
| **Beautiful You** | Health and beauty clinic in Walmer, Port Elizabeth (since 1989); old site 5–10 years out of date; rebuilt as a modern landing page; analytics so the owner can see visitors; Max is proud of the overall design and feel | Client permission to feature; launch URL; whether analytics is Google Analytics (as Max said) or another tool; before/after screenshots |
| **Wishwreath** | Gift lists for families; others see when something is bought (recipient doesn't), so no duplicates; two families using it; live | Demo-data screenshots |
| **Stride** | Personal running analysis; born from Garmin Connect bloat and Strava paywalls; route map; analysis engine that says what to improve; in progress | Screenshots once analysis (Phase 4) ships |

## Open questions

1. Final positioning line and hero wording (draft above).
2. Email address to publish, LinkedIn URL, CV PDF, and a photo of Max.
3. Permission from Beautiful You and Emeris to be named and shown.
4. Any real numbers: SmartHydro cost saving, Beautiful You traffic after launch.
5. Custom domain (e.g. `maxdaniels.dev`) — not bought yet; launch on `*.vercel.app` meanwhile.
6. Rejected Odyssey design options, if saved anywhere.
7. ~~Lightbox links for Wishwreath and Stride~~ **Decided 2026-12-08:** no link until the repos are public. No public demos.
