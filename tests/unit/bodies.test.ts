import { describe, expect, it } from "vitest";
import {
  MAX_SHAPES_NARROW,
  PAGE_IDS,
  boxesOverlap,
  computeShapeScale,
  generateShapes,
  halfExtents,
  obstacleBox,
  spawnLayout,
  wallBoxes,
  type Box,
} from "../../src/components/physics/bodies";
import { seededRandom } from "../../src/components/physics/seededRandom";

const VIEWPORTS = [
  [390, 784],
  [768, 964],
  [1280, 740],
  [1920, 900],
] as const;

describe("computeShapeScale", () => {
  it("is 1 at the 1920x1080 reference", () => {
    expect(computeShapeScale(1920, 1080)).toBeCloseTo(1);
  });

  it("clamps small and huge heroes", () => {
    expect(computeShapeScale(100, 100)).toBe(0.45);
    expect(computeShapeScale(10_000, 10_000)).toBe(1.6);
  });
});

describe("generateShapes", () => {
  it.each(VIEWPORTS)("%ix%i: one shape per destination in its fixed pastel, plus switch and globe", (w, h) => {
    const specs = generateShapes(w, h, seededRandom(1));
    const pages = specs.filter((s) => s.pageId);
    expect(pages.map((s) => s.pageId)).toEqual(PAGE_IDS);
    expect(pages.map((s) => s.color)).toEqual([
      "var(--color-pastel-lilac)",
      "var(--color-pastel-blue)",
      "var(--color-pastel-mint)",
      "var(--color-pastel-pink)",
    ]);
    expect(specs.filter((s) => s.action).map((s) => s.action)).toEqual(["theme", "language"]);
  });

  it("fills decorative shapes from the pastel tokens only", () => {
    const specs = generateShapes(1920, 1080, seededRandom(9));
    for (const spec of specs.filter((s) => !s.pageId && !s.action)) {
      expect(spec.color).toMatch(/^var\(--color-pastel-(pink|lilac|blue|mint|sand)\)$/);
    }
  });

  it("caps narrow heroes at 10 shapes with no big decorative ones", () => {
    for (let seed = 0; seed < 50; seed++) {
      const specs = generateShapes(390, 784, seededRandom(seed));
      expect(specs.length).toBeLessThanOrEqual(MAX_SHAPES_NARROW);
      expect(specs.filter((s) => s.sizeTier === "big" && !s.pageId)).toEqual([]);
    }
  });

  it("is deterministic for a seed", () => {
    expect(generateShapes(1280, 740, seededRandom(5))).toEqual(generateShapes(1280, 740, seededRandom(5)));
  });
});

describe("geometry", () => {
  it("puts the walls' inner faces exactly on the hero edges", () => {
    const [top, bottom, left, right] = wallBoxes(400, 300, 100);
    expect(top.y + top.h / 2).toBe(0);
    expect(bottom.y - bottom.h / 2).toBe(300);
    expect(left.x + left.w / 2).toBe(0);
    expect(right.x - right.w / 2).toBe(400);
  });

  it("grows obstacle boxes by the padding on every side", () => {
    expect(obstacleBox({ left: 10, top: 20, width: 100, height: 40 }, 16)).toEqual({ x: 60, y: 40, w: 132, h: 72 });
  });

  it("widens a rotated rect's box", () => {
    const flat = halfExtents({ id: "r", kind: "rect", color: "", size: 10, size2: 10, rotation: 0, sizeTier: "big" });
    const turned = halfExtents({
      id: "r",
      kind: "rect",
      color: "",
      size: 10,
      size2: 10,
      rotation: Math.PI / 4,
      sizeTier: "big",
    });
    expect(flat).toEqual({ hw: 10, hh: 10 });
    expect(turned.hw).toBeCloseTo(Math.SQRT2 * 10);
  });
});

describe("spawnLayout", () => {
  it.each(VIEWPORTS)("%ix%i: every shape starts inside the hero and clear of the text", (w, h) => {
    // A text block in the middle, like the real hero.
    const text: Box = { x: w / 2, y: h / 2, w: Math.min(w - 32, 800), h: h * 0.45 };
    for (let seed = 0; seed < 20; seed++) {
      const random = seededRandom(seed);
      const specs = generateShapes(w, h, random);
      const points = spawnLayout(specs, w, h, [text], random);
      specs.forEach((spec, i) => {
        const { hw, hh } = halfExtents(spec);
        const box = { x: points[i].x, y: points[i].y, w: hw * 2, h: hh * 2 };
        expect(box.x - hw).toBeGreaterThanOrEqual(0);
        expect(box.y - hh).toBeGreaterThanOrEqual(0);
        expect(box.x + hw).toBeLessThanOrEqual(w);
        expect(box.y + hh).toBeLessThanOrEqual(h);
        expect(boxesOverlap(box, text)).toBe(false);
      });
    }
  });
});
