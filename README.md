# max-daniels.vercel.app

This is my portfolio. I'm a software engineer in South Africa, and I like taking messy, real-world processes and turning them into tools people can learn in minutes. The site shows five projects I've built, from a hydroponic tower farmers run from their phones to a gift-list app my family actually uses.

**Live:** https://max-daniels.vercel.app

## What's on it

- **SmartHydro.** An Android app, website and ESP32 hardware for hydroponic towers in arid Namibia, with a Bluetooth offline mode and a Simple Mode for people who don't love tech.
- **Odyssey.** An Android app for planning group trips, with AI-drafted itineraries, cost splitting and a world map of where you've been.
- **Beautiful You.** A new website for a health and beauty clinic that's been running since 1989, [now live](https://www.beautifulyou.co.za), with a before-and-after slider against the old one.
- **Wishwreath.** A private gift-list app for families where the person receiving a gift never sees it's been bought. [The code is public.](https://github.com/max-adaniels/WishWreath)
- **Stride.** A private running log for a Garmin watch: routes on a map, comparisons with earlier runs and plain coaching. [The code is public.](https://github.com/max-adaniels/stride)

Each project has a case study: what the problem was, what I built, a decision I argued for (and sometimes lost), and a demo video where I have one.

## How I built it

I wanted the site to load instantly and work for everyone, so I kept it simple: plain HTML from a static site generator, very little JavaScript, and nothing that tracks people beyond page counts.

| Part    | What I used                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------- |
| Site    | Astro 7, TypeScript, plain CSS                                                                 |
| Content | One YAML file and one MDX case study per project, checked against a Zod schema                 |
| Hosting | Vercel, with Vercel Web Analytics (no cookies)                                                 |
| Tests   | Vitest for logic, Playwright in Chromium and WebKit, Lighthouse CI for speed and accessibility |
| CI      | GitHub Actions and CodeQL; `main` only changes through pull requests that pass                 |

A few things I'm proud of:

- **It can't launch half-finished.** While I was writing the content, anything I didn't know yet was marked `TBD`. The production build refuses to run while any `TBD` is left, so a placeholder can never go live.
- **Videos cost nothing until you press play.** The player shows a still image and downloads no video until someone clicks it, so the pages stay fast.
- **A strict content security policy.** The only inline scripts allowed are ones whose hash is listed in the policy, and the build fails if a new one shows up without a hash.
- **My CV is a web page too.** `npm run cv` prints `cv/cv.html` to the PDF the site links to, so it's styled and versioned like everything else.

The planning docs I wrote before building are in [`docs/`](docs/README.md): requirements, page flows, the design brief and the build plan.

## Run it

You'll need Node 22.

```bash
npm install
npm run dev          # http://localhost:4321
```

```bash
npm test             # unit tests
npm run test:e2e     # Playwright, Chromium and WebKit
npm run lint && npm run typecheck && npm run format:check
npm run build:launch # the production build, which fails if any TBD is left
```

To add a project, add a YAML file in `src/content/projects/`, a case study in `src/content/case-studies/`, and images in `src/assets/projects/`. The schema will tell you what's missing.

## Get in touch

The fastest way is the "Let's talk" button on the site.

© Max Daniels. The code is here to read; the words and images are mine.
