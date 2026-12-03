import { useEffect, useRef } from "react";
import Matter from "matter-js";
import { generateShapes, type ShapeSpec } from "./shapes";
import { STRINGS, type Lang } from "../../i18n/strings";
import { panelBackgroundTint } from "../../utils/color";

const { Engine, Bodies, Body, Composite, Query, Events } = Matter;

const PLATE_SELECTOR = "[data-plate-bounds]";
const KNOCKOUT_SELECTOR = "[data-shape-knockout]";
// The knockout clip is drawn smaller than the shape: Chrome can repaint a CSS
// clip-path a frame behind the SVG it follows, and the slack hides that lag.
const KNOCKOUT_CLIP_SHRINK = 0.85;
const WALL_THICKNESS = 100; // generous, so fast bodies can't tunnel through on one big step
const CURSOR_RADIUS = 14;
const CURSOR_MASS = 60; // heavy relative to the shapes — a paddle, not another puck
const SPAWN_SPEED_SMALL = 1.2;
const SPAWN_SPEED_BIG = 2.2; // px/frame, initial drift speed

const GRAVITY_TRIGGER_FRACTION = 0.4;
const FLOOR_MARGIN = 24;
// Capped per frame so a big scroll jump can't move the floor through a resting shape.
const MAX_FLOOR_STEP = 40;

const GRAVITY_Y = 4;
const ELASTIC_RESTITUTION = 1;
const ELASTIC_FRICTION = 0;
// Collisions are perfectly elastic, so without a little air drag every bump
// from the cursor adds energy and the board speeds up forever.
const ELASTIC_FRICTION_AIR = 0.006;
const SETTLE_RESTITUTION = 0.4;
const SETTLE_FRICTION = 0.06;
const SETTLE_FRICTION_AIR = 0.02;

const HOVER_FILTER = "brightness(0.72)";

const LABEL_REVEAL_MS = 1400;
const LABEL_HIDE_MS = 200;
// Deferred a macrotask: collision callbacks run inside Engine.update, and
// beginExpand swaps bodies, which must not happen mid-step.
const AUTO_EXPAND_DELAY_MS = 0;

const SNAP_DURATION_MS = 900;
const SNAP_COOLDOWN_MS = 250;
const WHEEL_DEADZONE = 4;
const LAUNCH_SPEED_MIN = 9;
const LAUNCH_SPEED_MAX = 16;

const PANEL_OPEN_DURATION_MS = 650;
const PANEL_CLOSE_DURATION_MS = 260;
const PANEL_SWAP_OPEN_DELAY_MS = 120;
const PANEL_NAVIGATING_WATCHDOG_MS = 3000;
const PANEL_MAX_WIDTH = 760;
const PANEL_MAX_HEIGHT = 640;
const PANEL_RADIUS = 32;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getDocRect(selector: string): DOMRect | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return new DOMRect(r.left + window.scrollX, r.top + window.scrollY, r.width, r.height);
}

function regularPolygonVertices(sides: number, radius: number, rotationOffset = -Math.PI / 2) {
  const verts: Matter.Vector[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = rotationOffset + (i / sides) * Math.PI * 2;
    verts.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  }
  return verts;
}

// Writes absolute coordinates every frame instead of using a transform: Chrome
// ignores transforms on <clipPath> children when the clip is applied to an HTML
// element through CSS `clip-path: url(#id)`.
function createClipShapeElement(spec: ShapeSpec): SVGCircleElement | SVGPolygonElement {
  const ns = "http://www.w3.org/2000/svg";
  if (spec.kind === "circle" || spec.kind === "language-toggle") {
    const el = document.createElementNS(ns, "circle");
    el.setAttribute("r", String(spec.size * KNOCKOUT_CLIP_SHRINK));
    return el;
  }
  return document.createElementNS(ns, "polygon");
}

function updateClipShapeElement(
  el: SVGCircleElement | SVGPolygonElement,
  spec: ShapeSpec,
  cx: number,
  cy: number,
  angle: number,
  originX: number,
  originY: number,
) {
  const x = cx - originX;
  const y = cy - originY;
  if (el instanceof SVGCircleElement) {
    el.setAttribute("cx", x.toFixed(1));
    el.setAttribute("cy", y.toFixed(1));
    return;
  }
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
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
  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  el.setAttribute("points", corners.map(([dx, dy]) => rotate(dx, dy)).join(" "));
}

function createShapeBody(spec: ShapeSpec, x: number, y: number): Matter.Body {
  const common = {
    restitution: ELASTIC_RESTITUTION,
    friction: ELASTIC_FRICTION,
    frictionAir: ELASTIC_FRICTION_AIR,
    frictionStatic: 0,
    angle: spec.rotation ?? 0,
  };
  if (spec.kind === "circle" || spec.kind === "language-toggle") {
    return Bodies.circle(x, y, spec.size, common);
  }
  if (spec.kind === "switch" || spec.kind === "rect") {
    return Bodies.rectangle(x, y, spec.size * 2, (spec.size2 ?? spec.size) * 2, {
      ...common,
      chamfer: { radius: Math.min(spec.size, spec.size2 ?? spec.size) * 0.35 },
    });
  }
  return Bodies.fromVertices(x, y, [regularPolygonVertices(3, spec.size)], common, true);
}

