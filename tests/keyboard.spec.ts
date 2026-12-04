import { test, expect, type Page } from "@playwright/test";

async function tabTo(page: Page, n: number) {
  for (let i = 0; i < n; i++) await page.keyboard.press("Tab");
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el ? (el.getAttribute("href") ?? el.textContent?.trim() ?? "") : "";
  });
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("every destination within 6 Tab stops", async ({ page }) => {
    await page.goto("/about/");
    const stops: string[] = [];
    for (let i = 0; i < 6; i++) stops.push(await tabTo(page, 1));
    expect(stops).toEqual(["#content", "/", "/#work", "/about/", "/art/", "/resume-william-shiao.pdf"]);
  });

  test("skip link moves focus to main", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.locator("main#content")).toBeFocused();
  });

  test("theme toggle is a pressed/unpressed button", async ({ page }) => {
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Dark mode" });
    const before = await toggle.getAttribute("aria-pressed");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true");
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test("menu disclosure opens, closes with Escape and returns focus", async ({ page }) => {
    await page.goto("/");
    const menu = page.getByRole("button", { name: "Menu" });
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("link", { name: "About" })).toBeHidden();
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("link", { name: "About" })).toBeVisible();
    await page.getByRole("link", { name: "About" }).focus();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  });
});
