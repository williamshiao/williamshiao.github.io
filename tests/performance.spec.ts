import { test, expect, type Page } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { ROUTES } from "./routes";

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

/** Loads a page, scrolls to the end so lazy images load, and returns every
 * response with its body size in bytes. */
async function loadAll(page: Page, route: string) {
  const responses: { url: string; type: string; bytes: number }[] = [];
  page.on("response", async (response) => {
    const body = await response.body().catch(() => Buffer.alloc(0));
    responses.push({ url: response.url(), type: response.headers()["content-type"] ?? "", bytes: body.length });
  });
  await page.goto(route);
  for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(50);
  }
  await page.waitForLoadState("networkidle");
  return responses;
}

test.describe("P5.1 images", () => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    test(`home is 1 MB or less and every thumbnail 60 KB or less at ${viewport.width} px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const responses = await loadAll(page, "/");
      const total = responses.reduce((sum, r) => sum + r.bytes, 0);
      console.log(`home at ${viewport.width} px: ${(total / 1024).toFixed(0)} KB in ${responses.length} requests`);
      expect(total).toBeLessThanOrEqual(1024 * 1024);
      const images = responses.filter((r) => r.type.startsWith("image/") && !r.type.includes("svg"));
      expect(images.length).toBeGreaterThan(0);
      for (const image of images) {
        expect(image.type, image.url).toBe("image/avif");
        expect(image.bytes, image.url).toBeLessThanOrEqual(60 * 1024);
      }
    });
  }

  test("art page thumbnails are 60 KB or less", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const images = (await loadAll(page, "/art/")).filter((r) => r.type.startsWith("image/"));
    expect(images.length).toBeGreaterThanOrEqual(12);
    for (const image of images) expect(image.bytes, image.url).toBeLessThanOrEqual(60 * 1024);
  });

  for (const route of ROUTES) {
    test(`every image on ${route} has a size, modern formats and lazy loading below the fold`, async ({ page }) => {
      await page.goto(route);
      const images = await page.locator("main img").evaluateAll((imgs) =>
        imgs.map((img) => ({
          src: img.getAttribute("src"),
          width: img.getAttribute("width"),
          height: img.getAttribute("height"),
          loading: img.getAttribute("loading"),
          belowFold: img.getBoundingClientRect().top > window.innerHeight,
          sources: [...(img.parentElement?.querySelectorAll("source") ?? [])].map((s) => s.type),
        })),
      );
      for (const image of images) {
        expect(image.width, image.src!).toBeTruthy();
        expect(image.height, image.src!).toBeTruthy();
        expect(image.sources, image.src!).toEqual(["image/avif", "image/webp"]);
        if (image.belowFold) expect(image.loading, image.src!).toBe("lazy");
      }
    });
  }
});

/** Gzipped bytes of every script a route runs: external files and inline blocks. */
async function scriptBytes(page: Page, route: string): Promise<number> {
  const bodies: Buffer[] = [];
  page.on("response", async (response) => {
    if (response.request().resourceType() === "script") bodies.push(await response.body());
  });
  await page.goto(route);
  if ((await page.locator("[data-hero]").count()) > 0) {
    await page.locator("[data-hero] svg [data-shape]").first().waitFor({ state: "attached" });
  }
  await page.waitForLoadState("networkidle");
  const inline = await page.locator("script:not([src])").evaluateAll((els) => els.map((el) => el.textContent ?? ""));
  return [...bodies, ...inline.map((text) => Buffer.from(text))].reduce((sum, b) => sum + gzipSync(b).length, 0);
}

test.describe("P5.3 JavaScript", () => {
  test("home ships 100 KB gzip or less", async ({ page }) => {
    const bytes = await scriptBytes(page, "/");
    console.log(`home JS: ${(bytes / 1024).toFixed(1)} KB gzip`);
    expect(bytes).toBeLessThanOrEqual(100 * 1024);
  });

  for (const route of ROUTES.filter((r) => r.includes("/work/"))) {
    test(`case study ${route} ships near zero JS`, async ({ page }) => {
      // Theme, menu and theme toggle only: no framework, no island.
      expect(await scriptBytes(page, route)).toBeLessThanOrEqual(3 * 1024);
      await expect(page.locator("astro-island")).toHaveCount(0);
    });
  }
});
