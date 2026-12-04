import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ROUTES } from "./routes";

const SITE = "https://williamshiao.github.io";
const manifest: Record<string, { title: string; description: string }> = JSON.parse(
  readFileSync("public/og/manifest.json", "utf8"),
);

const content = (page: Page, selector: string) => page.locator(selector).first().getAttribute("content");
const href = (page: Page, selector: string) => page.locator(selector).first().getAttribute("href");

/** Width and height from a PNG's IHDR chunk. */
function pngSize(body: Buffer) {
  expect(body.subarray(1, 4).toString()).toBe("PNG");
  return { width: body.readUInt32BE(16), height: body.readUInt32BE(20) };
}

test.describe("P5.5 metadata", () => {
  // Unique within a language; translations of one page are tied by hreflang
  // and may share a title ("Art" is the same word in French).
  for (const lang of ["en", "fr"]) {
    test(`titles and descriptions are unique in ${lang}`, async ({ page }) => {
      const routes = ROUTES.filter((route) => route.startsWith("/fr/") === (lang === "fr"));
      const titles = new Set<string>();
      const descriptions = new Set<string>();
      for (const route of routes) {
        await page.goto(route);
        const title = await page.title();
        expect(title).toMatch(route === "/" || route === "/fr/" ? /^William Shiao$/ : /^.+ · William Shiao$/);
        titles.add(title);
        descriptions.add((await content(page, 'meta[name="description"]'))!);
      }
      expect(titles.size).toBe(routes.length);
      expect(descriptions.size).toBe(routes.length);
    });
  }

  for (const route of ROUTES) {
    test(`canonical, hreflang, Open Graph and Twitter: ${route}`, async ({ page, request }) => {
      await page.goto(route);
      const lang = route.startsWith("/fr/") ? "fr" : "en";
      const english = route.replace(/^\/fr\//, "/");
      const french = english === "/" ? "/fr/" : `/fr${english}`;
      expect(await href(page, 'link[rel="canonical"]')).toBe(SITE + route);
      expect(await href(page, 'link[hreflang="en"]')).toBe(SITE + english);
      expect(await href(page, 'link[hreflang="fr"]')).toBe(SITE + french);
      expect(await href(page, 'link[hreflang="x-default"]')).toBe(SITE + english);

      expect(await content(page, 'meta[property="og:url"]')).toBe(SITE + route);
      expect(await content(page, 'meta[property="og:title"]')).toBe(await page.title());
      expect(await content(page, 'meta[property="og:description"]')).toBe(
        await content(page, 'meta[name="description"]'),
      );
      expect(await content(page, 'meta[property="og:locale"]')).toBe(lang === "en" ? "en_CA" : "fr_CA");
      expect(await content(page, 'meta[property="og:locale:alternate"]')).toBe(lang === "en" ? "fr_CA" : "en_CA");
      expect(await content(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");

      // The preview image exists, is 1200x630 and was made from this page's current title and description.
      const image = new URL((await content(page, 'meta[property="og:image"]'))!);
      expect(image.origin).toBe(SITE);
      const response = await request.get(image.pathname);
      expect(response.ok()).toBe(true);
      expect(pngSize(await response.body())).toEqual({ width: 1200, height: 630 });
      const [title] = (await page.title()).split(" · ");
      expect(manifest[image.pathname], "stale preview: run npm run og").toEqual({
        title,
        description: await content(page, 'meta[name="description"]'),
      });
    });
  }

  test("JSON-LD Person on the home pages", async ({ page }) => {
    for (const route of ["/", "/fr/"]) {
      await page.goto(route);
      const person = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
      expect(person["@type"]).toBe("Person");
      expect(person.name).toBe("William Shiao");
      expect(person.url).toBe(SITE + route);
      expect(person.jobTitle.length).toBeGreaterThan(0);
      expect(person.sameAs).toEqual([
        "https://www.linkedin.com/in/william-shiao/",
        "https://github.com/williamshiao",
        "https://www.artstation.com/williamshiao",
      ]);
      expect(person.alumniOf.map((school: { name: string }) => school.name)).toEqual([
        "École de technologie supérieure",
        "Polytechnique Montréal",
      ]);
    }
  });

  test("sitemap lists every page with its translations; robots points to it", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual(ROUTES.map((route) => SITE + route).sort());
    expect(sitemap.match(/hreflang="x-default"/g)).toHaveLength(ROUTES.length);
    expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });

  test("the 404 page is not indexed", async ({ page }) => {
    const response = await page.goto("/no-such-page/");
    expect(response!.status()).toBe(404);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await content(page, 'meta[name="robots"]')).toBe("noindex");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });

  test("favicon set: SVG and a 180 px Apple touch icon", async ({ page, request }) => {
    await page.goto("/");
    const svg = await request.get((await href(page, 'link[rel="icon"][type="image/svg+xml"]'))!);
    expect(svg.headers()["content-type"]).toContain("image/svg+xml");
    const apple = await request.get((await href(page, 'link[rel="apple-touch-icon"]'))!);
    expect(pngSize(await apple.body())).toEqual({ width: 180, height: 180 });
  });
});
