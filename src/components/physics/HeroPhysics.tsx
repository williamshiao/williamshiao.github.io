import { useEffect, useRef, useState } from "react";
import { generateShapes, obstacleBox, spawnLayout, type Box, type PageId, type Point } from "./bodies";
import { createFixedStepper, createHeroWorld } from "./engine";
import { trackPointer } from "./pointer";
import { createScene } from "./renderSvg";
import { seededRandom } from "./seededRandom";
import { currentTheme, setTheme, THEME_EVENT } from "../../lib/theme";
import { buttonClasses } from "../../lib/ui";

/** Same seed on every visit, so the same viewport always gets the same layout. */
const LAYOUT_SEED = 0x5eed2026;
const HERO_SELECTOR = "[data-hero]";
/** The hero text and buttons; shapes bounce off these boxes. */
const OBSTACLE_SELECTOR = "[data-hero-obstacle]";
const OBSTACLE_PADDING = 16;
const PAUSE_STORAGE_KEY = "motion-paused";

function readPaused(): boolean {
  try {
    return localStorage.getItem(PAUSE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function measureObstacles(hero: HTMLElement): Box[] {
  const origin = hero.getBoundingClientRect();
  return [...hero.querySelectorAll<HTMLElement>(OBSTACLE_SELECTOR)].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return [];
    const rect = { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
    return [obstacleBox(rect, OBSTACLE_PADDING)];
  });
}

export interface HeroPhysicsProps {
  /** Localized label and URL for each labeled shape. */
  pages: Record<PageId, { label: string; href: string }>;
  /** Code drawn on the globe, and the page it links to. */
  languageCode: string;
  otherLanguage: string;
  otherLanguageHref: string;
  pauseLabel: string;
}

interface Controller {
  /** Starts or stops the loop to match visibility, pause and motion settings. */
  sync(): void;
  /** Re-reads the text boxes (after the pause button appears). */
  remeasure(): void;
  dispose(): void;
}

interface StartOptions extends HeroPhysicsProps {
  hero: HTMLElement;
  svg: SVGSVGElement;
  overlayLayer: HTMLElement;
  canMove: () => boolean;
}

function startHero({ hero, svg, overlayLayer, canMove, ...props }: StartOptions): Controller {
  let width = hero.clientWidth;
  let height = hero.clientHeight;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const random = seededRandom(LAYOUT_SEED);
  const specs = generateShapes(width, height, random);
  const obstacles = measureObstacles(hero);
  const positions = spawnLayout(specs, width, height, obstacles, random);
  const world = createHeroWorld({ specs, positions, width, height, obstacles, moving: canMove(), random });
  const scene = createScene({
    svg,
    overlayLayer,
    specs,
    pages: props.pages,
    languageCode: props.languageCode,
    otherLanguage: props.otherLanguage,
    otherLanguageHref: props.otherLanguageHref,
    onToggleTheme: () => setTheme(currentTheme() === "dark" ? "light" : "dark"),
  });
  const syncTheme = () => scene.setTheme(currentTheme() === "dark");
  syncTheme();
  window.addEventListener(THEME_EVENT, syncTheme);

  const loop = createLoop(hero, canMove, (steps, cursor) => {
    world.advance(steps, cursor);
    scene.render(world.bodies);
    return world.isResting();
  });
  const pointer = trackPointer({ hero, world, specs, canMove, onActivity: () => loop.sync() });
  loop.setPointer(pointer.target);

  const remeasure = () => {
    world.setObstacles(measureObstacles(hero));
    scene.render(world.bodies);
    loop.sync();
  };
  const resizeObserver = new ResizeObserver(() => {
    width = hero.clientWidth;
    height = hero.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    world.setBounds(width, height);
    remeasure();
  });
  resizeObserver.observe(hero);
  hero.querySelectorAll(OBSTACLE_SELECTOR).forEach((el) => resizeObserver.observe(el));

  scene.render(world.bodies);
  loop.sync();
  return {
    sync: loop.sync,
    remeasure,
    dispose() {
      loop.dispose();
      pointer.dispose();
      resizeObserver.disconnect();
      window.removeEventListener(THEME_EVENT, syncTheme);
      scene.dispose();
      world.dispose();
    },
  };
}

/** requestAnimationFrame at a fixed physics rate. Runs only while the hero is
 * on screen, the tab is visible and motion is allowed, and idles once every
 * shape sleeps and the mouse is still. */
function createLoop(
  hero: HTMLElement,
  canMove: () => boolean,
  frame: (steps: number, cursor: Point | null) => boolean,
) {
  const stepper = createFixedStepper();
  let pointer: () => Point | null = () => null;
  let lastCursor: Point | null = null;
  let frameId = 0;
  let running = false;
  let last = 0;
  let visible = true;

  function tick(now: number) {
    const cursor = pointer();
    const resting = frame(stepper.advance(now - last), cursor);
    last = now;
    const cursorStill = !cursor || (lastCursor !== null && cursor.x === lastCursor.x && cursor.y === lastCursor.y);
    lastCursor = cursor;
    if (resting && cursorStill) running = false;
    else frameId = requestAnimationFrame(tick);
  }

  function sync() {
    const shouldRun = canMove() && visible && !document.hidden;
    if (shouldRun && !running) {
      running = true;
      last = performance.now();
      stepper.reset();
      frameId = requestAnimationFrame(tick);
    } else if (!shouldRun && running) {
      running = false;
      cancelAnimationFrame(frameId);
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(hero);
  document.addEventListener("visibilitychange", sync);

  return {
    sync,
    setPointer(read: () => Point | null) {
      pointer = read;
    },
    dispose() {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    },
  };
}

interface PauseButtonProps {
  paused: boolean;
  label: string;
  onToggle: () => void;
  /** The button is an obstacle too: re-read the boxes when it comes or goes. */
  onMountChange: () => void;
}

function PauseButton({ paused, label, onToggle, onMountChange }: PauseButtonProps) {
  return (
    <button
      ref={onMountChange}
      type="button"
      aria-pressed={paused}
      onClick={onToggle}
      data-hero-obstacle
      className={`absolute right-4 bottom-4 z-30 shadow-sm ${buttonClasses("secondary", "sm")}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
        {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}
      </svg>
      {label}
    </button>
  );
}

/** Matter.js shapes drifting in zero gravity around the hero text. A pointer
 * delight only: every destination it links to is also in the header. */
export default function HeroPhysics(props: HeroPhysicsProps) {
  const { pages, languageCode, otherLanguage, otherLanguageHref, pauseLabel } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<Controller | null>(null);
  const pausedRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    const overlayLayer = overlayRef.current;
    const hero = svg?.closest<HTMLElement>(HERO_SELECTOR);
    if (!svg || !overlayLayer || !hero) return;
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    pausedRef.current = readPaused();
    setPaused(pausedRef.current);
    setReducedMotion(reducedQuery.matches);
    setMounted(true);
    let cancelled = false;
    // Start once the web fonts are in, so the text boxes the layout avoids are
    // the same on a first visit as on a cached one.
    document.fonts.ready.then(() => {
      if (cancelled) return;
      controllerRef.current = startHero({
        hero,
        svg,
        overlayLayer,
        pages,
        languageCode,
        otherLanguage,
        otherLanguageHref,
        pauseLabel,
        canMove: () => !reducedQuery.matches && !pausedRef.current,
      });
    });
    const handleReducedChange = () => {
      setReducedMotion(reducedQuery.matches);
      controllerRef.current?.sync();
    };
    reducedQuery.addEventListener("change", handleReducedChange);
    return () => {
      cancelled = true;
      reducedQuery.removeEventListener("change", handleReducedChange);
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, [pages, languageCode, otherLanguage, otherLanguageHref, pauseLabel]);

  function togglePaused() {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    try {
      localStorage.setItem(PAUSE_STORAGE_KEY, String(next));
    } catch {
      // Storage can be blocked (private mode); the pause still applies for this visit.
    }
    controllerRef.current?.sync();
  }

  return (
    <>
      <svg ref={svgRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full" />
      <div ref={overlayRef} className="pointer-events-none absolute inset-0 z-[5]" />
      {mounted && !reducedMotion && (
        <PauseButton
          paused={paused}
          label={pauseLabel}
          onToggle={togglePaused}
          onMountChange={() => controllerRef.current?.remeasure()}
        />
      )}
    </>
  );
}
