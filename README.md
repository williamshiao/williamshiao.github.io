# William Shiao · Portfolio

The personal portfolio of William Shiao, a software developer studying usability and UX at Polytechnique Montréal. It
shows his work history, engineering and game projects, and illustrations, over a hero of physics-driven shapes you can
push around with your cursor.

**Live site:** https://williamshiao.github.io/

## Stack

- React 18 and TypeScript, built with Vite
- Tailwind CSS v4, with design tokens in `src/index.css`
- [Matter.js](https://brm.io/matter-js/) for the 2D physics, rendered to a single SVG
- GitHub Actions for CI and GitHub Pages deploys

## How the physics hero works

- **Generated shapes.** `src/components/physics/shapes.ts` builds a fresh set of circles, rounded rects and triangles on
  every load, sized from the viewport's area so the board reads the same on a phone and a large monitor.
- **One Matter.js world, one SVG.** Each shape is a Matter body plus an SVG group. Every frame the engine steps once and
  each group gets its body's position and angle as a `transform`.
- **The cursor is a body.** A heavy invisible circle follows the pointer and is sub-stepped between frames, so a fast
  flick shoves shapes with realistic velocity instead of tunneling through them.
- **Elastic, with a little drag.** Collisions keep all their energy, and a small air resistance stops repeated cursor
  bumps from speeding the board up forever.
- **Easter-egg controls.** A light-switch shape toggles dark mode and a globe toggles English and French.

## Local setup

Requires Node 22 (see `.nvmrc`).

```bash
npm ci
npm run dev
```

Other scripts: `npm run build`, `npm run preview`, `npm run typecheck`, `npm run lint`, `npm run format`.

## Deploy

Every push to `master` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`). Pull requests
run typecheck, lint, format check and build (`.github/workflows/ci.yml`).

## Accessibility

The site is mid-redesign. The current build still routes all navigation through the physics shapes, which keyboard and
screen-reader users cannot reach. The redesign moves every destination into real links and pages, adds a header with a
skip link, respects `prefers-reduced-motion`, and checks every route with axe in both themes.
