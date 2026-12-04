/**
 * Pointer input for the hero. A mouse or pen drives an invisible cursor body
 * that pushes shapes. Touch has no cursor body: a tap on a decorative shape
 * gives it a small push instead (links and the switch handle their own taps).
 */
import Matter from "matter-js";
import { isInteractive, type Point, type ShapeSpec } from "./bodies";
import type { HeroWorld } from "./engine";

export interface PointerTracker {
  /** Where the cursor body should be, or null when no mouse is over the hero. */
  target(): Point | null;
  dispose(): void;
}

interface PointerOptions {
  hero: HTMLElement;
  world: HeroWorld;
  specs: ShapeSpec[];
  /** May the shapes move right now (not paused, no reduced motion)? */
  canMove: () => boolean;
  /** Something moved: make sure the loop is running. */
  onActivity: () => void;
}

export function trackPointer({ hero, world, specs, canMove, onActivity }: PointerOptions): PointerTracker {
  let target: Point | null = null;

  const local = (e: PointerEvent): Point => {
    const rect = hero.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  function handleMove(e: PointerEvent) {
    if (e.pointerType === "touch") return;
    target = local(e);
    if (canMove()) onActivity();
  }

  function handleLeave(e: PointerEvent) {
    if (e.pointerType === "touch") return;
    target = null;
  }

  function handleDown(e: PointerEvent) {
    if (e.pointerType !== "touch" || !canMove()) return;
    if ((e.target as Element | null)?.closest("a, button")) return;
    const at = local(e);
    const hit = Matter.Query.point(world.bodies, at)[0];
    const index = hit ? world.bodies.indexOf(hit) : -1;
    if (index < 0 || isInteractive(specs[index])) return;
    world.nudge(index, at);
    onActivity();
  }

  hero.addEventListener("pointermove", handleMove);
  hero.addEventListener("pointerleave", handleLeave);
  hero.addEventListener("pointerdown", handleDown);

  return {
    target: () => target,
    dispose() {
      hero.removeEventListener("pointermove", handleMove);
      hero.removeEventListener("pointerleave", handleLeave);
      hero.removeEventListener("pointerdown", handleDown);
    },
  };
}
