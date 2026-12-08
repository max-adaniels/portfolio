# 03 · App flow: Max Daniels portfolio

Feature IDs refer to [01-product-requirements.md](01-product-requirements.md). Every page has the global header, the contact block (F12) and the footer, so those are listed once.

## Global elements (every page)

**Header** (sticky, compact, hides on scroll down / shows on scroll up; static in Simple view)
- Wordmark "Max Daniels" → `/`
- Links: Work (`/#work`), About (`/about`), CV (PDF, F13)
- **Simple view** toggle (F6), theme toggle (F14)
- "Let's talk" button → `#contact` on the current page

**Contact block** `#contact` (F12): heading "Let's talk", microcopy, email with Copy button, LinkedIn, GitHub, CV, location/time zone.

**Footer**: rotating line (F15), © year with easter-egg tooltip (F15), Privacy (`/privacy`), "Source on GitHub" (site repo).

**Analytics** (F16): Vercel Web Analytics records a cookieless page view on every page. Nothing visible to the visitor.

**States shared by all pages**
- *Simple view on:* single column, max 68ch, no thumbnails/route line/motion, images replaced by alt-text captions except the before/after pairs (stacked).
- *JS off:* everything readable; toggles hidden (they need JS); `<details>` still work; mailto still works.
- *Reduced motion:* no transitions, no route drawing, no reveals.

## Pages

### `/` Home
- **Purpose:** say who Max is and get the visitor into the work or to contact.
- **Who:** everyone.
- **Main elements:**
  1. Hero (F1): name, positioning line, one-sentence "what I do", **Let's talk** (primary) and **See the work ↓** (text link).
  2. "Simple, for real people" strip: three short principles in Max's voice (e.g. "If it needs a manual, I'm not done.").
  3. Work section `#work` (F2): route line with five waypoints in order SmartHydro → Odyssey → Beautiful You → Wishwreath → Stride. Each waypoint card → `/work/<slug>`. Status tag from F10.
  4. Short about teaser (2 sentences + "How I work →" `/about`).
  5. Contact block.
- **Actions:** card click → project lightbox (F22); Cmd/Ctrl/middle-click, JS off or Simple view → case study; Let's talk → `#contact`; CV → PDF.
- **States:** loading = static HTML, nothing to load; images lazy below fold with fixed aspect ratios (no shift); error = n/a (static).
- **Features:** F1, F2, F6, F10, F12, F14, F15, F17, F22.

### Project lightbox (overlay on `/`, URL `/work/<slug>` while open)
- **Purpose:** let visitors flick through the work fast and choose what to read in full.
- **Who:** everyone, with JS on and Simple view off.
- **Main elements:** close button (top right), hero image (one per project), title, tags (kind · year · status), description (≤ 280 characters), main link button (live site → repo → video, whichever exists first), "Read the full story →", previous/next arrows with the neighbouring project names, position "2 / 5".
- **Actions:**
  - Main link → external site, repo or LinkedIn video in the same tab.
  - Read the full story → `/work/<slug>` (the lightbox closes and the page loads).
  - ← / → or the arrows → previous/next project in the F2 order, wrapping around; the URL updates.
  - Esc, close button, backdrop click or browser Back → close; focus returns to the card of the project that is showing.
- **States:**
  - *Opening:* image space is reserved at its aspect ratio; the image fades in when loaded.
  - *Image fails:* the image's alt text appears in a framed box; everything else still works.
  - *No main link:* "Read the full story →" becomes the filled button; a muted note says why (e.g. "Live site coming soon", "Repo public when finished").
  - *Direct visit or refresh on `/work/<slug>`:* the full case-study page loads (no lightbox).
- **Features:** F22, F10.

### `/work/smart-hydro`, `/work/odyssey`, `/work/beautiful-you`, `/work/wishwreath`, `/work/stride` (case study template)
- **Purpose:** tell one project as a before→after story with technical depth on demand.
- **Who:** everyone.
- **Main elements (fixed order, F3):**
  1. Title, one-line outcome, tags (kind, status, year, role summary), "Back to work" link.
  2. The person and the problem.
  3. What I built (screenshots; video for SmartHydro and Odyssey, F9).
  4. What changed.
  5. The detail I'm proud of (SmartHydro: Simple Mode; Beautiful You: overall feel; Stride: the map + analysis; Wishwreath: the "bought" alerts that keep surprises; Odyssey: the journey world map).
  6. Project-specific extra: Beautiful You → before/after slider (F7); Odyssey → "The argument" aside (F8).
  7. Under the hood `<details>` (F4).
  8. My part (F5) — team projects only.
  9. Next project → the next slug in the F2 order (Stride loops to SmartHydro).
  10. Contact block.
