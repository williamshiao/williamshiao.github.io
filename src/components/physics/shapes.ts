/**
 * Shape definitions for the physics playground. Kinds, sizes and colors are
 * generated per page load; this file fixes only their ranges. Small shapes
 * are decoration, big ones (`interactive`) respond to hover, and big ones
 * with a `pageId` open a page and are always rects, so the expand animation
 * never has to change silhouette. All sizes scale with the viewport (see
 * computeShapeScale).
 */

export type ShapeKind = "circle" | "rect" | "triangle" | "switch" | "language-toggle";

export interface ShapeSpec {
  id: string;
  kind: ShapeKind;
  color: string;
  size: number;
  size2?: number;
  rotation?: number;
  interactive: boolean;
  pageId?: string;
  label?: string;
  sizeTier: "small" | "big";
  hasClickAction?: boolean;
}

const KIND_WEIGHTS: { kind: ShapeKind; weight: number }[] = [
  { kind: "circle", weight: 0.5 },
  { kind: "rect", weight: 0.3 },
  { kind: "triangle", weight: 0.2 },
];

function pickKind(): ShapeKind {
  const r = Math.random();
  let acc = 0;
  for (const { kind, weight } of KIND_WEIGHTS) {
    acc += weight;
    if (r <= acc) return kind;
  }
  return "circle";
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

const PALETTE_HUES = [338, 292, 262, 205, 152, 40];
const HUE_JITTER = 8;

function randomColor(): string {
  const base = PALETTE_HUES[Math.floor(Math.random() * PALETTE_HUES.length)];
  const hue = (((base + randomBetween(-HUE_JITTER, HUE_JITTER)) % 360) + 360) % 360;
  const saturation = randomBetween(55, 70);
  const lightness = randomBetween(32, 48);
  return `hsl(${hue.toFixed(0)}deg ${saturation.toFixed(0)}% ${lightness.toFixed(0)}%)`;
}

interface SizeRange {
  circle: [number, number];
  rectHalf: [number, number];
  triangle: [number, number];
}

const SMALL_SIZE: SizeRange = { circle: [26, 42], rectHalf: [24, 38], triangle: [30, 46] };
const BIG_SIZE: SizeRange = { circle: [95, 135], rectHalf: [80, 115], triangle: [100, 140] };

function scaleRange([min, max]: [number, number], scale: number): [number, number] {
  return [min * scale, max * scale];
}

function makeShape(
  id: string,
  interactive: boolean,
  sizeTier: "small" | "big",
  range: SizeRange,
  scale: number,
  forceKind?: ShapeKind,
): ShapeSpec {
  const kind = forceKind ?? pickKind();
  const color = randomColor();
  const rotation = randomBetween(-0.6, 0.6);
  if (kind === "rect") {
    const [min, max] = scaleRange(range.rectHalf, scale);
    return {
      id,
      kind,
      color,
      size: randomBetween(min, max),
      size2: randomBetween(min, max),
      rotation,
      interactive,
      sizeTier,
    };
  }
  if (kind === "triangle") {
    const [min, max] = scaleRange(range.triangle, scale);
    return { id, kind, color, size: randomBetween(min, max), rotation, interactive, sizeTier };
  }
  const [min, max] = scaleRange(range.circle, scale);
  return { id, kind, color, size: randomBetween(min, max), interactive, sizeTier };
}

const REFERENCE_WIDTH = 1920;
const REFERENCE_HEIGHT = 1080;
const MIN_SCALE = 0.45;
const MAX_SCALE = 1.6;

/** Linear scale factor from the viewport's area relative to the reference
 * viewport (square root, since area grows with the square of size). */
export function computeShapeScale(viewportWidth: number, viewportHeight: number): number {
  const areaRatio = (viewportWidth * viewportHeight) / (REFERENCE_WIDTH * REFERENCE_HEIGHT);
  const linear = Math.sqrt(areaRatio);
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, linear));
}

function clampCount(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

const BASE_DECORATIVE_SMALL = 3;
const BASE_DECORATIVE_BIG = 3;

const PAGE_SHAPES: { pageId: string; label: string }[] = [
  { pageId: "journey", label: "Journey" },
  { pageId: "projects", label: "Projects" },
  { pageId: "artworks", label: "Artworks" },
  { pageId: "contact", label: "Contact" },
];

/** Builds the shape list for a viewport: the switch, the language globe and
 * one shape per page are always present; the decorative count scales. */
export function generateShapes(viewportWidth: number, viewportHeight: number): ShapeSpec[] {
  const scale = computeShapeScale(viewportWidth, viewportHeight);
  const decorativeSmallCount = clampCount(BASE_DECORATIVE_SMALL * scale, 1, 6);
  const decorativeBigCount = clampCount(BASE_DECORATIVE_BIG * scale, 2, 7);
  const smallCount = 2 + decorativeSmallCount;
  const bigCount = PAGE_SHAPES.length + decorativeBigCount;

  const small = Array.from({ length: smallCount }, (_, i) =>
    makeShape(`small-${i}`, false, "small", SMALL_SIZE, scale),
  );
  const big = Array.from({ length: bigCount }, (_, i) =>
    makeShape(`big-${i}`, true, "big", BIG_SIZE, scale, i < PAGE_SHAPES.length ? "rect" : undefined),
  );
  PAGE_SHAPES.forEach((page, i) => {
    if (i >= big.length) return;
    big[i].pageId = page.pageId;
    big[i].label = page.label;
  });
  small[0] = makeLightSwitchShape(scale);
  small[1] = makeLanguageToggleShape(scale);
  return [...small, ...big];
}

/** The night-mode light switch. Fixed proportions so it reads as a switch;
 * the CSS-var color keeps its plate matched to the current theme. */
export function makeLightSwitchShape(scale: number): ShapeSpec {
  return {
    id: "light-switch",
    kind: "switch",
    color: "var(--color-surface)",
    size: 24 * scale,
    size2: 28 * scale,
    interactive: true,
    hasClickAction: true,
    sizeTier: "small",
  };
}

/** The language globe; FloatingShapes draws the current language code on it. */
export function makeLanguageToggleShape(scale: number): ShapeSpec {
  return {
    id: "language-toggle",
    kind: "language-toggle",
    color: "var(--color-surface)",
    size: 24 * scale,
    interactive: true,
    hasClickAction: true,
    sizeTier: "small",
  };
}
