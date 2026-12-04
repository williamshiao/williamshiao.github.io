import { test, expect } from "@playwright/test";
import { ROUTES } from "./routes";

for (const [label, viewport, min] of [
  ["desktop", { width: 1280, height: 720 }, 24],
  ["mobile", { width: 390, height: 844 }, 44],
] as const) {
  test.describe(`touch targets, ${label}`, () => {
    test.use({ viewport });
    for (const route of ROUTES) {
      test(route, async ({ page }) => {
        await page.goto(route);
        if (label === "mobile") await page.getByRole("button", { name: "Menu" }).click();
        const small = await page.evaluate((min) => {
          const out: string[] = [];
          for (const el of document.querySelectorAll<HTMLElement>("a[href], button")) {
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1) continue; // visually hidden until focused
            if (getComputedStyle(el).visibility === "hidden") continue;
            if (r.width < min || r.height < min) {
              out.push(
                `${el.tagName} "${el.textContent?.trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`,
              );
            }
          }
          return out;
        }, min);
        expect(small).toEqual([]);
      });
    }
  });
}
