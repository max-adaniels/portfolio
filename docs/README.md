# Max Daniels portfolio: build docs

A personal portfolio that gets Max hired (by tech companies or freelance clients) by being what Max does: simple, calm, easy to use, with a few moments of real craft. Five projects are told as before→after stories for real people, with the engineering one click deeper.

**How projects open:** clicking a project opens a gallery-style **lightbox** with one hero image, a short description and one main link (live site, repo or video), plus "Read the full story" for the full case study (F22).

**Signature idea:** a **hand-drawn route line** that draws through the work as you scroll (the map motif from Stride and Odyssey). The Simple view toggle (F6) was removed on 2026-12-09; see 01.

## Reading order

1. [01-product-requirements.md](01-product-requirements.md): goal, audiences, features F1–F22, content facts
2. [02-technical-requirements.md](02-technical-requirements.md): Astro static site on Vercel, budgets, security, POPIA
3. [03-app-flow.md](03-app-flow.md): pages, states, journeys, navigation diagram
4. [04-design-brief.md](04-design-brief.md): brand, palette, type, components, motion
5. [05-backend-schema.md](05-backend-schema.md): content model (no database)
6. [06-implementation-plan.md](06-implementation-plan.md): phases 0–9, agent prompts, launch checklist

## Where the inputs came from

- Max's answers in chat (who Max is, audiences, the five projects, taste, personality, the Odyssey design-argument story, team roles).
- Max's Obsidian notes for project facts (stacks, team sizes, statuses).
- bestlaptop.deals as a reference for restraint: one clear action per screen, plain navigation, calm colour.

## Assumptions and decisions made for you

- **Stack:** Astro 7 static + TypeScript + plain CSS, on Vercel. Next.js and hand-written HTML were considered and rejected (02).
- **No contact form:** email + copy button + LinkedIn/GitHub, so there's no personal data to store.
- **Analytics:** Vercel Web Analytics (cookieless), not Google Analytics.
- **Fonts and palette (changed 2026-12-09, "Blueprint"):** Archivo Expanded (display) + Atkinson Hyperlegible Next/Mono (body/labels). Palette: cool grey paper `#f2f4f7`, navy ink `#141c2b`, one cobalt accent `#2442c9` (dark theme: `#0e1522` / `#e6ebf3` / `#8fa8ff`). All text pairs pass WCAG AA; the lowest is 5.76:1 (light-theme success green). `src/styles/tokens.css` is the source of truth; the original Zodiak/rust values in 04 are historical.
- **Project order:** SmartHydro, Odyssey, Beautiful You, Wishwreath, Stride.
- **Team repos stay private:** case study + video + "available on request".
- **Team credit:** SmartHydro = Android app + Simple Mode, firmware/hardware. Odyssey = design system + UI, login/settings/language/notifications, backend/API work.
- **Beautiful You:** live since 21 December 2026 at www.beautifulyou.co.za, linked from the lightbox and case study, with before/after screenshots.
- **Wishwreath:** demo-data screenshots only, never real family data.
- **Wishwreath and Stride lightboxes:** no main link until their repos are public; no public demos (decided by Max).
- **Sport and gaming:** easter eggs only. No team colours in the design.
- **Location:** shown as "South Africa · SAST (UTC+2)". No city.
- Wherever a fact was missing, it's marked `TBD` and `npm run build:launch` refuses to ship until it's filled.

## Open questions (needed before launch, not before building)

1. Hero positioning line: is the draft right? "I take messy, real-world processes and turn them into tools people can learn in minutes."
2. Email to publish, LinkedIn URL, CV PDF, and a photo of you.
3. Permission to name Emeris (the SmartHydro client).
4. Real numbers: how much cheaper is SmartHydro's hardware? Any Beautiful You traffic figures after launch?
5. ~~Beautiful You analytics: which tool?~~ Google Analytics, behind a cookie notice, plus Cloudflare Web Analytics.
6. Do you still have the rejected Odyssey icon, colour and type options? If not, the "argument" aside is text only.
7. Custom domain: buy one (e.g. maxdaniels.dev) or launch on vercel.app first?
8. Video files: export the SmartHydro and Odyssey demos from LinkedIn (or the originals).
