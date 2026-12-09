# Deploying: GitHub, CI/CD and Vercel

How the site gets from this folder to the web, and how every change after that ships.

## The pipeline

```
branch ──► pull request ──► CI: Quality · E2E · Lighthouse (required)
                        └─► Vercel preview deploy (draft ribbon, shareable URL)
merge ──► main ──► CI runs again
               └─► Vercel production deploy (launch build: refuses while any TBD is left)
```

- **CI** is `.github/workflows/ci.yml`: four jobs on every pull request and every push to `main`.
  - **Quality:** Prettier, ESLint, `astro check`, unit tests.
  - **E2E:** Playwright in Chromium and WebKit.
  - **Lighthouse:** performance, accessibility, best practices and SEO budgets on four pages.
  - **Launch readiness:** lists every `TBD` left. It never blocks a merge.
- **CD** is Vercel's GitHub integration. It deploys a preview for every pull request and production from `main`. Production runs `npm run build:launch` (see `scripts/vercel-build.ts`), so a site with `TBD`s in it can never go live.
- **Branch protection** (the "Protect main" ruleset) means `main` only changes through a pull request with green checks.
- **Dependabot** (`.github/dependabot.yml`) opens update pull requests: weekly for npm, monthly for Actions.

## Names

| What                | Name                                                                    |
| ------------------- | ----------------------------------------------------------------------- |
| GitHub account      | `max-adaniels`                                                          |
| Repository          | `max-adaniels/portfolio` (already used as `siteRepo` in `site.yaml`)    |
| Default branch      | `main`                                                                  |
| First pull request  | `feat/portfolio-v1` → `main`, titled "Portfolio v1"                     |
| Ruleset             | `Protect main`                                                          |
| Required checks     | `Quality`, `E2E`, `Lighthouse`                                          |
| Vercel project      | `portfolio`, in the `max-daniels` scope (Vercel lists the address under Domains) |
| Nicer address       | rename the project to `max-daniels` (Settings → General) for `max-daniels.vercel.app`, if free |
| Later branches      | `content/<what>`, `fix/<what>`, `feat/<what>` (e.g. `content/screenshots`) |

## Steps

### 1. Create the repository (github.com, 2 min)

1. Sign in as `max-adaniels`, then **+ → New repository**.
2. Owner `max-adaniels`, name `portfolio`.
3. Description: `My portfolio: an Astro static site on Vercel.`
4. **Public**: the site links to its own source.
5. Leave **Add a README**, **.gitignore** and **licence** unticked. The repo already has history, and anything added here would clash with it.
6. **Create repository.**

### 2. Push (your terminal, in this folder)

```
git remote add origin https://github.com/max-adaniels/portfolio.git
git push -u origin main
git push -u origin feat/portfolio-v1
```

The first push opens a browser window to sign in to GitHub (Git Credential Manager).

### 3. Repository settings (github.com → the repo → Settings)

1. **General:** description `My portfolio: an Astro static site on Vercel.` and topics (gear icon next to About on the repo page). Under **Pull Requests**, keep **Allow merge commits**, untick squash and rebase, and tick **Always suggest updating pull request branches** and **Automatically delete head branches**. A merge commit keeps the one-commit-per-task history.
2. **Actions → General:** **Allow actions created by GitHub** only (the workflows use `actions/*` alone), and **Workflow permissions: Read repository contents** (the default).
3. **Advanced Security:** turn on **Dependabot alerts**, **Malware alerts**, **Dependabot security updates** and **Secret scanning** (with push protection).

### 4. Open the first pull request

1. **Pull requests → New**, base `main`, compare `feat/portfolio-v1`.
2. Title `Portfolio v1`, then **Create pull request**.
3. Watch the **Checks** tab. Quality, E2E and Lighthouse must go green. Launch readiness goes red, which is expected until the content is done.

### 5. Protect main (after step 4's checks have run once, so GitHub knows their names)

**Settings → Rules → Rulesets → New ruleset → New branch ruleset:**

1. Name `Protect main`, **Enforcement: Active**.
2. **Target branches → Add target → Include default branch.**
3. Tick:
   - **Restrict deletions**
   - **Block force pushes**
   - **Require a pull request before merging**, with required approvals set to `0` (you work alone, so this means "through a PR", not "someone else approves")
   - **Require status checks to pass**: add `Quality`, `E2E`, `Lighthouse`, and tick **Require branches to be up to date**
4. **Create.**

### 6. Vercel (vercel.com, 5 min)

1. **Sign up with GitHub** (the Hobby plan is free for a personal site).
2. **Add New → Project → Import Git Repository.** When asked to install the Vercel GitHub app, choose **Only select repositories → `portfolio`**.
3. Configure:
   - **Project name:** `portfolio` (what was used). Renaming it to `max-daniels` later gives the shorter `max-daniels.vercel.app`.
   - **Framework preset:** Astro. Vercel looks at `main`, which only holds the docs until step 7, so it may show "Other": pick Astro by hand.
   - **Root directory:** `./`
   - **Build command, output directory, install command:** leave the defaults. `vercel.json` sets the build command, and the output is `dist`.
   - **Environment variables:** none.
4. **Deploy.** Expect this first production build to **fail**: `main` has no site in it yet. After step 7 it fails again, with "Launch blocked: 29 TBD values". That's the launch gate working: nothing half-finished goes public. Your pull request still gets a working preview.
5. **Settings → Build and Deployment → Node.js version:** `22.x`, to match CI.
6. **Analytics → Enable Web Analytics.** The site only adds the analytics tag on Vercel builds.
7. **Settings → Deployment Protection:** previews are behind Vercel login by default. Leave that on, unless you want to send a preview link to someone without a Vercel account.

### 7. Merge

Back on the pull request: once Quality, E2E and Lighthouse are green and Vercel has posted a preview link, **Merge pull request**. Open the preview link to see the site with the draft ribbon.

### 8. Going live (once every TBD is filled)

1. Fill the content on a branch (`content/...`), push it and open a pull request. When it merges, Vercel's production build passes the launch check and the site goes live at the address Vercel lists under **Domains**.
2. Tell Claude the final address. It goes in `astro.config.mjs` (`site:`) and `public/robots.txt`. Both are checked by the launch build.
3. Custom domain, optional: buy one, then **Vercel → Settings → Domains → Add**, and follow the DNS records it shows. Then update the same two files.

## Everyday flow after setup

```
git switch main && git pull
git switch -c content/screenshots
# ...edit, commit...
git push -u origin content/screenshots
```

Open the pull request, check the Vercel preview, merge when the checks are green. Dependabot pull requests work the same way: let CI run, skim the preview, merge.
