import { describe, expect, it } from "vitest";
import { between, pick, seededRandom } from "../../src/components/physics/seededRandom";

describe("seededRandom", () => {
  it("repeats the same sequence for the same seed", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect(Array.from({ length: 20 }, a)).toEqual(Array.from({ length: 20 }, b));
  });

  it("differs between seeds", () => {
    expect(seededRandom(1)()).not.toEqual(seededRandom(2)());
  });

  it("stays in [0, 1)", () => {
    const random = seededRandom(7);
    for (let i = 0; i < 10_000; i++) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("between and pick stay in range", () => {
    const random = seededRandom(3);
    for (let i = 0; i < 1000; i++) {
      const value = between(random, 5, 9);
      expect(value).toBeGreaterThanOrEqual(5);
      expect(value).toBeLessThan(9);
      expect(["a", "b", "c"]).toContain(pick(random, ["a", "b", "c"]));
    }
  });
});
