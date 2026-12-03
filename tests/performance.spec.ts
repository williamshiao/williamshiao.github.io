import { test, expect } from "@playwright/test";

test.describe("P5.2 fonts", () => {
  test("self-hosted WOFF2 with swap, one preload, nothing from Google", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith("http://localhost")) external.push(request.url());
    });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    expect(external).toEqual([]);

    const faces = await page.evaluate(() =>
      [...document.styleSheets].flatMap((sheet) =>
        [...sheet.cssRules]
          .filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule)
          .map((rule) => ({
            family: rule.style.getPropertyValue("font-family"),
            display: rule.style.getPropertyValue("font-display"),
            src: rule.style.getPropertyValue("src"),
          })),
      ),
    );
    const real = faces.filter((face) => face.src.includes("url("));
    expect(real.length).toBeGreaterThan(0);
    for (const face of real) {
      expect(face.display).toBe("swap");
      expect(face.src).toContain(".woff2");
    }
    // Space Grotesk 600 (the hero name), latin only.
    await expect(page.locator('link[rel="preload"][as="font"]')).toHaveCount(1);
  });
});
