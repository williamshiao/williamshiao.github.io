import { test, expect, type Page } from "@playwright/test";

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];

/** Every shape that overlaps a hero text box, using each shape's real outline:
 * circles by radius, everything else by its transformed bounding box. */
async function shapesOverText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type P = { x: number; y: number };
    const texts = [...document.querySelectorAll<HTMLElement>("[data-hero] [data-hero-obstacle]")].map((el) =>
      el.getBoundingClientRect(),
    );
    const hits: string[] = [];
    for (const g of document.querySelectorAll<SVGGElement>("[data-hero] svg [data-shape]")) {
      const ctm = g.getScreenCTM();
      if (!ctm) continue;
      const map = (x: number, y: number): P => {
        const p = new DOMPoint(x, y).matrixTransform(ctm);
        return { x: p.x, y: p.y };
      };
      // Decorative circles and the globe: test the true circle, not its box.
      const circle = g.querySelector<SVGCircleElement>(":scope > circle, :scope > g > circle:first-child");
      for (const t of texts) {
        let hit: boolean;
        if (circle) {
          const c = map(0, 0);
          const r = circle.r.baseVal.value * Math.hypot(ctm.a, ctm.b);
          const dx = Math.max(t.left - c.x, 0, c.x - t.right);
          const dy = Math.max(t.top - c.y, 0, c.y - t.bottom);
          hit = dx * dx + dy * dy < (r - 1) * (r - 1);
        } else {
          const b = g.getBBox();
          const poly = [
            map(b.x, b.y),
            map(b.x + b.width, b.y),
            map(b.x + b.width, b.y + b.height),
            map(b.x, b.y + b.height),
          ];
          // Separating axis test: the box's axes and the polygon's edge normals.
          const axes: P[] = [
            { x: 1, y: 0 },
            { x: 0, y: 1 },
          ];
          for (let i = 0; i < 4; i++) {
            const a = poly[i];
            const n = poly[(i + 1) % 4];
            axes.push({ x: -(n.y - a.y), y: n.x - a.x });
          }
          const rect = [
            { x: t.left, y: t.top },
            { x: t.right, y: t.top },
            { x: t.right, y: t.bottom },
            { x: t.left, y: t.bottom },
          ];
          hit = axes.every((axis) => {
            const len = Math.hypot(axis.x, axis.y);
            const proj = (pts: P[]) => pts.map((p) => (p.x * axis.x + p.y * axis.y) / len);
            const a = proj(poly);
            const r = proj(rect);
            return Math.min(...a) < Math.max(...r) - 1 && Math.min(...r) < Math.max(...a) - 1;
          });
        }
        if (hit) hits.push(`${g.dataset.shape} over ${Math.round(t.left)},${Math.round(t.top)}`);
      }
    }
    return hits;
  });
}

test.describe("P4.2 shapes never cover hero text", () => {
  test.describe.configure({ timeout: 180_000 });
  for (const viewport of VIEWPORTS) {
    test(`${viewport.width}x${viewport.height}, 20 reloads`, async ({ page }) => {
      await page.setViewportSize(viewport);
      for (let reload = 0; reload < 20; reload++) {
        await page.goto(reload % 2 ? "/fr/" : "/");
        await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
        for (let sample = 0; sample < 6; sample++) {
          expect(await shapesOverText(page), `reload ${reload}, sample ${sample}`).toEqual([]);
          await page.waitForTimeout(150);
        }
      }
    });
  }
});

test("the hero has one h1 and no knockout copy", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("[data-shape-knockout]")).toHaveCount(0);
  await expect(page.locator("[data-hero] [aria-hidden='true']", { hasText: "William Shiao" })).toHaveCount(0);
});

