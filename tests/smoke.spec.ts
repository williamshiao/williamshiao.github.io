/**
 * P6.1 smoke tests: every route loads cleanly, every header link resolves,
 * the language link lands on the same page, and the keyboard reaches every
 * header control. These also run in Firefox, WebKit and the mobile projects.
 */
import { test, expect, type Page } from "@playwright/test";
import { ROUTES } from "./routes";

const NAV = "header nav";
const otherLanguage = (route: string) =>
  route.startsWith("/fr/") ? route.replace(/^\/fr\//, "/") : route === "/" ? "/fr/" : `/fr${route}`;

/** Collects console errors, uncaught exceptions and failed requests. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`uncaught: ${error.message}`));
  page.on("requestfailed", (request) => errors.push(`failed: ${request.url()}`));
  return errors;
}

for (const route of ROUTES) {
  test.describe(route, () => {
    test("loads with no errors", async ({ page }) => {
      const errors = watchErrors(page);
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(errors).toEqual([]);
    });

    test("every header link resolves, anchors included", async ({ page, request }) => {
      await page.goto(route);
      const hrefs = await page
        .locator(`${NAV} a[href]`)
        .evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
      expect(hrefs.length).toBe(6); // home, Work, About, Art, resume, language
      for (const href of hrefs) {
        const url = new URL(href);
        const response = await request.get(url.pathname);
        expect(response.status(), href).toBe(200);
        if (url.hash) expect(await response.text(), href).toContain(`id="${url.hash.slice(1)}"`);
      }
    });

    test("the language link lands on the same page in the other language", async ({ page }) => {
      await page.goto(route);
      await page.locator(`${NAV} a[hreflang]:not([href$=".pdf"])`).click();
      await expect(page).toHaveURL(new RegExp(`${otherLanguage(route).replaceAll("/", "\\/")}$`));
      await expect(page.locator("html")).toHaveAttribute("lang", route.startsWith("/fr/") ? "en" : "fr");
      await expect(page.locator("h1")).toHaveCount(1);
    });
  });
}

/** Tabs until every header control has had focus, or gives up after `max` presses. */
async function tabThroughHeader(page: Page, max = 20): Promise<string[]> {
  const controls = await page.locator(`${NAV} :is(a, button):visible`).count();
  const reached = new Set<string>();
  for (let i = 0; i <= max && reached.size < controls; i++) {
    const id = await page.evaluate((nav) => {
      const el = document.activeElement;
      if (!el?.closest(nav)) return null;
      return el.getAttribute("href") ?? el.textContent!.trim();
    }, NAV);
    if (id) reached.add(id);
    if (reached.size < controls) await page.keyboard.press("Tab");
  }
  expect(reached.size, [...reached].join(", ")).toBe(controls);
  return [...reached];
}

test.describe("keyboard reaches every header control", () => {
  test.describe("desktop", () => {
    test.use({ viewport: { width: 1440, height: 900 } });
    for (const route of ROUTES) {
      test(route, async ({ page }) => {
        await page.goto(route);
        // Home, Work, About, Art, Resume, language, theme.
        expect(await tabThroughHeader(page)).toHaveLength(7);
      });
    }
  });

  test.describe("phone, through the menu", () => {
    test.use({ viewport: { width: 390, height: 844 } });
    for (const route of ["/", "/fr/work/team-mobile-app/"]) {
      test(route, async ({ page }) => {
        await page.goto(route);
        const menu = page.locator("[data-menu-button]");
        await menu.focus();
        await page.keyboard.press("Enter");
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await page.locator(`${NAV} a`).first().focus();
        // Home, Menu, Work, About, Art, Resume, language, theme.
        expect(await tabThroughHeader(page)).toHaveLength(8);
      });
    }
  });
});