- **Actions:** play video (click only); open Under the hood; drag/keys on slider; next project; Let's talk.
- **States:** video before click = poster + play button + duration; video error = poster stays, message "Video didn't load — watch it on LinkedIn" with link; status `in-progress` = "In the works" tag + "Repo public when finished"; status `launching` = "Launching soon" and no live link.
- **Features:** F3, F4, F5, F6, F7, F8, F9, F10, F12, F17.

### `/about` About / How I work
- **Purpose:** show the person: calm, opinionated, collaborative, funny.
- **Who:** everyone.
- **Main elements:** photo (TBD), "How I work" (4 short paragraphs: start with the person; question the brief; fight for ideas, pick battles — links to Odyssey's argument; keep it simple), "Outside of code" (Arsenal, Springboks, gaming, running → Stride link), contact block.
- **Actions:** links to case studies, CV, contact.
- **Features:** F11, F12, F13.

### `/privacy`
- **Purpose:** POPIA-friendly statement (F18). Plain text page.

### `/404`
- **Purpose:** easter egg + recovery (F15). "This page is offside." VAR line, buttons: Home, See the work.

### `/max-daniels-cv.pdf`
- Static file (F13). Opens in a new tab is **not** forced; normal download/view.

## Main user journeys

**J1 · Tech hiring manager (≈3 min)**
1. Lands on `/` from a LinkedIn or job application link.
2. Reads hero; scrolls; the route line draws through five waypoints.
3. Clicks SmartHydro → lightbox; arrows through the other four projects; goes back to SmartHydro and clicks "Read the full story".
4. On the case study, skims problem → built → changed; watches 30 s of video.
5. Opens **Under the hood**; reads stack and Max's part.
6. Clicks the "Source on GitHub" footer link to judge code quality of the site itself.
7. Returns, clicks **Let's talk** → copies email.

**J2 · Recruiter skimming (≈90 s)**
1. Lands on `/`; toggles **Simple view**.
2. Scrolls one column: hero, principles, five project summaries.
3. Downloads CV from the header.

**J3 · Business owner**
1. Lands on `/work/beautiful-you` from a shared link (OG card shows the before/after).
2. Drags the before/after slider; reads "What changed".
3. Clicks **Next project** to SmartHydro; reads Simple Mode story.
4. Clicks **Let's talk** → mailto.

**J4 · Max editing content (F19)**
1. Edits `src/content/projects/stride.yaml` (status `in-progress` → `live`, adds repo URL).
2. Runs `npm run build:launch` locally; fixes any schema/TBD errors.
3. Pushes; Vercel deploys.

## Later (not in v1)

- **F20 Project filter:** chips above the work list on `/` once there are more than six projects.
- **F21 Field notes:** `/notes` index and `/notes/<slug>` posts, linked from the header.

## Navigation diagram

```mermaid
flowchart TD
  H["/ Home"] -->|card click| LB["Project lightbox"]
  LB -->|prev / next| LB
  LB -->|Esc / Back| H
  LB -->|main link| EXT(["Live site / repo / video"])
  LB -->|Read the full story| SH["/work/smart-hydro"]
  LB --> OD["/work/odyssey"]
  LB --> BY["/work/beautiful-you"]
  LB --> WW["/work/wishwreath"]
  LB --> ST["/work/stride"]
  H -.->|no JS or Simple view| SH
  H -->|About| AB["/about"]
  SH -->|Next| OD -->|Next| BY -->|Next| WW -->|Next| ST -->|Next| SH
  AB -->|story link| OD
  AB -->|running| ST
  ALL(("Every page")) -->|Let's talk| C["#contact"]
  ALL -->|CV| CV["/max-daniels-cv.pdf"]
  ALL -->|footer| PR["/privacy"]
  X["Unknown URL"] --> NF["/404"] --> H
```
