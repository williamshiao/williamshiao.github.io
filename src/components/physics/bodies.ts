/**
 * What the hero holds and where it starts. Pure apart from createShapeBody,
 * which builds the Matter body for a spec. Sizes scale with the hero (see
 * computeShapeScale); fills come only from the pastel tokens.
 */
import Matter from "matter-js";
import { DESTINATION_TINT, TINTS, tintVar, type Destination } from "../../lib/tints";
import { between, pick, type Random } from "./seededRandom";

export type ShapeKind = "circle" | "rect" | "triangle" | "switch" | "language-toggle";
export type ShapeAction = "theme" | "language";
export type PageId = Destination;

export const PAGE_IDS = Object.keys(DESTINATION_TINT) as PageId[];

export interface ShapeSpec {
  id: string;
  kind: ShapeKind;
  color: string;
  /** Radius for round kinds and triangles; half-width for rects and the switch. */
  size: number;
  /** Half-height for rects and the switch. */
  size2?: number;
  rotation: number;
  sizeTier: "small" | "big";
  /** Labeled shapes link to a destination. */
  pageId?: PageId;
  /** The switch toggles the theme, the globe switches language. */
  action?: ShapeAction;
}

/** A box by its center, the way Matter places rectangles. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export const isInteractive = (spec: ShapeSpec) => Boolean(spec.pageId || spec.action);
export const isRound = (spec: ShapeSpec) => spec.kind === "circle" || spec.kind === "language-toggle";

const KIND_WEIGHTS: { kind: ShapeKind; weight: number }[] = [
  { kind: "circle", weight: 0.5 },
  { kind: "rect", weight: 0.3 },
  { kind: "triangle", weight: 0.2 },
];

function pickKind(random: Random): ShapeKind {
  const r = random();
  let acc = 0;
  for (const { kind, weight } of KIND_WEIGHTS) {
    acc += weight;
    if (r <= acc) return kind;
  }
  return "circle";
}

interface SizeRange {
  circle: [number, number];
  rectHalf: [number, number];
  triangle: [number, number];
}

const SMALL_SIZE: SizeRange = { circle: [26, 42], rectHalf: [24, 38], triangle: [30, 46] };
const BIG_SIZE: SizeRange = { circle: [95, 135], rectHalf: [80, 115], triangle: [100, 140] };

function makeShape(
  random: Random,
  id: string,
  sizeTier: "small" | "big",
  scale: number,
  forceKind?: ShapeKind,
): ShapeSpec {
  const range = sizeTier === "small" ? SMALL_SIZE : BIG_SIZE;
  const kind = forceKind ?? pickKind(random);
  const color = tintVar(pick(random, TINTS));
  const rotation = between(random, -0.6, 0.6);
  const sized = ([min, max]: [number, number]) => between(random, min * scale, max * scale);
  if (kind === "rect") {
    return { id, kind, color, size: sized(range.rectHalf), size2: sized(range.rectHalf), rotation, sizeTier };
  }
  if (kind === "triangle") return { id, kind, color, size: sized(range.triangle), rotation, sizeTier };
  return { id, kind, color, size: sized(range.circle), rotation: 0, sizeTier };
}

const REFERENCE_AREA = 1920 * 1080;
const MIN_SCALE = 0.45;
const MAX_SCALE = 1.6;

/** Linear scale from the hero's area relative to a 1920x1080 hero. */
export function computeShapeScale(width: number, height: number): number {
  const linear = Math.sqrt((width * height) / REFERENCE_AREA);
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, linear));
}

const BASE_DECORATIVE_SMALL = 3;
const BASE_DECORATIVE_BIG = 3;
const NARROW_WIDTH = 640;
export const MAX_SHAPES_NARROW = 10;

