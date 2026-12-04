import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROUTES } from "./routes";

const TOKEN_FILE = join("src", "styles", "global.css");
const COLOR_LITERAL =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|\b(?:text|bg|border|fill|stroke)-(?:white|black)\b/gi;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(astro|tsx?|css)$/.test(name) ? [path] : [];
  });
}

test("no color literals outside the token file (P3.1)", () => {
  const offenders = sourceFiles("src")
    .filter((file) => file !== TOKEN_FILE)
    .flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, i) => (line.match(COLOR_LITERAL) ? [`${file}:${i + 1}: ${line.trim()}`] : [])),
    );
  expect(offenders).toEqual([]);
});

const TYPE_SCALE = ["14px", "16px", "18px", "20px", "24px", "32px", "48px"];

test.describe("type scale and families (P3.2)", () => {
  for (const route of ROUTES) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      if (route === "/" || route === "/fr/") {
        await page.locator("[data-hero] svg text").first().waitFor({ state: "attached" });
      }
      const found = await page.evaluate(() => {
        const heroName = new Set(
          [...document.querySelectorAll("#hero-title, [data-hero] [aria-hidden='true']")].flatMap((el) => [
            el,
            ...el.querySelectorAll("*"),
          ]),
        );
        const visible = [...document.querySelectorAll("body *")].filter(
          (el) => !heroName.has(el) && (el as HTMLElement).innerText !== "" && el.getClientRects().length > 0,
        );
        const textNodes = [...document.querySelectorAll("body svg text")];
        return [...visible, ...textNodes].map((el) => {
          const style = getComputedStyle(el);
          return {
            size: style.fontSize, // Astro's font API names each self-hosted family "Name-<hash>".
            family: style.fontFamily
              .split(",")[0]
              .replace(/"/g, "")
              .trim()
              .replace(/-[0-9a-f]{16}$/, ""),
          };
        });
      });
      const offScale = [...new Set(found.map((f) => f.size))].filter((size) => !TYPE_SCALE.includes(size));
      expect(offScale).toEqual([]);
      const families = [...new Set(found.map((f) => f.family))].filter((f) => !["Inter", "Space Grotesk"].includes(f));
      // The Todo placeholder is the only monospace text, and it goes away with its content.
      expect(families.filter((f) => f !== "ui-monospace")).toEqual([]);
    });
  }
});

test("pages and sections compose components, not raw controls (P3.4)", () => {
  const offenders = [...sourceFiles(join("src", "views")), ...sourceFiles(join("src", "components", "home"))].flatMap(
    (file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, i) => (/<(a|button)\b/.test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [])),
  );
  expect(offenders).toEqual([]);
});

test.describe("motion tokens (P3.5)", () => {
  for (const [motion, expected] of [
    ["no-preference", "0.15s"],
    ["reduce", "0s"],
  ] as const) {
    test(`reducedMotion ${motion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto("/");
      const durations = await page.evaluate(() =>
        ["a[href='#work'].bg-accent", "[data-theme-toggle]"].map(
          (selector) => getComputedStyle(document.querySelector(selector)!).transitionDuration,
        ),
      );
      expect(durations).toEqual([expected, expected]);
    });
  }
});