function createShapeElement(spec: ShapeSpec): SVGGraphicsElement {
  const ns = "http://www.w3.org/2000/svg";
  if (spec.kind === "circle") {
    const el = document.createElementNS(ns, "circle");
    el.setAttribute("r", String(spec.size));
    el.setAttribute("fill", spec.color);
    return el;
  }
  if (spec.kind === "rect") {
    const el = document.createElementNS(ns, "rect");
    const w = spec.size * 2;
    const h = (spec.size2 ?? spec.size) * 2;
    el.setAttribute("x", String(-spec.size));
    el.setAttribute("y", String(-(spec.size2 ?? spec.size)));
    el.setAttribute("width", String(w));
    el.setAttribute("height", String(h));
    el.setAttribute("rx", String(Math.min(spec.size, spec.size2 ?? spec.size) * 0.35));
    el.setAttribute("fill", spec.color);
    return el;
  }
  const el = document.createElementNS(ns, "polygon");
  const points = regularPolygonVertices(3, spec.size)
    .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
    .join(" ");
  el.setAttribute("points", points);
  el.setAttribute("fill", spec.color);
  return el;
}

function isClickableSpec(spec: ShapeSpec): boolean {
  return Boolean(spec.pageId) || Boolean(spec.hasClickAction);
}

function createLabelElement(spec: ShapeSpec): SVGGElement | null {
  if (!spec.label) return null;
  const ns = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(ns, "g") as SVGGElement;
  g.setAttribute("aria-hidden", "true");
  g.style.opacity = "0";
  g.style.transition = `opacity ${LABEL_HIDE_MS}ms ease`;
  const text = document.createElementNS(ns, "text");
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("dominant-baseline", "central");
  text.setAttribute("font-family", "var(--font-display)");
  text.setAttribute("font-weight", "600");
  text.setAttribute("font-size", String(Math.max(13, spec.size * 0.2)));
  text.setAttribute("fill", "#ffffff");
  text.setAttribute("stroke", "var(--color-ink)");
  text.setAttribute("stroke-width", "3");
  text.setAttribute("stroke-linejoin", "round");
  text.setAttribute("paint-order", "stroke");
  text.textContent = spec.label;
  g.appendChild(text);
  return g;
}

interface FloatingShapesProps {
  onOpenPanel?: (pageId: string, accentColor: string) => void;
  onClosePanel?: () => void;
  onToggleLanguage?: (lang: Lang) => void;
  onMeasurePanel?: (pageId: string) => { width: number; height: number } | null;
}

/** The Matter.js shape playground drawn into one SVG over the page. Owns the
 * physics world, the night-mode and language easter-egg shapes, and the
 * shape-to-panel expand/shrink animation. */
