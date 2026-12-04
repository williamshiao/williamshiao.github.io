import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { ROUTES } from "./routes";

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe, ${scheme} theme`, () => {
    test.use({ colorScheme: scheme, reducedMotion: "reduce" });
    // The 404 too: GitHub Pages serves it for every unknown URL.
    for (const route of [...ROUTES, "/no-such-page/"]) {
      test(route, async ({ page }) => {
        await page.goto(route);
        await expect(page.locator("html"))
          .toHaveAttribute("data-theme", scheme === "dark" ? "dark" : /^$|light/, {
            timeout: 2000,
          })
          .catch(() => {});
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
        expect(summary).toEqual([]);
      });
    }
  });
}
