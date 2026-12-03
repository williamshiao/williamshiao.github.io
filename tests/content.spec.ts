import { test, expect } from "@playwright/test";

test.describe("hero above the fold on a phone (P2.1)", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  for (const [route, see, resume] of [
    ["/", "See my work", "Resume (PDF)"],
    ["/fr/", "Voir mes projets", "CV (PDF, en anglais)"],
  ] as const) {
    test(route, async ({ page }) => {
      await page.goto(route);
      const hero = page.locator("[data-hero]");
      for (const el of [
        hero.locator("p").first(),
        hero.getByRole("heading", { level: 1 }),
        hero.getByRole("link", { name: see }),
        hero.getByRole("link", { name: resume }),
      ]) {
        await expect(el).toBeInViewport({ ratio: 1 });
      }
    });
  }
});

test("resume PDF exists", async ({ request }) => {
  const res = await request.get("/resume-william-shiao.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("pdf");
});
