# Worlds

The home page runs inside one of four 3D worlds, or the simple one: the plain page, with no 3D and
nothing extra to download. Everyone starts in the simple one, until they choose. Each 3D world is a scene behind the page, a colour
theme for the whole site, and a toy for each project.

| Folder            | World                                                         |
| ----------------- | ------------------------------------------------------------- |
| `drawing-office/` | Engineering drawings that lift off the paper and come apart   |
| `first-light/`    | A beach on the Gqeberha coast to run along, as the sun rises  |
| `matchday/`       | A floodlit stadium to drive round, where you are the cannon   |
| `save-point/`     | A miniature room at night, full of things to pick up          |
| `select/`         | The world selector, opened by anything with `data-world-open` |

Shared files: `types.ts` (the contract), `engine.ts` (canvas, clock, scroll, pointer, controls),
`kit.ts` (helpers), `registry.ts` (the list of worlds), `state.ts` (current world, 3D on or off),
`worlds.css` (page structure while a world runs), `boot.ts` (home page entry).

## How the page maps to a world

`frame.smooth` is the camera timeline: 0 hero, 1 principles, 2–6 the five projects (SmartHydro,
Odyssey, Beautiful You, Wishwreath, Stride), 7 about, 8 contact. While a project is pinned the
timeline holds still and `stations[i].local` runs 0→1. Put the project's object at
`stageX, stageY` (`aimAt` in `kit.ts` does this); on phones the stage is the top 60% of the screen
and the words sit below it.

### Matchday and First Light don't scroll

You move about in these two, so the page's sections become panels over a full-screen scene. What
they share is in `roam/`: `roam.css` is the layout, `hud.ts` draws the buttons, signs and thumb pad
and shows the right panel, `stick.ts` reads the keys and thumb pad, and `stops.ts` keeps the place
in the address (`#odyssey`), so Back works. Each world's own `roam.css` only gives them its look.

Instead of the timeline there are places: `intro`, `roam`, and one for each project and section.
`enter()` in each `index.ts` moves between them. `matchday/drive.ts` rolls the cannon, and
`first-light/run.ts` moves the runner and turns how far they have run into the time of day.

## Rules every world keeps

- **Words stay readable.** Text over the scene needs 4.5:1 against what is really behind it, at
  every scroll position. Compose the scene around the words first; use a scrim only if needed.
- **Every toy works from the keyboard.** Whatever dragging or tapping does, a control does too.
- **One obvious first move per toy**, with a hint of five words or fewer.
- **Phones scroll.** Vertical swipes always scroll the page; only sideways drags and taps play.
  Matchday and First Light are the exceptions: they have no page to scroll.
- **Nothing external.** The site's security policy allows only its own files: no CDN, `eval`, wasm,
  blob URLs or workers. Build everything in code; textures come from canvas or shaders.
- **Fast.** 60 fps at 1440×900 on a normal laptop and on a phone at `quality: 'low'`. Merge or
  instance repeated geometry, share materials, keep draw calls under ~150 and shadows to one light.
- **Quick to start.** Shaders are what a visitor waits for. Reuse a material where you can: numbers
  that differ belong in uniforms, because every new set of options is another shader. Build in
  pieces and call `ctx.prepare` after each, so shaders get ready while the rest is still being
  built. A light added later changes every shader, so hold its place with `holdLights`.
- **Tidy.** `dispose()` frees everything, so switching worlds twenty times leaks nothing.
- **Honest.** Projects show only what the site's content says they do. No invented numbers, clients
  or results; sample data is labelled as sample data.
- **No borrowed marks.** No club crests, sponsor names, brand logos or game characters.
- **Reduced motion.** With `ctx.reduced`, nothing moves unless the visitor moves it.

## Looking at your work

```bash
npx tsx scripts/shoot-world.ts matchday <outDir> --at=0,2.5,8
npx tsx scripts/shoot-world.ts matchday <outDir> --mobile
npx tsx scripts/shoot-world.ts matchday <outDir> --browser=firefox --at=2.5
```

It needs the dev server on port 4321. `?world=matchday&3d=force` opens a world directly.
