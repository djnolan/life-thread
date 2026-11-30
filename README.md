# Life Thread

A beaded-strand life visualization: each person is a strand of beads (one bead = one year)
that wanders on its own, then joins and runs alongside the others.

This is **step 1: the physics sandbox**. One strand, then two strands joining, plus a dev
tuning panel. Layout and real UI are designed separately.

## Run it

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check + production build into dist/
```

URL options: `?scenario=one|two|sketch|crowd|stress&seed=7`.

## How it works

- `src/data.ts`: people / years data model and the test scenarios.
- `src/guides.ts`: seeded, meandering guide paths. Time runs up the screen. The root
  strand's path doubles as the shared path after the first join; solo stretches are
  walked backward in time from their join point, out to the side.
- `src/sim.ts`: custom Verlet sim. Chains of distance links, all-pairs bead collisions via
  a spatial grid, soft pulls toward the guide (solo) or shared path (joined), seeded
  wander, damping. Fixed timestep, so the same inputs and seed replay the same way.
- `src/render.ts`: flat, semi-transparent circles on canvas.
- `src/labels.ts`: placeholder year labels, kept apart from physics and drawing.
- `src/panel.ts`, `src/params.ts`: the dev tuning panel. Values persist in localStorage;
  "Copy settings" puts them on the clipboard as JSON.

## Deploy

`.github/workflows/pages.yml` builds on every PR and publishes `main` to GitHub Pages.
The Vite base is relative (`./`), so the same build will work on Netlify later.