function clampCount(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Page shapes on a narrow hero: big enough for a 14 px label, small enough
 * that four fit in the space above and below the hero text. */
const NARROW_PAGE_HALF: [number, number] = [34, 42];

/** The switch, the globe and one shape per destination are always there;
 * decorative shapes scale with the hero. Under 640 px there are no big
 * decorative shapes and at most 10 shapes in all. */
export function generateShapes(width: number, height: number, random: Random): ShapeSpec[] {
  const scale = computeShapeScale(width, height);
  const narrow = width < NARROW_WIDTH;
  const fixed = 2 + PAGE_IDS.length;
  const big = narrow ? 0 : clampCount(BASE_DECORATIVE_BIG * scale, 2, 7);
  const small = narrow
    ? Math.min(clampCount(BASE_DECORATIVE_SMALL * scale, 1, 6), MAX_SHAPES_NARROW - fixed)
    : clampCount(BASE_DECORATIVE_SMALL * scale, 1, 6);
  const pages = PAGE_IDS.map((pageId) => {
    const shape = makeShape(random, `page-${pageId}`, "big", scale, "rect");
    if (narrow) {
      shape.size = between(random, ...NARROW_PAGE_HALF);
      shape.size2 = between(random, ...NARROW_PAGE_HALF);
    }
    return { ...shape, color: tintVar(DESTINATION_TINT[pageId]), pageId };
  });
  const decorativeBig = Array.from({ length: big }, (_, i) => makeShape(random, `big-${i}`, "big", scale));
  const decorativeSmall = Array.from({ length: small }, (_, i) => makeShape(random, `small-${i}`, "small", scale));
  return [makeLightSwitch(scale), makeLanguageGlobe(scale), ...pages, ...decorativeBig, ...decorativeSmall];
}

function makeLightSwitch(scale: number): ShapeSpec {
  return {
    id: "light-switch",
    kind: "switch",
    color: "var(--color-surface)",
    // At least 44 px across, the touch target size used across the site.
    size: Math.max(22, 24 * scale),
    size2: Math.max(26, 28 * scale),
    rotation: 0,
    sizeTier: "small",
    action: "theme",
  };
}

function makeLanguageGlobe(scale: number): ShapeSpec {
  return {
    id: "language-toggle",
    kind: "language-toggle",
    color: "var(--color-surface)",
    size: Math.max(22, 24 * scale), // 44 px across: a touch target, and room for its 14 px code
    rotation: 0,
    sizeTier: "small",
    action: "language",
  };
}

/** Radius of a circle that contains the shape at any rotation. */
export function boundingRadius(spec: ShapeSpec): number {
  if (spec.kind === "rect" || spec.kind === "switch") return Math.hypot(spec.size, spec.size2 ?? spec.size);
  return spec.size;
}

/** Half-width and half-height of the shape's box at its starting rotation. */
export function halfExtents(spec: ShapeSpec): { hw: number; hh: number } {
  if (isRound(spec) || spec.kind === "triangle") return { hw: spec.size, hh: spec.size };
  const cos = Math.abs(Math.cos(spec.rotation));
  const sin = Math.abs(Math.sin(spec.rotation));
  const w = spec.size;
  const h = spec.size2 ?? spec.size;
  return { hw: w * cos + h * sin, hh: w * sin + h * cos };
}

/** The four walls just outside the hero's edges, so shapes stay fully inside. */
export function wallBoxes(width: number, height: number, thickness: number): Box[] {
  const t = thickness;
  return [
    { x: width / 2, y: -t / 2, w: width + t * 2, h: t },
    { x: width / 2, y: height + t / 2, w: width + t * 2, h: t },
    { x: -t / 2, y: height / 2, w: t, h: height + t * 2 },
    { x: width + t / 2, y: height / 2, w: t, h: height + t * 2 },
  ];
}

/** A text element's box (relative to the hero) grown by `padding` on every side. */
export function obstacleBox(rect: { left: number; top: number; width: number; height: number }, padding: number): Box {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    w: rect.width + padding * 2,
    h: rect.height + padding * 2,
  };
}

export function boxesOverlap(a: Box, b: Box, gap = 0): boolean {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w + gap * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + gap * 2;
}

const SPAWN_TRIES = 400;
const SPAWN_GAP = 4;

/** A box of half-size `ext` inside the hero that touches no obstacle and, if
 * possible, none of `taken`. Null when even the obstacles can't be avoided. */
export function findFreeBox(
  random: Random,
  ext: { hw: number; hh: number },
  width: number,
  height: number,
  obstacles: Box[],
  taken: Box[],
): Box | null {
  const hw = Math.min(ext.hw, width / 2);
  const hh = Math.min(ext.hh, height / 2);
  let fallback: Box | null = null;
  for (let i = 0; i < SPAWN_TRIES; i++) {
    const box = { x: between(random, hw, width - hw), y: between(random, hh, height - hh), w: hw * 2, h: hh * 2 };
    if (obstacles.some((o) => boxesOverlap(box, o))) continue;
    fallback ??= box;
    if (!taken.some((t) => boxesOverlap(box, t, SPAWN_GAP))) return box;
  }
  return fallback;
}

/** Start positions, biggest shapes first so they get the open space. */
export function spawnLayout(
  specs: ShapeSpec[],
  width: number,
  height: number,
  obstacles: Box[],
  random: Random,
): Point[] {
  const area = (i: number) => halfExtents(specs[i]).hw * halfExtents(specs[i]).hh;
  const order = specs.map((_, i) => i).sort((a, b) => area(b) - area(a));
  const taken: Box[] = [];
  const points: Point[] = new Array(specs.length);
  for (const i of order) {
    const ext = halfExtents(specs[i]);
    const box = findFreeBox(random, ext, width, height, obstacles, taken) ?? {
      x: ext.hw,
      y: ext.hh,
      w: ext.hw * 2,
      h: ext.hh * 2,
    };
    taken.push(box);
    points[i] = { x: box.x, y: box.y };
  }
  return points;
}

export function regularPolygonVertices(sides: number, radius: number, rotationOffset = -Math.PI / 2): Point[] {
  return Array.from({ length: sides }, (_, i) => {
    const angle = rotationOffset + (i / sides) * Math.PI * 2;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

/** Collision categories: the cursor pushes shapes but ignores walls and text. */
export const CATEGORY = { shape: 0x1, wall: 0x2, cursor: 0x4 } as const;

// Collisions are perfectly elastic, so without a little air drag every bump
// from the cursor adds energy and the board speeds up forever.
const FRICTION_AIR = 0.006;

export function createShapeBody(spec: ShapeSpec, at: Point): Matter.Body {
  const options: Matter.IChamferableBodyDefinition = {
    restitution: 1,
    friction: 0,
    frictionAir: FRICTION_AIR,
    frictionStatic: 0,
    angle: spec.rotation,
    collisionFilter: { category: CATEGORY.shape, mask: CATEGORY.shape | CATEGORY.wall | CATEGORY.cursor },
  };
  if (isRound(spec)) return Matter.Bodies.circle(at.x, at.y, spec.size, options);
  if (spec.kind === "rect" || spec.kind === "switch") {
    const hh = spec.size2 ?? spec.size;
    return Matter.Bodies.rectangle(at.x, at.y, spec.size * 2, hh * 2, {
      ...options,
      chamfer: { radius: Math.min(spec.size, hh) * 0.35 },
    });
  }
  return Matter.Bodies.fromVertices(at.x, at.y, [regularPolygonVertices(3, spec.size)], options, true);
}
