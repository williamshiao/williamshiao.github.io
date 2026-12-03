import { useEffect, useRef, useState } from "react";
import Matter from "matter-js";
import { generateShapes, type PageId, type ShapeSpec } from "./shapes";
import { currentTheme, setTheme, THEME_EVENT } from "../../lib/theme";

const { Engine, Bodies, Body, Composite, Query } = Matter;

const NS = "http://www.w3.org/2000/svg";
const HERO_SELECTOR = "[data-hero]";
const KNOCKOUT_SELECTOR = "[data-shape-knockout]";
const PAUSE_STORAGE_KEY = "motion-paused";
// The knockout clip is drawn smaller than the shape: Chrome can repaint a CSS
// clip-path a frame behind the SVG it follows, and the slack hides that lag.
const KNOCKOUT_CLIP_SHRINK = 0.85;
const WALL_THICKNESS = 100; // generous, so fast bodies can't tunnel through on one big step
const CURSOR_RADIUS = 14;
const CURSOR_MASS = 60; // heavy relative to the shapes: a paddle, not another puck
const SPAWN_SPEED_SMALL = 1.2;
const SPAWN_SPEED_BIG = 2.2; // px/frame, initial drift speed
// Collisions are perfectly elastic, so without a little air drag every bump
// from the cursor adds energy and the board speeds up forever.
const FRICTION_AIR = 0.006;
// Steps run before the first frame under reduced motion, so overlapping
// spawns separate into a still layout.
const SETTLE_STEPS = 120;
const FRAME_MS = 1000 / 60;
const HOVER_FILTER = "brightness(0.72)";

// SVG text sizes come from the site's type scale (global.css), like HTML text.
const SVG_TYPE_SCALE = [14, 16, 18, 20];
function snapToTypeScale(px: number): number {
  return SVG_TYPE_SCALE.reduce((best, step) => (Math.abs(step - px) < Math.abs(best - px) ? step : best));
}

function regularPolygonVertices(sides: number, radius: number, rotationOffset = -Math.PI / 2) {
  const verts: Matter.Vector[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = rotationOffset + (i / sides) * Math.PI * 2;
    verts.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  }
  return verts;
}

function isRound(spec: ShapeSpec) {
  return spec.kind === "circle" || spec.kind === "language-toggle";
}

function createShapeBody(spec: ShapeSpec, x: number, y: number, moving: boolean): Matter.Body {
  const common = {
    restitution: 1,
    friction: 0,
    frictionAir: moving ? FRICTION_AIR : 0.2,
    frictionStatic: 0,
    angle: spec.rotation ?? 0,
  };
  if (isRound(spec)) return Bodies.circle(x, y, spec.size, common);
  if (spec.kind === "switch" || spec.kind === "rect") {
    return Bodies.rectangle(x, y, spec.size * 2, (spec.size2 ?? spec.size) * 2, {
      ...common,
      chamfer: { radius: Math.min(spec.size, spec.size2 ?? spec.size) * 0.35 },
    });
  }
  return Bodies.fromVertices(x, y, [regularPolygonVertices(3, spec.size)], common, true);
}

function createShapeElement(spec: ShapeSpec): SVGGraphicsElement {
  if (spec.kind === "circle") {
    const el = document.createElementNS(NS, "circle");
    el.setAttribute("r", String(spec.size));
    el.style.setProperty("fill", spec.color);
    return el;
  }
  if (spec.kind === "rect") {
    const el = document.createElementNS(NS, "rect");
    const hh = spec.size2 ?? spec.size;
    el.setAttribute("x", String(-spec.size));
    el.setAttribute("y", String(-hh));
    el.setAttribute("width", String(spec.size * 2));
    el.setAttribute("height", String(hh * 2));
    el.setAttribute("rx", String(Math.min(spec.size, hh) * 0.35));
    el.style.setProperty("fill", spec.color);
    return el;
  }
  const el = document.createElementNS(NS, "polygon");
  el.setAttribute(
    "points",
    regularPolygonVertices(3, spec.size)
      .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
      .join(" "),
  );
  el.style.setProperty("fill", spec.color);
  return el;
}

