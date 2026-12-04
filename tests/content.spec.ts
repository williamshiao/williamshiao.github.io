import { test, expect } from "@playwright/test";
import { ROUTES } from "./routes";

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

test("journey: no Staples, at most two bullets per entry (P2.3)", async ({ page }) => {
  await page.goto("/about/");
  await expect(page.getByText("Staples")).toHaveCount(0);
  await expect(page.getByText("TMNT: Mutant Mayhem", { exact: false })).toBeVisible();
  const counts = await page
    .locator("main ol > li")
    .evaluateAll((items) => items.map((li) => li.querySelectorAll(":scope > ul.list-disc > li").length));
  expect(Math.max(...counts)).toBeLessThanOrEqual(2);
});

test("about section shows the headshot with alt text", async ({ page }) => {
  await page.goto("/");
  const img = page.locator("#about img");
  await expect(img).toHaveAttribute("alt", /William Shiao/);
  await expect(img).toBeVisible();
});

test.describe("contact (P2.7)", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });
  for (const [route, copy, copied] of [
    ["/", "Copy email", "Email copied"],
    ["/fr/", "Copier le courriel", "Courriel copié"],
  ] as const) {
    test(route, async ({ page }) => {
      await page.goto(route);
      const contact = page.locator("#contact");
      await expect(contact.getByRole("link", { name: "william-shiao@hotmail.com" })).toBeVisible();
      await contact.getByRole("button", { name: copy }).click();
      await expect(contact.getByRole("status")).toHaveText(copied);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("william-shiao@hotmail.com");
    });
  }
});

test.describe("copy rules (P2.8)", () => {
  for (const route of ROUTES) {
    test(`no em dashes, description set: ${route}`, async ({ page }) => {
      await page.goto(route);
      expect(await page.locator("body").innerText()).not.toContain("—");
      const description = await page.locator('meta[name="description"]').getAttribute("content");
      expect(description).not.toContain("—");
      expect(description!.length).toBeLessThanOrEqual(160);
    });
  }
});
