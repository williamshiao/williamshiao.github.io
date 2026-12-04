import { test, expect, type Page } from "@playwright/test";
import { ROUTES } from "./routes";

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

// P6.2 keyboard-only pass: Tab from the top of each page to the end.
test.describe("keyboard-only pass of every route", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  for (const route of ROUTES) {
    test(route, async ({ page }) => {
      await page.goto(route);
      const problems: string[] = [];
      let stops = 0;
      for (; stops < 120; stops++) {
        await page.keyboard.press("Tab");
        const stop = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return {
            name: `${el.tagName.toLowerCase()} ${el.getAttribute("href") ?? el.textContent?.trim().slice(0, 30)}`,
            onScreen: rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight,
            ring: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2,
          };
        });
        if (!stop) break; // Focus left the page: the end, and no trap on the way.
        if (!stop.onScreen) problems.push(`off screen: ${stop.name}`);
        if (!stop.ring) problems.push(`no focus ring: ${stop.name}`);
      }
      expect(stops).toBeGreaterThan(5);
      expect(stops, "Tab never left the page").toBeLessThan(120);
      expect(problems).toEqual([]);
    });
  }
});
