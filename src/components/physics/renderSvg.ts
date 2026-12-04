/**
 * Draws the hero shapes in SVG and keeps a real control over each interactive
 * one: an <a> for the destinations and the globe (middle-click, new tab and
 * URL preview all work), a <button> for the light switch. The controls are
 * aria-hidden and out of the tab order because the header offers the same.
 */
import type Matter from "matter-js";
import { isInteractive, isRound, regularPolygonVertices, type PageId, type ShapeSpec } from "./bodies";

const NS = "http://www.w3.org/2000/svg";
const HOVER_FILTER = "brightness(0.85)";

// SVG text sizes come from the site's type scale (global.css), like HTML text.
const SVG_TYPE_SCALE = [14, 16, 18, 20];
export function snapToTypeScale(px: number): number {
  return SVG_TYPE_SCALE.reduce((best, step) => (Math.abs(step - px) < Math.abs(best - px) ? step : best));
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  return el;
}

/** Token colors go through style, which resolves custom properties everywhere. */
function paint(el: SVGElement, fill: string, stroke?: string, strokeWidth?: number) {
  el.style.setProperty("fill", fill);
  if (stroke) el.style.setProperty("stroke", stroke);
  if (strokeWidth) el.setAttribute("stroke-width", String(strokeWidth));
}

const points = (list: { x: number; y: number }[]) => list.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");

function createShapeElement(spec: ShapeSpec): SVGElement {
  if (spec.kind === "circle") {
    const el = svg("circle", { r: spec.size });
    paint(el, spec.color);
    return el;
  }
  if (spec.kind === "rect") {
    const hh = spec.size2 ?? spec.size;
    const el = svg("rect", {
      x: -spec.size,
      y: -hh,
      width: spec.size * 2,
      height: hh * 2,
      rx: Math.min(spec.size, hh) * 0.35,
    });
    paint(el, spec.color);
    return el;
  }
  const el = svg("polygon", { points: points(regularPolygonVertices(3, spec.size)) });
  paint(el, spec.color);
  return el;
}

const INK = "var(--color-ink)";

function createLightSwitch(spec: ShapeSpec) {
  const hw = spec.size;
  const hh = spec.size2 ?? spec.size;
  const stroke = Math.max(1.5, hw * 0.09);
  const g = svg("g");
  const plate = svg("rect", { x: -hw, y: -hh, width: hw * 2, height: hh * 2, rx: hw * 0.22 });
  paint(plate, spec.color, INK, stroke);
  g.appendChild(plate);
  const screwR = hw * 0.16;
  for (const cy of [-hh * 0.72, hh * 0.72]) {
    const screw = svg("circle", { cy, r: screwR });
    paint(screw, spec.color, INK, stroke * 0.6);
    const d = screwR * 0.55;
    const slot = svg("path", { d: `M 0 ${cy - d} V ${cy + d} M ${-d} ${cy} H ${d}` });
    paint(slot, "none", INK, stroke * 0.5);
    g.append(screw, slot);
  }
  // Drawn with the lever up; dark mode flips the group instead of redrawing it.
  const lever = svg("g");
  const shaft = hw * 0.17;
  const head = hw * 0.4;
  const top = -hh * 0.44;
  const mid = -hh * 0.06;
  const bottom = hh * 0.44;
  const shape = svg("polygon", {
    points: points([
      { x: -shaft, y: mid },
      { x: -shaft, y: top },
      { x: head, y: top + (mid - top) * 0.68 },
      { x: shaft, y: mid },
      { x: shaft, y: bottom },
      { x: -shaft, y: bottom },
    ]),
    "stroke-linejoin": "round",
  });
  paint(shape, "var(--color-pastel-sand)", INK, stroke * 0.8);
  lever.appendChild(shape);
  g.appendChild(lever);
  const update = (dark: boolean) => {
    lever.setAttribute("transform", dark ? "scale(1,-1)" : "scale(1,1)");
    shape.style.setProperty("fill", dark ? "var(--color-ink-soft)" : "var(--color-pastel-sand)");
  };
  return { g, update };
}

function createLanguageGlobe(spec: ShapeSpec, code: string): SVGGElement {
  const r = spec.size;
  const stroke = Math.max(1.3, r * 0.08);
  const g = svg("g");
  const globe = svg("circle", { r });
  paint(globe, spec.color, INK, stroke);
  const meridian = svg("ellipse", { rx: r * 0.42, ry: r });
  paint(meridian, "none", INK, stroke * 0.7);
  const equator = svg("line", { x1: -r, x2: r });
  paint(equator, "none", INK, stroke * 0.7);
  const text = svg("text", {
    "text-anchor": "middle",
    "dominant-baseline": "central",
    "font-family": "var(--font-display)",
    "font-weight": 700,
    "font-size": 14,
  });
  paint(text, INK);
  text.textContent = code;
  g.append(globe, meridian, equator, text);
  return g;
}