function createLightSwitch(spec: ShapeSpec) {
  const hw = spec.size;
  const hh = spec.size2 ?? spec.size;
  const line = "var(--color-ink)";
  const strokeWidth = Math.max(1.5, hw * 0.09);
  const g = document.createElementNS(NS, "g");

  const plate = document.createElementNS(NS, "rect");
  plate.setAttribute("x", String(-hw));
  plate.setAttribute("y", String(-hh));
  plate.setAttribute("width", String(hw * 2));
  plate.setAttribute("height", String(hh * 2));
  plate.setAttribute("rx", String(hw * 0.22));
  plate.style.setProperty("fill", spec.color);
  plate.style.setProperty("stroke", line);
  plate.setAttribute("stroke-width", String(strokeWidth));
  g.appendChild(plate);

  const screwR = hw * 0.16;
  for (const screwY of [-hh * 0.72, hh * 0.72]) {
    const screw = document.createElementNS(NS, "circle");
    screw.setAttribute("cy", String(screwY));
    screw.setAttribute("r", String(screwR));
    screw.style.setProperty("fill", spec.color);
    screw.style.setProperty("stroke", line);
    screw.setAttribute("stroke-width", String(strokeWidth * 0.6));
    g.appendChild(screw);
    const slot = document.createElementNS(NS, "path");
    const d = screwR * 0.55;
    slot.setAttribute(
      "d",
      `M 0 ${(screwY - d).toFixed(2)} V ${(screwY + d).toFixed(2)} M ${(-d).toFixed(2)} ${screwY} H ${d.toFixed(2)}`,
    );
    slot.style.setProperty("stroke", line);
    slot.setAttribute("stroke-width", String(strokeWidth * 0.5));
    g.appendChild(slot);
  }

  // Drawn with the head up; dark mode flips the group instead of redrawing it.
  const toggleGroup = document.createElementNS(NS, "g");
  const shaftHalfW = hw * 0.17;
  const headHalfW = hw * 0.4;
  const topY = -hh * 0.44;
  const midY = -hh * 0.06;
  const bottomY = hh * 0.44;
  const points = [
    [-shaftHalfW, midY],
    [-shaftHalfW, topY],
    [headHalfW, topY + (midY - topY) * 0.68],
    [shaftHalfW, midY],
    [shaftHalfW, bottomY],
    [-shaftHalfW, bottomY],
  ];
  const toggleShape = document.createElementNS(NS, "polygon");
  toggleShape.setAttribute("points", points.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(" "));
  toggleShape.style.setProperty("stroke", line);
  toggleShape.setAttribute("stroke-width", String(strokeWidth * 0.8));
  toggleShape.setAttribute("stroke-linejoin", "round");
  toggleGroup.appendChild(toggleShape);
  g.appendChild(toggleGroup);

  const update = (dark: boolean) => {
    toggleGroup.setAttribute("transform", dark ? "scale(1,-1)" : "scale(1,1)");
    toggleShape.style.setProperty("fill", dark ? "var(--color-ink-soft)" : "var(--color-pastel-sand)");
  };
  return { g, update };
}