test.describe("P4.3 navigation shapes", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });

  test("real links, hidden from the keyboard and screen readers", async ({ page }) => {
    await page.goto("/");
    const links = page.locator("[data-hero] a[data-shape-link]");
    await expect(links).toHaveCount(5);
    const found = await links.evaluateAll((els) =>
      els.map((el) => [el.dataset.shapeLink, el.getAttribute("href"), el.tabIndex, el.getAttribute("aria-hidden")]),
    );
    expect(found).toEqual([
      ["language", "/fr/", -1, "true"],
      ["work", "/#work", -1, "true"],
      ["about", "/about/", -1, "true"],
      ["art", "/art/", -1, "true"],
      ["contact", "/#contact", -1, "true"],
    ]);
    await expect(page.locator("[data-hero] svg text")).toHaveCount(5); // four labels and the globe code
  });

  test("the layout is the same on every visit", async ({ page }) => {
    const layout = async () => {
      await page.goto("/");
      await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
      await page.evaluate(() => document.fonts.ready);
      return page
        .locator("[data-hero] svg [data-shape]")
        .evaluateAll((gs) => gs.map((g) => g.getAttribute("transform")));
    };
    expect(await layout()).toEqual(await layout());
  });

  test("decorative shapes get no pointer cursor or hover", async ({ page }) => {
    await page.goto("/");
    const decorative = page.locator("[data-hero] svg [data-shape][data-interactive='false']").first();
    const box = (await decorative.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(300);
    expect(await decorative.evaluate((g) => (g as SVGGElement).style.filter)).toBe("");
    const cursor = await page.evaluate(
      ([x, y]) => getComputedStyle(document.elementFromPoint(x, y)!).cursor,
      [box.x + box.width / 2, box.y + box.height / 2],
    );
    expect(cursor).not.toBe("pointer");
  });
});

test.describe("P4.4 performance", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      (window as unknown as { rafCount: number }).rafCount = 0;
      window.requestAnimationFrame = (cb) =>
        raf((t) => {
          (window as unknown as { rafCount: number }).rafCount++;
          cb(t);
        });
    });
  });
  const frames = (page: Page) => page.evaluate(() => (window as unknown as { rafCount: number }).rafCount);

  test("at most 10 shapes under 640 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
    expect(await page.locator("[data-hero] svg [data-shape]").count()).toBeLessThanOrEqual(10);
  });

  test("the loop stops when the hero is off screen", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect.poll(() => frames(page)).toBeGreaterThan(10);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    const before = await frames(page);
    await page.waitForTimeout(1000);
    expect(await frames(page)).toBe(before);
  });

  test("no loop at all under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
    await page.waitForTimeout(1000);
    expect(await frames(page)).toBe(0);
  });

  test("4 ms or less of script per frame at 4x CPU throttle", async ({ page }) => {
    // 4x throttle on a developer machine stands in for a mid-range phone. Shared
    // CI runners are slower and vary run to run, so CI relies on Lighthouse's
    // blocking-time budget instead.
    test.skip(!!process.env.CI, "machine-relative budget; run locally");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const script = async () =>
      (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "ScriptDuration")!.value;
    const startScript = await script();
    const startFrames = await frames(page);
    // Sweep the mouse through the hero so the cursor body keeps everything awake.
    for (let i = 0; i < 6; i++) {
      await page.mouse.move(100, 200 + i * 60, { steps: 1 });
      await page.mouse.move(1180, 260 + i * 60, { steps: 40 });
    }
    const ms = ((await script()) - startScript) * 1000;
    const count = (await frames(page)) - startFrames;
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    console.log(`script ${ms.toFixed(0)} ms over ${count} frames = ${(ms / count).toFixed(2)} ms/frame`);
    expect(count).toBeGreaterThan(30);
    expect(ms / count).toBeLessThanOrEqual(4);
  });
});

test.describe("P4.5 mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("shapes stay inside the hero, below the header", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
    const hero = (await page.locator("[data-hero]").boundingBox())!;
    for (let sample = 0; sample < 10; sample++) {
      const boxes = await page
        .locator("[data-hero] svg [data-shape]")
        .evaluateAll((gs) => gs.map((g) => g.getBoundingClientRect().toJSON() as DOMRect));
      for (const b of boxes) {
        // Rotated boxes grow a little past the true outline; 8 px covers that.
        expect(b.top).toBeGreaterThanOrEqual(hero.y - 8);
        expect(b.left).toBeGreaterThanOrEqual(hero.x - 8);
        expect(b.right).toBeLessThanOrEqual(hero.x + hero.width + 8);
        expect(b.bottom).toBeLessThanOrEqual(hero.y + hero.height + 8);
      }
      await page.waitForTimeout(200);
    }
  });

  test("a tap gives a decorative shape a push", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    const shape = page.locator("[data-hero] svg [data-shape][data-interactive='false']").first();
    await shape.waitFor({ state: "attached" });
    // Let the spawn drift die down so only the tap moves it.
    await page.waitForTimeout(15_000);
    const before = (await shape.boundingBox())!;
    await page.touchscreen.tap(before.x + before.width / 2, before.y + before.height / 2);
    await page.waitForTimeout(500);
    const after = (await shape.boundingBox())!;
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(20);
  });
});