function createLabel(text: string, size: number): SVGTextElement {
  const el = svg("text", {
    "text-anchor": "middle",
    "dominant-baseline": "central",
    "font-family": "var(--font-display)",
    "font-weight": 600,
    "font-size": snapToTypeScale(size * 0.2),
  });
  paint(el, INK);
  el.textContent = text;
  return el;
}

export interface SceneOptions {
  svg: SVGSVGElement;
  overlayLayer: HTMLElement;
  specs: ShapeSpec[];
  pages: Record<PageId, { label: string; href: string }>;
  languageCode: string;
  otherLanguageHref: string;
  otherLanguage: string;
  onToggleTheme: () => void;
}

export interface Scene {
  render(bodies: Matter.Body[]): void;
  setTheme(dark: boolean): void;
  dispose(): void;
}

function createOverlay(spec: ShapeSpec, options: SceneOptions): HTMLElement {
  let el: HTMLAnchorElement | HTMLButtonElement;
  if (spec.action === "theme") {
    el = document.createElement("button");
    el.type = "button";
    el.addEventListener("click", options.onToggleTheme);
  } else {
    el = document.createElement("a");
    if (spec.pageId) el.href = options.pages[spec.pageId].href;
    else {
      el.href = options.otherLanguageHref;
      el.hreflang = options.otherLanguage;
    }
  }
  el.tabIndex = -1;
  el.setAttribute("aria-hidden", "true");
  el.dataset.shapeLink = spec.pageId ?? spec.action ?? "";
  const w = spec.size * 2;
  const h = (isRound(spec) ? spec.size : (spec.size2 ?? spec.size)) * 2;
  Object.assign(el.style, {
    width: `${w}px`,
    height: `${h}px`,
    marginLeft: `${-w / 2}px`,
    marginTop: `${-h / 2}px`,
    borderRadius: isRound(spec) ? "50%" : `${Math.min(w, h) * 0.175}px`,
  });
  el.className = "pointer-events-auto absolute top-0 left-0 cursor-pointer";
  return el;
}

/** Builds the SVG and overlay layers for `specs`; call render every frame. */
export function createScene(options: SceneOptions): Scene {
  const { specs, pages } = options;
  const shapeLayer = svg("g");
  const labelLayer = svg("g");
  options.svg.append(shapeLayer, labelLayer);
  let switchUpdate: ((dark: boolean) => void) | null = null;

  const groups = specs.map((spec) => {
    const g = svg("g", { "data-shape": spec.id, "data-interactive": String(isInteractive(spec)) });
    if (spec.kind === "switch") {
      const lightSwitch = createLightSwitch(spec);
      switchUpdate = lightSwitch.update;
      g.appendChild(lightSwitch.g);
    } else if (spec.kind === "language-toggle") {
      g.appendChild(createLanguageGlobe(spec, options.languageCode));
    } else {
      g.appendChild(createShapeElement(spec));
    }
    g.style.transition = "filter var(--duration-fast) var(--ease-standard)";
    shapeLayer.appendChild(g);
    return g;
  });
  const labels = specs.map((spec) => {
    if (!spec.pageId) return null;
    const label = createLabel(pages[spec.pageId].label, spec.size);
    labelLayer.appendChild(label);
    return label;
  });
  const overlays = specs.map((spec, i) => {
    if (!isInteractive(spec)) return null;
    const el = createOverlay(spec, options);
    el.addEventListener("pointerenter", () => (groups[i].style.filter = HOVER_FILTER));
    el.addEventListener("pointerleave", () => (groups[i].style.filter = ""));
    options.overlayLayer.appendChild(el);
    return el;
  });

  return {
    render(bodies) {
      bodies.forEach((body, i) => {
        const x = body.position.x.toFixed(2);
        const y = body.position.y.toFixed(2);
        const deg = ((body.angle * 180) / Math.PI).toFixed(2);
        groups[i].setAttribute("transform", `translate(${x} ${y}) rotate(${deg})`);
        // Position only, so labels stay upright.
        labels[i]?.setAttribute("transform", `translate(${x} ${y})`);
        const overlay = overlays[i];
        if (overlay) overlay.style.transform = `translate(${x}px, ${y}px) rotate(${body.angle.toFixed(4)}rad)`;
      });
    },
    setTheme(dark) {
      switchUpdate?.(dark);
    },
    dispose() {
      shapeLayer.remove();
      labelLayer.remove();
      overlays.forEach((el) => el?.remove());
    },
  };
}