function createLanguageGlobe(spec: ShapeSpec, code: string) {
  const r = spec.size;
  const line = "var(--color-ink)";
  const strokeWidth = Math.max(1.3, r * 0.08);
  const g = document.createElementNS(NS, "g");

  const globe = document.createElementNS(NS, "circle");
  globe.setAttribute("r", String(r));
  globe.style.setProperty("fill", spec.color);
  globe.style.setProperty("stroke", line);
  globe.setAttribute("stroke-width", String(strokeWidth));
  g.appendChild(globe);

  const meridian = document.createElementNS(NS, "ellipse");
  meridian.setAttribute("rx", String(r * 0.42));
  meridian.setAttribute("ry", String(r));
  meridian.style.setProperty("fill", "none");
  meridian.style.setProperty("stroke", line);
  meridian.setAttribute("stroke-width", String(strokeWidth * 0.7));
  g.appendChild(meridian);

  const equator = document.createElementNS(NS, "line");
  equator.setAttribute("x1", String(-r));
  equator.setAttribute("x2", String(r));
  equator.style.setProperty("stroke", line);
  equator.setAttribute("stroke-width", String(strokeWidth * 0.7));
  g.appendChild(equator);

  const text = document.createElementNS(NS, "text");
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("dominant-baseline", "central");
  text.setAttribute("font-family", "var(--font-display)");
  text.setAttribute("font-weight", "700");
  text.setAttribute("font-size", "14");
  text.style.setProperty("fill", line);
  text.textContent = code;
  g.appendChild(text);
  return g;
}

function createLabelElement(text: string, size: number): SVGGElement {
  const g = document.createElementNS(NS, "g");
  const el = document.createElementNS(NS, "text");
  el.setAttribute("text-anchor", "middle");
  el.setAttribute("dominant-baseline", "central");
  el.setAttribute("font-family", "var(--font-display)");
  el.setAttribute("font-weight", "600");
  el.setAttribute("font-size", String(snapToTypeScale(size * 0.2)));
  el.style.setProperty("fill", "var(--color-ink)");
  el.textContent = text;
  g.appendChild(el);
  return g;
}

// Writes absolute coordinates every frame instead of using a transform: Chrome
// ignores transforms on <clipPath> children when the clip is applied to an HTML
// element through CSS `clip-path: url(#id)`.
function createClipShapeElement(spec: ShapeSpec): SVGCircleElement | SVGPolygonElement {
  if (isRound(spec)) {
    const el = document.createElementNS(NS, "circle");
    el.setAttribute("r", String(spec.size * KNOCKOUT_CLIP_SHRINK));
    return el;
  }
  return document.createElementNS(NS, "polygon");
}

function updateClipShapeElement(
  el: SVGCircleElement | SVGPolygonElement,
  spec: ShapeSpec,
  body: Matter.Body,
  originX: number,
  originY: number,
) {
  const x = body.position.x - originX;
  const y = body.position.y - originY;
  if (el instanceof SVGCircleElement) {
    el.setAttribute("cx", x.toFixed(1));
    el.setAttribute("cy", y.toFixed(1));
    return;
  }
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const rotate = (dx: number, dy: number) =>
    `${(x + dx * cos - dy * sin).toFixed(1)},${(y + dx * sin + dy * cos).toFixed(1)}`;
  if (spec.kind === "triangle") {
    el.setAttribute(
      "points",
      regularPolygonVertices(3, spec.size * KNOCKOUT_CLIP_SHRINK)
        .map((p) => rotate(p.x, p.y))
        .join(" "),
    );
    return;
  }
  const hw = spec.size * KNOCKOUT_CLIP_SHRINK;
  const hh = (spec.size2 ?? spec.size) * KNOCKOUT_CLIP_SHRINK;
  el.setAttribute(
    "points",
    [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ]
      .map(([dx, dy]) => rotate(dx, dy))
      .join(" "),
  );
}

