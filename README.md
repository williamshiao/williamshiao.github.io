# William Shiao · Portfolio

The personal portfolio of William Shiao, a software developer studying usability and UX at Polytechnique Montréal. It
shows his work history, engineering and game projects, and illustrations, over a hero of physics-driven shapes you can
push around with your cursor.

**Live site:** https://williamshiao.github.io/

![The hero: rounded shapes labeled Work, About, Art and Contact drift around the name William Shiao, and the cursor shoves them aside.](docs/hero.gif)

## Stack

- [Astro](https://astro.build/) prerenders every route to static HTML, in English at `/` and French at `/fr/`
- One React island (`src/components/physics/HeroPhysics.tsx`) for the physics hero; everything else ships no JS
  beyond the header's theme toggle and mobile menu
- Tailwind CSS v4, with design tokens in `src/styles/global.css`
- [Matter.js](https://brm.io/matter-js/) for the 2D physics, rendered to a single SVG
- Playwright and axe-core for accessibility, keyboard and motion checks (`tests/`)
- GitHub Actions for CI and GitHub Pages deploys

## How the physics hero works

- **Generated shapes, same layout every visit.** `bodies.ts` builds circles, rounded rects and triangles sized from
  the hero's area, from a fixed seed (`seededRandom.ts`), so a given screen size always gets the same layout.
- **Text stays readable.** Each hero text block (`data-hero-obstacle`) is a static box in the world, padded by 16 px.
  Shapes spawn clear of it and bounce off it (`engine.ts`).
- **One Matter.js world, one SVG.** Each shape is a Matter body plus an SVG group (`renderSvg.ts`). The world steps at
  a fixed 60 Hz and each group gets its body's position and angle as a `transform`. Labeled shapes carry a real link
  over them, so middle-click and "open in new tab" work.
- **The cursor is a body.** A heavy invisible circle follows a mouse or pen and is sub-stepped between frames, so a
  fast flick shoves shapes with realistic velocity instead of tunneling through them. On touch screens a tap nudges a
  shape instead (`pointer.ts`).
- **Elastic, with a little drag.** Collisions keep all their energy, and a small air resistance stops repeated cursor
  bumps from speeding the board up forever.
- **Easter-egg controls.** A light-switch shape toggles dark mode and a globe switches language. The header has the
  real controls for both.
- **Polite motion.** Under `prefers-reduced-motion` the shapes settle into a still layout and no animation loop
  starts. A "Pause motion" button stops them too, and the loop also stops when the hero is off screen, the tab is
  hidden or every shape has come to rest.

## Local setup

Requires Node 22 (see `.nvmrc`).

```bash
npm ci
npm run dev
```

Other scripts: `npm run build`, `npm run preview`, `npm run typecheck` (`astro check`), `npm run lint`,
`npm run format`, `npm run test:unit` (Vitest, for the physics logic). After changing a page title or description, run
`npm run og` to redraw the link-preview images in `public/og/` (a test fails while they are stale). Run the browser checks against a build with `npm run build && npx playwright test` (uses your
installed Chrome).

## Deploy

Every push to `master` builds the site with the official `withastro/action` and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). Pull requests run typecheck, lint, format check and build (`.github/workflows/ci.yml`).

## Accessibility

- Every destination is a real link in the header, reachable with Tab; a skip link comes first.
- Native scrolling everywhere; no wheel or key handling is overridden.
- The physics SVG is decorative (`aria-hidden`); clicking a labeled shape is a shortcut for pointer users only.
- Motion respects `prefers-reduced-motion` and can be paused.
- Text meets 4.5:1 contrast in both themes, with a visible 2 px focus ring on every control.
- `tests/a11y.spec.ts` runs axe (WCAG 2.2 AA) on every route in light and dark themes.