export function FloatingShapes({ onOpenPanel, onClosePanel, onToggleLanguage, onMeasurePanel }: FloatingShapesProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const knockoutCopyRef = useRef<HTMLHeadingElement>(null);
  const onOpenPanelRef = useRef(onOpenPanel);
  const onClosePanelRef = useRef(onClosePanel);
  const onToggleLanguageRef = useRef(onToggleLanguage);
  const onMeasurePanelRef = useRef(onMeasurePanel);
  useEffect(() => {
    onOpenPanelRef.current = onOpenPanel;
    onClosePanelRef.current = onClosePanel;
    onToggleLanguageRef.current = onToggleLanguage;
    onMeasurePanelRef.current = onMeasurePanel;
  }, [onOpenPanel, onClosePanel, onToggleLanguage, onMeasurePanel]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let cancelled = false;

    const setViewport = () => {
      const height = Math.max(document.documentElement.scrollHeight, window.innerHeight);
      svg.setAttribute("width", String(window.innerWidth));
      svg.setAttribute("height", String(height));
      svg.setAttribute("viewBox", `0 0 ${window.innerWidth} ${height}`);
      svg.style.height = `${height}px`;
    };
    setViewport();

    const engine = Engine.create({ gravity: { x: 0, y: 0 } });
    let gravityEngaged = false;

    let topWall: Matter.Body | null = null;
    let leftWall: Matter.Body | null = null;
    let rightWall: Matter.Body | null = null;
    let floorWall: Matter.Body | null = null;

    function buildWalls() {
      const existing = [topWall, leftWall, rightWall, floorWall].filter((b): b is Matter.Body => b !== null);
      if (existing.length) Composite.remove(engine.world, existing);

      const plate = getDocRect(PLATE_SELECTOR);
      if (!plate) {
        topWall = leftWall = rightWall = floorWall = null;
        return;
      }
      const t = WALL_THICKNESS;
      const cx = plate.left + plate.width / 2;
      const wallOpts = { isStatic: true, restitution: 1, friction: 0 };
      topWall = Bodies.rectangle(cx, plate.top - t / 2, plate.width + t * 2, t, wallOpts);
      leftWall = Bodies.rectangle(plate.left - t / 2, plate.top + plate.height / 2, t, plate.height + t * 2, wallOpts);
      rightWall = Bodies.rectangle(
        plate.right + t / 2,
        plate.top + plate.height / 2,
        t,
        plate.height + t * 2,
        wallOpts,
      );
      floorWall = Bodies.rectangle(cx, plate.bottom + t / 2, plate.width + t * 2, t, wallOpts);
      Composite.add(engine.world, [topWall, leftWall, rightWall, floorWall]);
      snapFloorToTarget();
    }

    function floorTargetBottom(): number {
      const plate = getDocRect(PLATE_SELECTOR);
      const plateBottom = plate ? plate.bottom : window.scrollY + window.innerHeight;
      return Math.min(window.scrollY + window.innerHeight - FLOOR_MARGIN, plateBottom);
    }

    function snapFloorToTarget() {
      if (!floorWall) return;
      Body.setPosition(floorWall, { x: floorWall.position.x, y: floorTargetBottom() + WALL_THICKNESS / 2 });
    }

    function updateFloor() {
      if (!floorWall) return;
      const targetY = floorTargetBottom() + WALL_THICKNESS / 2;
      const dy = targetY - floorWall.position.y;
      const clamped = Math.max(-MAX_FLOOR_STEP, Math.min(MAX_FLOOR_STEP, dy));
      if (clamped !== 0) Body.setPosition(floorWall, { x: floorWall.position.x, y: floorWall.position.y + clamped });
    }

    buildWalls();

    const handleResize = () => {
      setViewport();
      buildWalls();
      layoutKnockoutCopy();
    };
    window.addEventListener("resize", handleResize);

    const plateRect = getDocRect(PLATE_SELECTOR);
    const shapes = generateShapes(window.innerWidth, window.innerHeight);
    const ns = "http://www.w3.org/2000/svg";

    const defs = document.createElementNS(ns, "defs");
    svg.appendChild(defs);

    const shapeLayer = document.createElementNS(ns, "g");
    svg.appendChild(shapeLayer);

    const labelLayer = document.createElementNS(ns, "g");
    svg.appendChild(labelLayer);

    const bodies: Matter.Body[] = [];
    const elements: SVGGElement[] = [];
    const specs: ShapeSpec[] = [];
    const labelElements: (SVGGElement | null)[] = [];
    const landedLabelIndices = new Set<number>();
    let autoExpandTimer: ReturnType<typeof setTimeout> | null = null;

    let nightMode = document.documentElement.dataset.theme === "dark";
    let lightSwitch: { toggleGroup: SVGGElement; toggleShape: SVGPolygonElement } | null = null;

    function updateSwitchVisual() {
      if (!lightSwitch) return;
      const { toggleGroup, toggleShape } = lightSwitch;
      toggleGroup.setAttribute("transform", nightMode ? "scale(1,-1)" : "scale(1,1)");
      toggleShape.setAttribute("fill", nightMode ? "#4c4a63" : "#fbbf24");
    }

    function toggleNightMode() {
      nightMode = !nightMode;
      if (nightMode) {
        document.documentElement.setAttribute("data-theme", "dark");
      } else {
        document.documentElement.removeAttribute("data-theme");
      }
      try {
        localStorage.setItem("ditto-night-mode", String(nightMode));
      } catch {
        // Storage can be blocked (private mode); the setting still applies for this visit.
      }
      updateSwitchVisual();
    }

    let currentLang: Lang = (() => {
      try {
        return localStorage.getItem("ditto-lang") === "fr" ? "fr" : "en";
      } catch {
        return "en";
      }
    })();
    let languageToggle: { textEl: SVGTextElement } | null = null;

    function updateLanguageVisual() {
      if (!languageToggle) return;
      languageToggle.textEl.textContent = currentLang.toUpperCase();
    }

    function pageLabelKeyFor(
      pageId: string,
    ): "journeyLabel" | "projectsLabel" | "contactLabel" | "artworksLabel" | null {
      if (pageId === "journey") return "journeyLabel";
      if (pageId === "projects") return "projectsLabel";
      if (pageId === "contact") return "contactLabel";
      if (pageId === "artworks") return "artworksLabel";
      return null;
    }

    function toggleLanguage() {
      currentLang = currentLang === "en" ? "fr" : "en";
      try {
        localStorage.setItem("ditto-lang", currentLang);
      } catch {
        // Storage can be blocked (private mode); the setting still applies for this visit.
      }
      updateLanguageVisual();
      for (let i = 0; i < specs.length; i++) {
        const key = specs[i].pageId ? pageLabelKeyFor(specs[i].pageId!) : null;
        if (!key) continue;
        const textEl = labelElements[i]?.querySelector("text");
        if (textEl) textEl.textContent = STRINGS[currentLang][key];
      }
      onToggleLanguageRef.current?.(currentLang);
    }

    function spawnLabelFor(spec: ShapeSpec) {
      const label = createLabelElement(spec);
      if (label) {
        const key = spec.pageId ? pageLabelKeyFor(spec.pageId) : null;
        if (key) {
          const textEl = label.querySelector("text");
          if (textEl) textEl.textContent = STRINGS[currentLang][key];
        }
        labelLayer.appendChild(label);
      }
      labelElements.push(label);
    }

    function spawnShape(spec: ShapeSpec, x: number, y: number, vx: number, vy: number) {
      const body = createShapeBody(spec, x, y);
      Body.setVelocity(body, { x: vx, y: vy });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.04);
      bodies.push(body);
      specs.push(spec);
      Composite.add(engine.world, body);

      spawnLabelFor(spec);

      const g = document.createElementNS(ns, "g") as SVGGElement;
      g.style.transition = "filter 0.15s ease";
      g.appendChild(createShapeElement(spec));
      shapeLayer.appendChild(g);
      elements.push(g);
    }

    function spawnLightSwitch(spec: ShapeSpec, x: number, y: number, vx: number, vy: number) {
      const body = createShapeBody(spec, x, y);
      Body.setVelocity(body, { x: vx, y: vy });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.04);
      bodies.push(body);
      specs.push(spec);
      spawnLabelFor(spec);
      Composite.add(engine.world, body);

      const hw = spec.size;
      const hh = spec.size2 ?? spec.size;
      const line = "var(--color-ink)";
      const strokeWidth = Math.max(1.5, hw * 0.09);

      const g = document.createElementNS(ns, "g") as SVGGElement;
      g.style.transition = "filter 0.15s ease";

      const plate = document.createElementNS(ns, "rect");
      plate.setAttribute("x", String(-hw));
      plate.setAttribute("y", String(-hh));
      plate.setAttribute("width", String(hw * 2));
      plate.setAttribute("height", String(hh * 2));
      plate.setAttribute("rx", String(hw * 0.22));
      plate.setAttribute("fill", spec.color);
      plate.setAttribute("stroke", line);
      plate.setAttribute("stroke-width", String(strokeWidth));
      g.appendChild(plate);

      const screwR = hw * 0.16;
      for (const screwY of [-hh * 0.72, hh * 0.72]) {
        const screw = document.createElementNS(ns, "circle");
        screw.setAttribute("cy", String(screwY));
        screw.setAttribute("r", String(screwR));
        screw.setAttribute("fill", spec.color);
        screw.setAttribute("stroke", line);
        screw.setAttribute("stroke-width", String(strokeWidth * 0.6));
        g.appendChild(screw);

        const slot = document.createElementNS(ns, "path");
        slot.setAttribute(
          "d",
          `M 0 ${(screwY - screwR * 0.55).toFixed(2)} V ${(screwY + screwR * 0.55).toFixed(2)} M ${(-screwR * 0.55).toFixed(2)} ${screwY} H ${(screwR * 0.55).toFixed(2)}`,
        );
        slot.setAttribute("stroke", line);
        slot.setAttribute("stroke-width", String(strokeWidth * 0.5));
        g.appendChild(slot);
      }

      const toggleGroup = document.createElementNS(ns, "g") as SVGGElement;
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
      const toggleShape = document.createElementNS(ns, "polygon") as SVGPolygonElement;
      toggleShape.setAttribute("points", points.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(" "));
      toggleShape.setAttribute("stroke", line);
      toggleShape.setAttribute("stroke-width", String(strokeWidth * 0.8));
      toggleShape.setAttribute("stroke-linejoin", "round");
      toggleGroup.appendChild(toggleShape);
      g.appendChild(toggleGroup);

      shapeLayer.appendChild(g);
      elements.push(g);

      lightSwitch = { toggleGroup, toggleShape };
      updateSwitchVisual();
    }

    function spawnLanguageToggle(spec: ShapeSpec, x: number, y: number, vx: number, vy: number) {
      const body = createShapeBody(spec, x, y);
      Body.setVelocity(body, { x: vx, y: vy });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.04);
      bodies.push(body);
      specs.push(spec);
      spawnLabelFor(spec);
      Composite.add(engine.world, body);

      const r = spec.size;
      const line = "var(--color-ink)";
      const strokeWidth = Math.max(1.3, r * 0.08);

      const g = document.createElementNS(ns, "g") as SVGGElement;
      g.style.transition = "filter 0.15s ease";

      const globeEl = document.createElementNS(ns, "circle");
      globeEl.setAttribute("r", String(r));
      globeEl.setAttribute("fill", spec.color);
      globeEl.setAttribute("stroke", line);
      globeEl.setAttribute("stroke-width", String(strokeWidth));
      g.appendChild(globeEl);

      const meridian = document.createElementNS(ns, "ellipse");
      meridian.setAttribute("rx", String(r * 0.42));
      meridian.setAttribute("ry", String(r));
      meridian.setAttribute("fill", "none");
      meridian.setAttribute("stroke", line);
      meridian.setAttribute("stroke-width", String(strokeWidth * 0.7));
      g.appendChild(meridian);

      const equator = document.createElementNS(ns, "line");
      equator.setAttribute("x1", String(-r));
      equator.setAttribute("y1", "0");
      equator.setAttribute("x2", String(r));
      equator.setAttribute("y2", "0");
      equator.setAttribute("stroke", line);
      equator.setAttribute("stroke-width", String(strokeWidth * 0.7));
      g.appendChild(equator);

      const textEl = document.createElementNS(ns, "text") as SVGTextElement;
      textEl.setAttribute("text-anchor", "middle");
      textEl.setAttribute("dominant-baseline", "central");
      textEl.setAttribute("font-family", "var(--font-display)");
      textEl.setAttribute("font-weight", "700");
      textEl.setAttribute("font-size", String(r * 0.42));
      textEl.setAttribute("fill", "#ffffff");
      textEl.setAttribute("stroke", line);
      textEl.setAttribute("stroke-width", "2.2");
      textEl.setAttribute("paint-order", "stroke");
      g.appendChild(textEl);

      shapeLayer.appendChild(g);
      elements.push(g);

      languageToggle = { textEl };
      updateLanguageVisual();
    }

    shapes.forEach((spec, i) => {
      const cx = plateRect ? plateRect.left + plateRect.width / 2 : window.innerWidth / 2;
      const cy = plateRect ? plateRect.top + window.innerHeight / 2 : window.innerHeight / 2;
      const spreadX = plateRect ? plateRect.width * 0.3 : 200;
      const spreadY = window.innerHeight * 0.3;
      const angle = (i / shapes.length) * Math.PI * 2;
      const x = cx + Math.cos(angle) * spreadX * (0.5 + 0.5 * Math.random());
      const y = cy + Math.sin(angle) * spreadY * (0.5 + 0.5 * Math.random());
      const dir = Math.random() * Math.PI * 2;
      const speed = spec.sizeTier === "small" ? SPAWN_SPEED_SMALL : SPAWN_SPEED_BIG;
      const vx = Math.cos(dir) * speed;
      const vy = Math.sin(dir) * speed;
      if (spec.kind === "switch") {
        spawnLightSwitch(spec, x, y, vx, vy);
      } else if (spec.kind === "language-toggle") {
        spawnLanguageToggle(spec, x, y, vx, vy);
      } else {
        spawnShape(spec, x, y, vx, vy);
      }
    });

    const knockoutSource = document.querySelector<HTMLElement>(KNOCKOUT_SELECTOR);
    const knockoutCopy = knockoutCopyRef.current;
    let knockoutOriginX = 0;
    let knockoutOriginY = 0;
    let knockoutClipShapeEls: (SVGCircleElement | SVGPolygonElement)[] = [];

    function layoutKnockoutCopy() {
      if (!knockoutSource || !knockoutCopy) return;
      const rect = knockoutSource.getBoundingClientRect();
      knockoutOriginX = rect.left + window.scrollX;
      knockoutOriginY = rect.top + window.scrollY;
      knockoutCopy.style.left = `${knockoutOriginX}px`;
      knockoutCopy.style.top = `${knockoutOriginY}px`;
      knockoutCopy.style.width = `${rect.width}px`;
    }

    if (knockoutSource && knockoutCopy) {
      const clipPathEl = document.createElementNS(ns, "clipPath");
      clipPathEl.setAttribute("id", "shape-knockout-clip");
      knockoutClipShapeEls = specs.map((spec) => {
        const el = createClipShapeElement(spec);
        clipPathEl.appendChild(el);
        return el;
      });
      defs.appendChild(clipPathEl);
      knockoutCopy.style.clipPath = "url(#shape-knockout-clip)";
      layoutKnockoutCopy();
      document.fonts.ready.then(() => {
        if (!cancelled) layoutKnockoutCopy();
      });
    }

    function handleFloorCollision(event: Matter.IEventCollision<Matter.Engine>) {
      if (!gravityEngaged) return;
      const notGround: (Matter.Body | null)[] = [cursorBody, topWall, leftWall, rightWall];
      for (const pair of event.pairs) {
        if (notGround.includes(pair.bodyA) || notGround.includes(pair.bodyB)) continue;
        for (const candidate of [pair.bodyA, pair.bodyB]) {
          const index = bodies.indexOf(candidate);
          if (index < 0 || !labelElements[index] || landedLabelIndices.has(index)) continue;
          landedLabelIndices.add(index);
          const label = labelElements[index]!;
          label.style.transitionDuration = `${LABEL_REVEAL_MS}ms`;
          label.style.opacity = "1";
        }
      }
    }
    Events.on(engine, "collisionStart", handleFloorCollision);

    const pageShapeIndices = specs.reduce<number[]>((acc, s, i) => {
      if (s.pageId) acc.push(i);
      return acc;
    }, []);
    const maxPageIndex = pageShapeIndices.length;
    let pageIndex = 0;
    let panelNavigating = false;
    let panelNavigatingWatchdog: ReturnType<typeof setTimeout> | null = null;
    function setPanelNavigating(value: boolean) {
      panelNavigating = value;
      if (panelNavigatingWatchdog !== null) {
        clearTimeout(panelNavigatingWatchdog);
        panelNavigatingWatchdog = null;
      }
      if (value) {
        panelNavigatingWatchdog = setTimeout(() => {
          panelNavigatingWatchdog = null;
          panelNavigating = false;
        }, PANEL_NAVIGATING_WATCHDOG_MS);
      }
    }
    let swapOpenTimer: ReturnType<typeof setTimeout> | null = null;

    const journeyIndex = specs.findIndex((s) => s.pageId === "journey");
    let journeyAutoOpened = false;
    function handleJourneyAutoOpen(event: Matter.IEventCollision<Matter.Engine>) {
      if (!gravityEngaged || journeyAutoOpened || journeyIndex < 0) return;
      if (autoExpandTimer) return; // already retrying on an earlier tick's schedule
      const index = journeyIndex;
      const body = bodies[index];
      for (const pair of event.pairs) {
        if (pair.bodyA !== body && pair.bodyB !== body) continue;
        const other = pair.bodyA === body ? pair.bodyB : pair.bodyA;
        if (other === cursorBody) continue;
        autoExpandTimer = setTimeout(() => {
          autoExpandTimer = null;
          if (gravityEngaged && !panelState && !transitioning && !panelNavigating) {
            journeyAutoOpened = true;
            pageIndex = 1;
            setPanelNavigating(true);
            const started = beginExpand(index, () => {
              setPanelNavigating(false);
            });
            if (!started) {
              setPanelNavigating(false);
              journeyAutoOpened = false;
            }
          }
        }, AUTO_EXPAND_DELAY_MS);
        return;
      }
    }
    Events.on(engine, "collisionActive", handleJourneyAutoOpen);
    Events.on(engine, "collisionStart", handleJourneyAutoOpen);

    // The cursor is a heavy body driven to the pointer each frame, so it shoves
    // shapes with realistic velocity. It becomes a sensor once gravity settles them,
    // so a click can land on a resting shape without knocking it away.
    const cursorBody = Bodies.circle(-9999, -9999, CURSOR_RADIUS, {
      restitution: 1,
      friction: 0,
      frictionAir: 0,
      inertia: Infinity, // don't let collisions spin the paddle
      mass: CURSOR_MASS,
    });
    Composite.add(engine.world, cursorBody);

    let hoveredIndex = -1;
    let manualGravityOverride: boolean | null = null;
    function setGravityMode(enabled: boolean) {
      if (enabled === gravityEngaged) return;
      gravityEngaged = enabled;
      engine.gravity.y = enabled ? GRAVITY_Y : 0;
      Body.set(cursorBody, { isSensor: enabled });
      const restitution = enabled ? SETTLE_RESTITUTION : ELASTIC_RESTITUTION;
      const friction = enabled ? SETTLE_FRICTION : ELASTIC_FRICTION;
      const frictionAir = enabled ? SETTLE_FRICTION_AIR : ELASTIC_FRICTION_AIR;
      for (const body of bodies) {
        Body.set(body, { restitution, friction, frictionAir });
      }
      if (!enabled && hoveredIndex >= 0) {
        elements[hoveredIndex].style.filter = "";
        hoveredIndex = -1;
      }
      if (!enabled) {
        for (let i = 0; i < labelElements.length; i++) {
          const label = labelElements[i];
          if (!label) continue;
          label.style.transitionDuration = `${LABEL_HIDE_MS}ms`;
          label.style.opacity = "0";
        }
        landedLabelIndices.clear();
        journeyAutoOpened = false;
        if (autoExpandTimer) {
          clearTimeout(autoExpandTimer);
          autoExpandTimer = null;
        }
      }
    }

    let lastClientX = -9999;
    let lastClientY = -9999;
    let hasMouse = false;
    let lastCommandedX = -9999;
    let lastCommandedY = -9999;
    function handlePointerMove(e: PointerEvent) {
      if (!hasMouse) {
        lastCommandedX = e.clientX + window.scrollX;
        lastCommandedY = e.clientY + window.scrollY;
      }
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      hasMouse = true;
    }
    document.addEventListener("pointermove", handlePointerMove);

    function launchShapesUpward() {
      for (const body of bodies) {
        const speed = LAUNCH_SPEED_MIN + Math.random() * (LAUNCH_SPEED_MAX - LAUNCH_SPEED_MIN);
        const sideways = (Math.random() - 0.5) * 8;
        Body.setVelocity(body, { x: sideways, y: -speed });
        Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.12);
      }
    }

    interface PanelState {
      index: number;
      spec: ShapeSpec;
      rectEl: SVGRectElement;
      originX: number;
      originY: number;
      originHw: number;
      originHh: number;
      hw: number;
      hh: number;
      x: number;
      y: number;
    }
    let panelState: PanelState | null = null;
    const activePanelAnimFrames = new Set<number>();

    function halfExtentsOf(spec: ShapeSpec): { hw: number; hh: number } {
      if (spec.kind === "rect") return { hw: spec.size, hh: spec.size2 ?? spec.size };
      return { hw: spec.size, hh: spec.size };
    }

    function replaceBodyAt(index: number, next: Matter.Body) {
      Composite.remove(engine.world, bodies[index]);
      bodies[index] = next;
      Composite.add(engine.world, next);
    }

    function animatePanelTo(
      ps: PanelState,
      toHw: number,
      toHh: number,
      toX: number,
      toY: number,
      durationMs: number,
      onDone?: () => void,
    ) {
      const body = bodies[ps.index];
      const fromHw = ps.hw;
      const fromHh = ps.hh;
      const fromX = ps.x;
      const fromY = ps.y;
      const startTime = performance.now();
      let prevHw = fromHw;
      let prevHh = fromHh;
      let frame: number;
      const step = (now: number) => {
        activePanelAnimFrames.delete(frame);
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = easeInOutCubic(t);
        const hw = fromHw + (toHw - fromHw) * eased;
        const hh = fromHh + (toHh - fromHh) * eased;
        const x = fromX + (toX - fromX) * eased;
        const y = fromY + (toY - fromY) * eased;

        const scaleX = hw / prevHw;
        const scaleY = hh / prevHh;
        if (scaleX !== 1 || scaleY !== 1) Body.scale(body, scaleX, scaleY);
        Body.setPosition(body, { x, y });
        prevHw = hw;
        prevHh = hh;

        ps.hw = hw;
        ps.hh = hh;
        ps.x = x;
        ps.y = y;
        ps.rectEl.setAttribute("width", String(hw * 2));
        ps.rectEl.setAttribute("height", String(hh * 2));
        ps.rectEl.setAttribute("x", String(-hw));
        ps.rectEl.setAttribute("y", String(-hh));
        ps.rectEl.setAttribute("rx", String(Math.min(hw, hh, PANEL_RADIUS)));

        if (t < 1) {
          frame = requestAnimationFrame(step);
          activePanelAnimFrames.add(frame);
        } else {
          onDone?.();
        }
      };
      frame = requestAnimationFrame(step);
      activePanelAnimFrames.add(frame);
    }

    function beginExpand(index: number, onDone?: () => void): boolean {
      if (panelState || transitioning) return false;
      const spec = specs[index];
      if (!spec.pageId) return false;
      if (autoExpandTimer) {
        clearTimeout(autoExpandTimer);
        autoExpandTimer = null;
      }
      if (hoveredIndex === index) {
        elements[index].style.filter = "";
        hoveredIndex = -1;
      }

      const body = bodies[index];
      const { hw, hh } = halfExtentsOf(spec);
      const x = body.position.x;
      const y = body.position.y;

      const rectBody = Bodies.rectangle(x, y, hw * 2, hh * 2, { isStatic: true, restitution: 0, friction: 0 });
      replaceBodyAt(index, rectBody);

      const rectEl = document.createElementNS(ns, "rect") as SVGRectElement;
      rectEl.setAttribute("width", String(hw * 2));
      rectEl.setAttribute("height", String(hh * 2));
      rectEl.setAttribute("x", String(-hw));
      rectEl.setAttribute("y", String(-hh));
      rectEl.setAttribute("rx", String(Math.min(hw, hh, PANEL_RADIUS)));
      rectEl.setAttribute("fill", spec.color);
      rectEl.style.transition = `fill ${PANEL_OPEN_DURATION_MS}ms ease`;
      elements[index].replaceChildren(rectEl);
      // Force a style flush so the fill transition below starts from spec.color
      // instead of collapsing straight to the end value on a brand-new element.
      void rectEl.getBoundingClientRect();
      rectEl.style.fill = panelBackgroundTint(spec.color);
      if (labelElements[index]) {
        labelElements[index]!.style.transitionDuration = `${LABEL_HIDE_MS}ms`;
        labelElements[index]!.style.opacity = "0";
      }

      const ps: PanelState = { index, spec, rectEl, originX: x, originY: y, originHw: hw, originHh: hh, hw, hh, x, y };
      panelState = ps;

      const measured = onMeasurePanelRef.current?.(spec.pageId!);
      const targetHw =
        measured && measured.width > 0 ? measured.width / 2 : Math.min(window.innerWidth * 0.43, PANEL_MAX_WIDTH / 2);
      const targetHh =
        measured && measured.height > 0
          ? measured.height / 2
          : Math.min(window.innerHeight * 0.39, PANEL_MAX_HEIGHT / 2);
      const targetX = window.scrollX + window.innerWidth / 2;
      const targetY = window.scrollY + window.innerHeight / 2;

      animatePanelTo(ps, targetHw, targetHh, targetX, targetY, PANEL_OPEN_DURATION_MS, () => {
        rectEl.style.opacity = "0";
        onOpenPanelRef.current?.(spec.pageId!, spec.color);
        onDone?.();
      });
      return true;
    }

    function beginShrink(onDone?: () => void) {
      const ps = panelState;
      if (!ps) return;
      panelState = null;
      ps.rectEl.style.opacity = "1";
      ps.rectEl.removeAttribute("stroke");
      ps.rectEl.style.transition = `fill ${PANEL_CLOSE_DURATION_MS}ms ease`;
      void ps.rectEl.getBoundingClientRect();
      ps.rectEl.style.fill = ps.spec.color;
      onClosePanelRef.current?.();

      animatePanelTo(ps, ps.originHw, ps.originHh, ps.originX, ps.originY, PANEL_CLOSE_DURATION_MS, () => {
        const restored = createShapeBody(ps.spec, ps.x, ps.y);
        replaceBodyAt(ps.index, restored);
        elements[ps.index].replaceChildren(createShapeElement(ps.spec));
        if (gravityEngaged && labelElements[ps.index]) {
          labelElements[ps.index]!.style.transitionDuration = `${LABEL_HIDE_MS}ms`;
          labelElements[ps.index]!.style.opacity = "1";
        }
        onDone?.();
      });
    }

    function swapPanelTo(shapeIndex: number) {
      setPanelNavigating(true);
      if (panelState) {
        beginShrink();
        swapOpenTimer = setTimeout(() => {
          swapOpenTimer = null;
          const started = beginExpand(shapeIndex, () => {
            setPanelNavigating(false);
          });
          if (!started) setPanelNavigating(false); // never leave the lock stuck on
        }, PANEL_SWAP_OPEN_DELAY_MS);
      } else {
        const started = beginExpand(shapeIndex, () => {
          setPanelNavigating(false);
        });
        if (!started) setPanelNavigating(false);
      }
    }

    function handlePointerDown(e: PointerEvent) {
      if (transitioning || panelNavigating) return;
      if (panelState) {
        const target = e.target as Element | null;
        if (target?.closest("[data-panel-overlay]")) return; // a click inside the content itself
        const openIndex = panelState.index;
        const docX = e.clientX + window.scrollX;
        const docY = e.clientY + window.scrollY;
        const hits = Query.point(bodies, { x: docX, y: docY });
        const hitIndex = hits.length > 0 ? bodies.indexOf(hits[0]) : -1;
        const hitSpec = hitIndex >= 0 ? specs[hitIndex] : null;
        if (hitSpec?.pageId && hitIndex !== openIndex) {
          const nav = pageShapeIndices.indexOf(hitIndex) + 1;
          if (nav > 0) pageIndex = nav;
          swapPanelTo(hitIndex);
        } else {
          setPanelNavigating(true);
          beginShrink(() => {
            setPanelNavigating(false);
          });
        }
        return;
      }
      if (!gravityEngaged) return; // only clickable once settled, same as hover
      const docX = e.clientX + window.scrollX;
      const docY = e.clientY + window.scrollY;
      const hits = Query.point(bodies, { x: docX, y: docY });
      const hitIndex = hits.length > 0 ? bodies.indexOf(hits[0]) : -1;
      if (hitIndex < 0) return;
      const hitSpec = specs[hitIndex];
      if (hitSpec.pageId) {
        const nav = pageShapeIndices.indexOf(hitIndex) + 1;
        if (nav > 0) pageIndex = nav;
        setPanelNavigating(true);
        const started = beginExpand(hitIndex, () => {
          setPanelNavigating(false);
        });
        if (!started) setPanelNavigating(false);
      } else if (hitSpec.kind === "switch") {
        toggleNightMode();
      } else if (hitSpec.kind === "language-toggle") {
        toggleLanguage();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);

    let atTop = window.scrollY < window.innerHeight / 2;
    let transitioning = false;
    let scrollAnimFrame: number | null = null;
    let cooldownTimer: ReturnType<typeof setTimeout> | null = null;

    function animateScrollTo(targetY: number, onDone?: () => void) {
      transitioning = true;
      const startY = window.scrollY;
      const distance = targetY - startY;
      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / SNAP_DURATION_MS);
        window.scrollTo(0, startY + distance * easeInOutCubic(t));
        if (t < 1) {
          scrollAnimFrame = requestAnimationFrame(step);
        } else {
          scrollAnimFrame = null;
          onDone?.();
          cooldownTimer = setTimeout(() => {
            transitioning = false;
            cooldownTimer = null;
          }, SNAP_COOLDOWN_MS);
        }
      };
      scrollAnimFrame = requestAnimationFrame(step);
    }

    function goToPageShape(nav: number) {
      const shapeIndex = pageShapeIndices[nav - 1];
      if (shapeIndex === undefined) return;
      pageIndex = nav;
      swapPanelTo(shapeIndex);
    }

    function goToHero() {
      pageIndex = 0;
      atTop = true;
      manualGravityOverride = false;
      if (panelState) {
        setPanelNavigating(true);
        beginShrink(() => {
          setPanelNavigating(false);
        });
      } else {
        onClosePanelRef.current?.();
      }
      launchShapesUpward();
      animateScrollTo(0, () => {
        manualGravityOverride = null;
      });
    }

    function handleWheel(e: WheelEvent) {
      const panelEl = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-panel-overlay]");
      if (panelEl) {
        // Scroll the panel ourselves: native scrolling would chain the leftover
        // delta to the page once the panel hits an edge, moving window.scrollY
        // without this handler seeing it.
        e.preventDefault();
        const max = panelEl.scrollHeight - panelEl.clientHeight;
        panelEl.scrollTop = Math.min(max, Math.max(0, panelEl.scrollTop + e.deltaY));
        return;
      }
      e.preventDefault();
      if (transitioning || panelNavigating || Math.abs(e.deltaY) < WHEEL_DEADZONE) return;
      if (e.deltaY > 0) {
        if (atTop) {
          atTop = false;
          pageIndex = 1;
          animateScrollTo(window.innerHeight);
        } else if (!panelState) {
          goToPageShape(Math.max(1, pageIndex));
        } else if (pageIndex < maxPageIndex) {
          goToPageShape(pageIndex + 1);
        }
      } else if (pageIndex > 1) {
        goToPageShape(pageIndex - 1);
      } else if (!atTop) {
        goToHero();
      }
    }
    window.addEventListener("wheel", handleWheel, { passive: false });

    const FRAME_MS = 1000 / 60;
    let frameId: number;
    function tick() {
      const shouldEngageGravity =
        manualGravityOverride ?? window.scrollY > window.innerHeight * GRAVITY_TRIGGER_FRACTION;
      setGravityMode(shouldEngageGravity);
      updateFloor();

      if (hasMouse) {
        const docMouseX = lastClientX + window.scrollX;
        const docMouseY = lastClientY + window.scrollY;

        const dx = docMouseX - lastCommandedX;
        const dy = docMouseY - lastCommandedY;
        const dist = Math.hypot(dx, dy);
        // Sub-step the cursor so a fast flick can't tunnel through a shape between frames.
        const steps = Math.min(20, Math.max(1, Math.ceil(dist / CURSOR_RADIUS)));
        const stepDelta = FRAME_MS / steps;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          Body.setVelocity(cursorBody, { x: dx / steps, y: dy / steps });
          Body.setPosition(cursorBody, { x: lastCommandedX + dx * t, y: lastCommandedY + dy * t });
          Engine.update(engine, stepDelta);
        }
        lastCommandedX = docMouseX;
        lastCommandedY = docMouseY;

        if (gravityEngaged && !panelState) {
          const hits = Query.point(bodies, { x: docMouseX, y: docMouseY });
          const hitIndex = hits.length > 0 ? bodies.indexOf(hits[0]) : -1;
          const newIndex = hitIndex >= 0 && specs[hitIndex].interactive ? hitIndex : -1;
          if (newIndex !== hoveredIndex) {
            if (hoveredIndex >= 0) elements[hoveredIndex].style.filter = "";
            if (newIndex >= 0) elements[newIndex].style.filter = HOVER_FILTER;
            hoveredIndex = newIndex;
          }
          document.body.style.cursor = hitIndex >= 0 && isClickableSpec(specs[hitIndex]) ? "pointer" : "";
        } else if (document.body.style.cursor === "pointer") {
          document.body.style.cursor = "";
        }
      } else {
        Engine.update(engine, FRAME_MS);
      }

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        const transform = `translate(${b.position.x.toFixed(2)} ${b.position.y.toFixed(2)}) rotate(${(b.angle * (180 / Math.PI)).toFixed(2)})`;
        // Position only, no rotation, so labels stay upright.
        labelElements[i]?.setAttribute("transform", `translate(${b.position.x.toFixed(2)} ${b.position.y.toFixed(2)})`);
        elements[i].setAttribute("transform", transform);
        if (knockoutClipShapeEls[i]) {
          updateClipShapeElement(
            knockoutClipShapeEls[i],
            specs[i],
            b.position.x,
            b.position.y,
            b.angle,
            knockoutOriginX,
            knockoutOriginY,
          );
        }
      }

      frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      if (scrollAnimFrame !== null) cancelAnimationFrame(scrollAnimFrame);
      if (cooldownTimer !== null) clearTimeout(cooldownTimer);
      if (autoExpandTimer !== null) clearTimeout(autoExpandTimer);
      if (swapOpenTimer !== null) clearTimeout(swapOpenTimer);
      if (panelNavigatingWatchdog !== null) clearTimeout(panelNavigatingWatchdog);
      for (const frame of activePanelAnimFrames) cancelAnimationFrame(frame);
      activePanelAnimFrames.clear();
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("wheel", handleWheel);
      Events.off(engine, "collisionStart", handleFloorCollision);
      Events.off(engine, "collisionActive", handleJourneyAutoOpen);
      Events.off(engine, "collisionStart", handleJourneyAutoOpen);
      Composite.clear(engine.world, false);
      Engine.clear(engine);
      defs.remove();
      shapeLayer.remove();
      labelLayer.remove();
      if (knockoutCopy) knockoutCopy.style.clipPath = "";
      if (document.body.style.cursor === "pointer") document.body.style.cursor = "";
    };
  }, []);

  return (
    <>
      <svg ref={svgRef} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-20 w-full" />
      <h1
        ref={knockoutCopyRef}
        aria-hidden
        style={{ clipPath: "circle(0px at 0px 0px)" }}
        className="pointer-events-none absolute z-[25] text-balance text-center font-display text-7xl font-semibold tracking-tight text-white sm:text-8xl lg:text-9xl"
      >
        William Shiao
      </h1>
    </>
  );
}
