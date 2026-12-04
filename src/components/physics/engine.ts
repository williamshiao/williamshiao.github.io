/**
 * The Matter world for the hero: zero gravity, sleeping on, a fixed 60 Hz
 * step, walls at the hero's edges and static boxes over the hero text so
 * shapes bounce around it instead of covering it.
 */
import Matter from "matter-js";
import {
  CATEGORY,
  boundingRadius,
  createShapeBody,
  findFreeBox,
  wallBoxes,
  type Box,
  type Point,
  type ShapeSpec,
} from "./bodies";
import { between, type Random } from "./seededRandom";

const { Engine, Bodies, Body, Composite, Query, Sleeping } = Matter;

export const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_FRAME = 4; // after a long stall, catch up a little, not all at once
const WALL_THICKNESS = 100; // generous, so fast bodies can't tunnel through on one step
const CURSOR_RADIUS = 14;
const CURSOR_MASS = 60; // heavy relative to the shapes: a paddle, not another puck
const SPAWN_SPEED = { small: 1.2, big: 2.2 }; // px per step
const TAP_SPEED = 3;

/** Turns elapsed frame time into a whole number of fixed steps. */
export function createFixedStepper(stepMs = STEP_MS, maxSteps = MAX_STEPS_PER_FRAME) {
  let accumulated = 0;
  return {
    advance(elapsedMs: number): number {
      accumulated = Math.min(accumulated + Math.max(0, elapsedMs), stepMs * maxSteps);
      const steps = Math.floor(accumulated / stepMs);
      accumulated -= steps * stepMs;
      return steps;
    },
    reset() {
      accumulated = 0;
    },
  };
}

function staticBox(box: Box): Matter.Body {
  return Bodies.rectangle(box.x, box.y, box.w, box.h, {
    isStatic: true,
    restitution: 1,
    friction: 0,
    collisionFilter: { category: CATEGORY.wall, mask: CATEGORY.shape },
  });
}

export interface HeroWorld {
  bodies: Matter.Body[];
  /** Advances `steps` fixed steps, sweeping the cursor toward `cursor`. */
  advance(steps: number, cursor: Point | null): void;
  setBounds(width: number, height: number): void;
  /** Replaces the text obstacles and moves any shape caught inside one. */
  setObstacles(boxes: Box[]): void;
  /** True when every shape has gone to sleep. */
  isResting(): boolean;
  /** A small push away from `from`, for taps on touch screens. */
  nudge(index: number, from: Point): void;
  dispose(): void;
}

interface WorldOptions {
  specs: ShapeSpec[];
  positions: Point[];
  width: number;
  height: number;
  obstacles: Box[];
  moving: boolean;
  random: Random;
}

export function createHeroWorld({
  specs,
  positions,
  width,
  height,
  obstacles,
  moving,
  random,
}: WorldOptions): HeroWorld {
  const engine = Engine.create({ gravity: { x: 0, y: 0 }, enableSleeping: true });
  const bodies = specs.map((spec, i) => createShapeBody(spec, positions[i]));
  if (moving) {
    bodies.forEach((body, i) => {
      const dir = random() * Math.PI * 2;
      const speed = SPAWN_SPEED[specs[i].sizeTier];
      Body.setVelocity(body, { x: Math.cos(dir) * speed, y: Math.sin(dir) * speed });
      Body.setAngularVelocity(body, between(random, -0.02, 0.02));
    });
  }
  Composite.add(engine.world, bodies);

  const cursor = Bodies.circle(-9999, -9999, CURSOR_RADIUS, {
    restitution: 1,
    friction: 0,
    frictionAir: 0,
    inertia: Infinity,
    mass: CURSOR_MASS,
    sleepThreshold: Infinity,
    collisionFilter: { category: CATEGORY.cursor, mask: CATEGORY.shape },
  });
  Composite.add(engine.world, cursor);
  let cursorAt: Point | null = null;

  let size = { width, height };
  let walls: Matter.Body[] = [];
  let blocks: Matter.Body[] = [];
  let currentObstacles = obstacles;

  function rebuild(kind: "walls" | "blocks", boxes: Box[]) {
    const next = boxes.map(staticBox);
    Composite.remove(engine.world, kind === "walls" ? walls : blocks);
    Composite.add(engine.world, next);
    if (kind === "walls") walls = next;
    else blocks = next;
  }
  rebuild("walls", wallBoxes(width, height, WALL_THICKNESS));
  rebuild("blocks", obstacles);

  function moveCursor(target: Point | null, steps: number) {
    if (!target) {
      if (cursorAt) Body.setPosition(cursor, { x: -9999, y: -9999 });
      cursorAt = null;
      for (let s = 0; s < steps; s++) Engine.update(engine, STEP_MS);
      return;
    }
    const from = cursorAt ?? target;
    const dx = (target.x - from.x) / steps;
    const dy = (target.y - from.y) / steps;
    // Sub-step the cursor so a fast flick can't pass through a shape in one step.
    const sub = Math.min(20, Math.max(1, Math.ceil(Math.hypot(dx, dy) / CURSOR_RADIUS)));
    for (let s = 0; s < steps; s++) {
      for (let k = 1; k <= sub; k++) {
        const t = (s + k / sub) / steps;
        Body.setVelocity(cursor, { x: dx / sub, y: dy / sub });
        Body.setPosition(cursor, { x: from.x + (target.x - from.x) * t, y: from.y + (target.y - from.y) * t });
        Engine.update(engine, STEP_MS / sub);
      }
    }
    cursorAt = target;
  }

  function rescue() {
    // A shape inside a text box (after a resize or a font swap) moves to open space.
    bodies.forEach((body, i) => {
      if (Query.collides(body, blocks).length === 0) return;
      const taken = bodies.flatMap((other, j) => {
        if (j === i) return [];
        const { min, max } = other.bounds;
        return [{ x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, w: max.x - min.x, h: max.y - min.y }];
      });
      const ext = { hw: (body.bounds.max.x - body.bounds.min.x) / 2, hh: (body.bounds.max.y - body.bounds.min.y) / 2 };
      const box = findFreeBox(random, ext, size.width, size.height, currentObstacles, taken);
      if (box) Body.setPosition(body, { x: box.x, y: box.y });
      Sleeping.set(body, false);
    });
  }

  return {
    bodies,
    advance(steps, target) {
      if (steps > 0) moveCursor(target, steps);
    },
    setBounds(nextWidth, nextHeight) {
      size = { width: nextWidth, height: nextHeight };
      rebuild("walls", wallBoxes(nextWidth, nextHeight, WALL_THICKNESS));
      bodies.forEach((body, i) => {
        const r = Math.min(boundingRadius(specs[i]), nextWidth / 2, nextHeight / 2);
        const x = Math.min(Math.max(body.position.x, r), nextWidth - r);
        const y = Math.min(Math.max(body.position.y, r), nextHeight - r);
        if (x !== body.position.x || y !== body.position.y) Body.setPosition(body, { x, y });
      });
    },
    setObstacles(boxes) {
      currentObstacles = boxes;
      rebuild("blocks", boxes);
      rescue();
    },
    isResting: () => bodies.every((body) => body.isSleeping),
    nudge(index, from) {
      const body = bodies[index];
      const dx = body.position.x - from.x;
      const dy = body.position.y - from.y;
      const len = Math.hypot(dx, dy) || 1;
      Sleeping.set(body, false);
      Body.setVelocity(body, { x: (dx / len) * TAP_SPEED, y: (dy / len) * TAP_SPEED });
    },
    dispose() {
      Composite.clear(engine.world, false);
      Engine.clear(engine);
    },
  };
}
