import { test, expect } from "@playwright/test";

test("wheel is never cancelled and scrolls natively", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const prevented = await page.evaluate(() => {
    const e = new WheelEvent("wheel", { deltaY: 200, bubbles: true, cancelable: true });
    document.querySelector("[data-hero]")!.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
});

test("End and Home scroll, and nothing opens over the hero (E6)", async ({ page }) => {
  await page.goto("/");
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("End");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  // Headless Chrome drops a keyboard scroll now and then (seen before and
  // after the hero rebuild, about 1 run in 24), so Home may need a second press.
  await expect(async () => {
    await page.keyboard.press("Home");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }).toPass({ timeout: 5000 });
  await expect(page.locator("[data-panel-overlay], dialog[open]")).toHaveCount(0);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 720 } });
  test("hero is still and offers no pause button", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("[data-hero]");
    await page.waitForFunction(() => document.querySelectorAll("[data-hero] svg g g").length > 0);
    const a = await hero.screenshot({ animations: "disabled" });
    await page.waitForTimeout(1000);
    const b = await hero.screenshot({ animations: "disabled" });
    expect(Buffer.compare(a, b)).toBe(0);
    await expect(page.getByRole("button", { name: "Pause motion" })).toHaveCount(0);
  });
});

test.describe("motion", () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test("shapes move, and the pause toggle stops them", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("[data-hero]");
    const pause = page.getByRole("button", { name: "Pause motion" });
    await expect(pause).toHaveAttribute("aria-pressed", "false");
    const a = await hero.screenshot();
    await page.waitForTimeout(500);
    const b = await hero.screenshot();
    expect(Buffer.compare(a, b)).not.toBe(0);

    await pause.click();
    await expect(pause).toHaveAttribute("aria-pressed", "true");
    await page.mouse.move(10, 700);
    // Let the pause button's hover transition finish before comparing frames.
    await page.waitForTimeout(400);
    const c = await hero.screenshot();
    await page.waitForTimeout(1000);
    const d = await hero.screenshot();
    expect(Buffer.compare(c, d)).toBe(0);

    await page.reload();
    await expect(page.getByRole("button", { name: "Pause motion" })).toHaveAttribute("aria-pressed", "true");
  });
});
