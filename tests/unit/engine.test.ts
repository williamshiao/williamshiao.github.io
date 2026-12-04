import Matter from "matter-js";
import { describe, expect, it } from "vitest";
import { generateShapes, spawnLayout, type Box } from "../../src/components/physics/bodies";
import { createFixedStepper, createHeroWorld, STEP_MS } from "../../src/components/physics/engine";
import { seededRandom } from "../../src/components/physics/seededRandom";

describe("createFixedStepper", () => {
  it("turns elapsed time into whole 60 Hz steps and carries the remainder", () => {
    const stepper = createFixedStepper();
    expect(stepper.advance(STEP_MS)).toBe(1);
    expect(stepper.advance(STEP_MS / 2)).toBe(0);
    expect(stepper.advance(STEP_MS / 2)).toBe(1);
  });

  it("caps the catch-up after a long stall", () => {
    expect(createFixedStepper().advance(5000)).toBe(4);
  });
});

function world(width: number, height: number, seed: number) {
  const random = seededRandom(seed);
  const text: Box = { x: width / 2, y: height / 2, w: Math.min(width - 32, 800), h: height * 0.4 };
  const specs = generateShapes(width, height, random);
  const positions = spawnLayout(specs, width, height, [text], random);
  return { text, w: createHeroWorld({ specs, positions, width, height, obstacles: [text], moving: true, random }) };
}

describe("createHeroWorld", () => {
  it("keeps shapes out of the text and inside the hero while they drift", () => {
    for (const [width, height] of [
      [390, 784],
      [1280, 740],
    ]) {
      const { text, w } = world(width, height, 11);
      for (let frame = 0; frame < 600; frame++) {
        w.advance(1, null);
        for (const body of w.bodies) {
          const { min, max } = body.bounds;
          // Matter resolves contacts softly; allow a few pixels of give.
          expect(min.x).toBeGreaterThan(-3);
          expect(min.y).toBeGreaterThan(-3);
          expect(max.x).toBeLessThan(width + 3);
          expect(max.y).toBeLessThan(height + 3);
          const inside = Matter.Vertices.contains(
            [
              { x: text.x - text.w / 2 + 1, y: text.y - text.h / 2 + 1 },
              { x: text.x + text.w / 2 - 1, y: text.y - text.h / 2 + 1 },
              { x: text.x + text.w / 2 - 1, y: text.y + text.h / 2 - 1 },
              { x: text.x - text.w / 2 + 1, y: text.y + text.h / 2 - 1 },
            ],
            body.position,
          );
          expect(inside).toBe(false);
        }
      }
      w.dispose();
    }
  });

  it("lets every shape fall asleep once it stops", () => {
    const { w } = world(1280, 740, 3);
    let steps = 0;
    while (!w.isResting() && steps < 60 * 120) {
      w.advance(1, null);
      steps++;
    }
    expect(w.isResting()).toBe(true);
    w.dispose();
  });
});