function readPaused(): boolean {
  try {
    return localStorage.getItem(PAUSE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export interface HeroPhysicsProps {
  /** Localized label and URL for each labeled shape. */
  pages: Record<PageId, { label: string; href: string }>;
  /** Code drawn on the globe, and where clicking it goes. */
  languageCode: string;
  otherLanguageHref: string;
  pauseLabel: string;
}

/** Matter.js shapes drifting in zero gravity behind the hero text. Purely a
 * pointer delight: every destination it links to is also in the header. */
export default function HeroPhysics({ pages, languageCode, otherLanguageHref, pauseLabel }: HeroPhysicsProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const knockoutRef = useRef<HTMLDivElement>(null);
  const syncLoopRef = useRef<() => void>(() => {});
  const pausedRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    const hero = svg?.closest<HTMLElement>(HERO_SELECTOR);
    if (!svg || !hero) return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    pausedRef.current = readPaused();
    setPaused(pausedRef.current);
    setReducedMotion(reducedQuery.matches);
    setMounted(true);

    let width = hero.clientWidth;
    let height = hero.clientHeight;
    const sizeSvg = () => {
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    };
    sizeSvg();

    const engine = Engine.create({ gravity: { x: 0, y: 0 } });
    let walls: Matter.Body[] = [];
    function buildWalls() {
      if (walls.length) Composite.remove(engine.world, walls);
      const t = WALL_THICKNESS;
      const opts = { isStatic: true, restitution: 1, friction: 0 };
      walls = [
        Bodies.rectangle(width / 2, -t / 2, width + t * 2, t, opts),
        Bodies.rectangle(width / 2, height + t / 2, width + t * 2, t, opts),
        Bodies.rectangle(-t / 2, height / 2, t, height + t * 2, opts),
        Bodies.rectangle(width + t / 2, height / 2, t, height + t * 2, opts),
      ];
      Composite.add(engine.world, walls);
    }
    buildWalls();

    const shapeLayer = document.createElementNS(NS, "g");
    const labelLayer = document.createElementNS(NS, "g");
    const defs = document.createElementNS(NS, "defs");
    svg.append(defs, shapeLayer, labelLayer);

    const still = reducedQuery.matches;
    const specs = generateShapes(width, height);
    const bodies: Matter.Body[] = [];
    const elements: SVGGElement[] = [];
    const labels: (SVGGElement | null)[] = [];
    let switchVisual: ((dark: boolean) => void) | null = null;

    specs.forEach((spec, i) => {
      const angle = (i / specs.length) * Math.PI * 2;
      const x = width / 2 + Math.cos(angle) * width * 0.35 * (0.5 + 0.5 * Math.random());
      const y = height / 2 + Math.sin(angle) * height * 0.3 * (0.5 + 0.5 * Math.random());
      const body = createShapeBody(spec, x, y, !still);
      if (!still) {
        const dir = Math.random() * Math.PI * 2;
        const speed = spec.sizeTier === "small" ? SPAWN_SPEED_SMALL : SPAWN_SPEED_BIG;
        Body.setVelocity(body, { x: Math.cos(dir) * speed, y: Math.sin(dir) * speed });
        Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.04);
      }
      bodies.push(body);
      Composite.add(engine.world, body);

      const g = document.createElementNS(NS, "g");
      g.style.transition = "filter 0.15s ease";
      if (spec.kind === "switch") {
        const lightSwitch = createLightSwitch(spec);
        g.appendChild(lightSwitch.g);
        switchVisual = lightSwitch.update;
      } else if (spec.kind === "language-toggle") {
        g.appendChild(createLanguageGlobe(spec, languageCode));
      } else {
        g.appendChild(createShapeElement(spec));
      }
      shapeLayer.appendChild(g);
      elements.push(g);

      const page = spec.pageId ? pages[spec.pageId as PageId] : undefined;
      const label = page ? createLabelElement(page.label, spec.size) : null;
      if (label) labelLayer.appendChild(label);
      labels.push(label);
    });

    const updateSwitch = () => switchVisual?.(currentTheme() === "dark");
    updateSwitch();
    window.addEventListener(THEME_EVENT, updateSwitch);

    const cursorBody = Bodies.circle(-9999, -9999, CURSOR_RADIUS, {
      restitution: 1,
      friction: 0,
      frictionAir: 0,
      inertia: Infinity,
      mass: CURSOR_MASS,
    });
    Composite.add(engine.world, cursorBody);

    if (still) {
      for (let i = 0; i < SETTLE_STEPS; i++) Engine.update(engine, FRAME_MS);
    }

    // A copy of the hero name above the shapes, clipped to them, so the part
    // of the name a shape covers still reads instead of disappearing.
    const knockoutSource = hero.querySelector<HTMLElement>(KNOCKOUT_SELECTOR);
    const knockoutCopy = knockoutRef.current;
    let clipEls: (SVGCircleElement | SVGPolygonElement)[] = [];
    let clipOriginX = 0;
    let clipOriginY = 0;
    function layoutKnockout() {
      if (!knockoutSource || !knockoutCopy) return;
      const heroRect = hero!.getBoundingClientRect();
      const rect = knockoutSource.getBoundingClientRect();
      clipOriginX = rect.left - heroRect.left;
      clipOriginY = rect.top - heroRect.top;
      knockoutCopy.style.left = `${clipOriginX}px`;
      knockoutCopy.style.top = `${clipOriginY}px`;
      knockoutCopy.style.width = `${rect.width}px`;
    }
    if (knockoutSource && knockoutCopy) {
      const clipPath = document.createElementNS(NS, "clipPath");
      clipPath.setAttribute("id", "hero-knockout-clip");
      clipEls = specs.map((spec) => {
        const el = createClipShapeElement(spec);
        clipPath.appendChild(el);
        return el;
      });
      defs.appendChild(clipPath);
      knockoutCopy.style.clipPath = "url(#hero-knockout-clip)";
      layoutKnockout();
      document.fonts.ready.then(() => {
        if (!disposed) layoutKnockout();
      });
    }

    function render() {
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        const x = b.position.x.toFixed(2);
        const y = b.position.y.toFixed(2);
        elements[i].setAttribute("transform", `translate(${x} ${y}) rotate(${(b.angle * (180 / Math.PI)).toFixed(2)})`);
        // Position only, no rotation, so labels stay upright.
        labels[i]?.setAttribute("transform", `translate(${x} ${y})`);
      }
      clipEls.forEach((el, i) => updateClipShapeElement(el, specs[i], bodies[i], clipOriginX, clipOriginY));
    }

    function hitIndexAt(x: number, y: number): number {
      const hits = Query.point(bodies, { x, y });
      return hits.length > 0 ? bodies.indexOf(hits[0]) : -1;
    }
    const isClickable = (spec: ShapeSpec) => Boolean(spec.pageId) || Boolean(spec.hasClickAction);

    let pointerX = 0;
    let pointerY = 0;
    let hasPointer = false;
    let lastCommandedX = -9999;
    let lastCommandedY = -9999;
    let hoveredIndex = -1;

    function setHover(index: number) {
      if (index === hoveredIndex) return;
      if (hoveredIndex >= 0) elements[hoveredIndex].style.filter = "";
      if (index >= 0) elements[index].style.filter = HOVER_FILTER;
      hoveredIndex = index;
      hero!.style.cursor = index >= 0 ? "pointer" : "";
    }

    function localPoint(e: PointerEvent) {
      const rect = hero!.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function handlePointerMove(e: PointerEvent) {
      if (e.pointerType === "touch") return;
      const p = localPoint(e);
      if (!hasPointer) {
        lastCommandedX = p.x;
        lastCommandedY = p.y;
      }
      pointerX = p.x;
      pointerY = p.y;
      hasPointer = true;
      const index = hitIndexAt(p.x, p.y);
      setHover(index >= 0 && isClickable(specs[index]) ? index : -1);
    }

    function handlePointerLeave() {
      hasPointer = false;
      Body.setPosition(cursorBody, { x: -9999, y: -9999 });
      Body.setVelocity(cursorBody, { x: 0, y: 0 });
      setHover(-1);
    }

    function handleClick(e: MouseEvent) {
      if ((e.target as Element | null)?.closest("a, button, input, select, textarea")) return;
      const rect = hero!.getBoundingClientRect();
      const index = hitIndexAt(e.clientX - rect.left, e.clientY - rect.top);
      if (index < 0) return;
      const spec = specs[index];
      if (spec.pageId) {
        window.location.assign(pages[spec.pageId as PageId].href);
      } else if (spec.kind === "switch") {
        setTheme(currentTheme() === "dark" ? "light" : "dark");
      } else if (spec.kind === "language-toggle") {
        window.location.assign(otherLanguageHref);
      }
    }

    hero.addEventListener("pointermove", handlePointerMove);
    hero.addEventListener("pointerleave", handlePointerLeave);
    hero.addEventListener("click", handleClick);

    function step() {
      if (!hasPointer) {
        Engine.update(engine, FRAME_MS);
        return;
      }
      // Sub-step the cursor so a fast flick can't tunnel through a shape between frames.
      const dx = pointerX - lastCommandedX;
      const dy = pointerY - lastCommandedY;
      const steps = Math.min(20, Math.max(1, Math.ceil(Math.hypot(dx, dy) / CURSOR_RADIUS)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        Body.setVelocity(cursorBody, { x: dx / steps, y: dy / steps });
        Body.setPosition(cursorBody, { x: lastCommandedX + dx * t, y: lastCommandedY + dy * t });
        Engine.update(engine, FRAME_MS / steps);
      }
      lastCommandedX = pointerX;
      lastCommandedY = pointerY;
    }

    let frameId = 0;
    let running = false;
    let heroVisible = true;

    function tick() {
      step();
      render();
      frameId = requestAnimationFrame(tick);
    }

    function syncLoop() {
      const shouldRun = !reducedQuery.matches && !pausedRef.current && heroVisible && !document.hidden;
      if (shouldRun && !running) {
        running = true;
        frameId = requestAnimationFrame(tick);
      } else if (!shouldRun && running) {
        running = false;
        cancelAnimationFrame(frameId);
      }
    }
    syncLoopRef.current = syncLoop;

    const observer = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      syncLoop();
    });
    observer.observe(hero);
    document.addEventListener("visibilitychange", syncLoop);
    const handleReducedChange = () => {
      setReducedMotion(reducedQuery.matches);
      syncLoop();
    };
    reducedQuery.addEventListener("change", handleReducedChange);

    const resizeObserver = new ResizeObserver(() => {
      width = hero.clientWidth;
      height = hero.clientHeight;
      sizeSvg();
      buildWalls();
      for (const body of bodies) {
        const x = Math.min(Math.max(body.position.x, 0), width);
        const y = Math.min(Math.max(body.position.y, 0), height);
        if (x !== body.position.x || y !== body.position.y) Body.setPosition(body, { x, y });
      }
      layoutKnockout();
      render();
    });
    resizeObserver.observe(hero);

    render();
    syncLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", syncLoop);
      reducedQuery.removeEventListener("change", handleReducedChange);
      window.removeEventListener(THEME_EVENT, updateSwitch);
      hero.removeEventListener("pointermove", handlePointerMove);
      hero.removeEventListener("pointerleave", handlePointerLeave);
      hero.removeEventListener("click", handleClick);
      hero.style.cursor = "";
      Composite.clear(engine.world, false);
      Engine.clear(engine);
      defs.remove();
      shapeLayer.remove();
      labelLayer.remove();
      if (knockoutCopy) knockoutCopy.style.clipPath = "";
    };
  }, [pages, languageCode, otherLanguageHref]);

  function togglePaused() {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    try {
      localStorage.setItem(PAUSE_STORAGE_KEY, String(next));
    } catch {
      // Storage can be blocked (private mode); the pause still applies for this visit.
    }
    syncLoopRef.current();
  }

  return (
    <>
      <svg ref={svgRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 h-full w-full" />
      <div
        ref={knockoutRef}
        aria-hidden="true"
        style={{ clipPath: "circle(0px at 0px 0px)" }}
        className="pointer-events-none absolute z-[25] text-center font-display text-hero font-semibold tracking-tight text-balance text-ink"
      >
        William Shiao
      </div>
      {mounted && !reducedMotion && (
        <button
          type="button"
          aria-pressed={paused}
          onClick={togglePaused}
          className="absolute right-4 bottom-4 z-30 inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink shadow-sm sm:min-h-9"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
            {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}
          </svg>
          {pauseLabel}
        </button>
      )}
    </>
  );
}
