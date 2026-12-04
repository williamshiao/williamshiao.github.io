import { test, expect } from "@playwright/test";
import { ROUTES } from "./routes";

for (const route of ROUTES) {
  test(`one h1 and the right lang: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("lang", route.startsWith("/fr") ? "fr" : "en");
    await expect(page.locator("main#content")).toHaveCount(1);
    await expect(page.locator("[data-panel-overlay]")).toHaveCount(0);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const route of ROUTES) {
    test(`full HTML: ${route}`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      const nav = page.getByRole("navigation", { name: route.startsWith("/fr") ? "Principale" : "Main" });
      await expect(nav.getByRole("link")).toHaveCount(6);
      await expect(page.locator("main")).not.toBeEmpty();
    });
  }
});

test("language link lands on the equivalent page", async ({ page }) => {
  await page.goto("/about/");
  await page.getByRole("link", { name: "Français" }).click();
  await expect(page).toHaveURL(/\/fr\/about\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/about\/?$/);
});

// P6.2, the parts a script can check. Zooming a 1280 px window to 400% leaves
// 320 CSS px, so WCAG 1.4.10 reflow is checked at that width (200% is 640 px).
test.describe("reflow at 200% and 400% zoom", () => {
  for (const width of [320, 640]) {
    test.describe(`${width} px`, () => {
      test.use({ viewport: { width, height: 720 } });
      for (const route of ROUTES) {
        test(route, async ({ page }) => {
          await page.goto(route);
          await page.evaluate(() => document.fonts.ready);
          const overflow = await page.evaluate(() => {
            const limit = document.documentElement.clientWidth;
            // Decorative layers inside an overflow-hidden box (the hero) are cut off, not scrolled to.
            const clipped = (el: Element) => {
              for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
                if (/hidden|clip/.test(getComputedStyle(p).overflowX) && p.getBoundingClientRect().right <= limit + 1)
                  return true;
              }
              return false;
            };
            const wide = [...document.querySelectorAll("body *")]
              .filter((el) => el.getBoundingClientRect().right > limit + 1 && !clipped(el))
              .map((el) => `${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").split(" ")[0]}`);
            return { scroll: document.documentElement.scrollWidth - limit, wide: wide.slice(0, 5) };
          });
          expect(overflow).toEqual({ scroll: 0, wide: [] });
        });
      }
    });
  }
});

test.describe("heading outline", () => {
  for (const route of ROUTES) {
    test(`starts at h1 and never skips a level: ${route}`, async ({ page }) => {
      await page.goto(route);
      const levels = await page
        .locator("h1, h2, h3, h4, h5, h6")
        .evaluateAll((hs) => hs.filter((h) => h.getClientRects().length > 0).map((h) => Number(h.tagName[1])));
      expect(levels[0]).toBe(1);
      const skips = levels.flatMap((level, i) =>
        i > 0 && level > levels[i - 1] + 1 ? [`h${levels[i - 1]} to h${level}`] : [],
      );
      expect(skips).toEqual([]);
    });
  }
});
