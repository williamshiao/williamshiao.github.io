/**
 * Shape definitions for the physics playground. Kinds, sizes and colors are
 * generated per page load; this file fixes only their ranges. Small shapes
 * are decoration, big ones (`interactive`) respond to hover, and big ones
 * with a `pageId` link to a section and are always rects. All sizes scale with the viewport (see
 * computeShapeScale).
 */

import { DESTINATION_TINT, TINTS, tintVar, type Destination } from "../../lib/tints";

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

/** Decorative shapes take a random pastel token; labeled shapes take their
 * destination's (see makeShape callers). */
function randomTint(): string {
  return tintVar(TINTS[Math.floor(Math.random() * TINTS.length)]);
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
  const color = randomTint();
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

/** The destinations that get a labeled shape. HeroPhysics supplies each
 * one's localized label and URL. */
export const PAGE_IDS = Object.keys(DESTINATION_TINT) as Destination[];
export type PageId = Destination;

/** Builds the shape list for a viewport: the switch, the language globe and
 * one shape per page are always present; the decorative count scales. */
export function generateShapes(viewportWidth: number, viewportHeight: number): ShapeSpec[] {
  const scale = computeShapeScale(viewportWidth, viewportHeight);
  const decorativeSmallCount = clampCount(BASE_DECORATIVE_SMALL * scale, 1, 6);
  const decorativeBigCount = clampCount(BASE_DECORATIVE_BIG * scale, 2, 7);
  const smallCount = 2 + decorativeSmallCount;
  const bigCount = PAGE_IDS.length + decorativeBigCount;

  const small = Array.from({ length: smallCount }, (_, i) =>
    makeShape(`small-${i}`, false, "small", SMALL_SIZE, scale),
  );
  const big = Array.from({ length: bigCount }, (_, i) =>
    makeShape(`big-${i}`, true, "big", BIG_SIZE, scale, i < PAGE_IDS.length ? "rect" : undefined),
  );
  PAGE_IDS.forEach((pageId, i) => {
    if (i >= big.length) return;
    big[i].pageId = pageId;
    big[i].color = tintVar(DESTINATION_TINT[pageId]);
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
    size: Math.max(20, 24 * scale), // big enough for its 14 px code
    interactive: true,
    hasClickAction: true,
    sizeTier: "small",
  };
}
