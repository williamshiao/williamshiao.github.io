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
      ["about", "/about", -1, "true"],
      ["art", "/art", -1, "true"],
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
