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
