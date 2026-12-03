/**
 * Makes the 1200x630 link-preview image for every built page, plus the
 * 180 px Apple touch icon, from the site's own tokens and fonts.
 *
 *   npm run og
 *
 * Builds first, renders into public/ (committed) and dist/ (so the current
 * build has them too), and writes public/og/manifest.json, which the tests
 * use to catch a preview that no longer matches its page.
 */
import { chromium, type Page } from "@playwright/test";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { DESTINATION_TINT, TINTS, type Tint } from "../src/lib/tints.ts";

const DIST = "dist";
const PUBLIC = "public";
const ORIGIN = "http://og.local";
const MIME: Record<string, string> = {
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".html": "text/html",
};

interface Preview {
  image: string;
  lang: string;
  eyebrow: string;
  title: string;
  description: string;
  tint: Tint;
}

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name === "index.html" ? [path] : [];
  });
}

const attr = (html: string, pattern: RegExp) => {
  const match = html.match(pattern);
  if (!match) throw new Error(`Not found: ${pattern}`);
  return match[1].replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"');
};
const meta = (html: string, property: string) =>
  attr(html, new RegExp(`<meta (?:property|name)="${property}" content="([^"]*)"`));

function readPreview(file: string): Preview {
  const html = readFileSync(file, "utf8");
  const image = new URL(meta(html, "og:image")).pathname;
  const route = new URL(meta(html, "og:url")).pathname.replace(/^\/fr\//, "/");
  const [title] = meta(html, "og:title").split(" · ");
  const siteName = meta(html, "og:site_name");
  const person = html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/);
  // Home: the name is the title, so the roles go above it.
  const eyebrow = person ? (JSON.parse(person[1]).jobTitle as string[]).join(" · ") : siteName;
  const destination = (Object.keys(DESTINATION_TINT) as (keyof typeof DESTINATION_TINT)[]).find((d) =>
    route.startsWith(`/${d}`),
  );
  return {
    image,
    lang: attr(html, /<html lang="([^"]+)"/),
    eyebrow,
    title,
    description: meta(html, "og:description"),
    tint: DESTINATION_TINT[destination ?? "work"],
  };
}

/** The site's own stylesheet and @font-face blocks, so the card uses its tokens and fonts. */
function siteHead(): string {
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  const styles = html.match(/<style>@font-face[\s\S]*?<\/style>/g) ?? [];
  const sheets = html.match(/<link rel="stylesheet" href="[^"]+"[^>]*>/g) ?? [];
  return [...sheets, ...styles].join("\n");
}

function cardHtml(head: string, p: Preview): string {
  const others = TINTS.filter((t) => t !== p.tint);
  const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const shape = (style: string, tint: Tint, radius: string) =>
    `<div style="position:absolute;${style};background:var(--color-pastel-${tint});border-radius:${radius}"></div>`;
  const titleSize = p.title.length > 34 ? 60 : 76;
  return `<!doctype html><html lang="${p.lang}"><head><meta charset="utf-8">${head}</head>
<body style="margin:0">
<div id="card" style="position:relative;width:1200px;height:630px;overflow:hidden;background:var(--color-canvas);font-family:var(--font-body);color:var(--color-ink)">
  ${shape("right:-60px;top:-50px;width:380px;height:380px;transform:rotate(-14deg)", p.tint, "72px")}
  ${shape("right:250px;bottom:-90px;width:230px;height:230px", others[0], "50%")}
  ${shape("right:70px;bottom:80px;width:130px;height:130px;transform:rotate(18deg)", others[2], "28px")}
  <div style="position:absolute;left:80px;top:80px;width:700px">
    <p style="margin:0;font-family:var(--font-display);font-weight:600;font-size:24px;letter-spacing:0.08em;text-transform:uppercase;color:var(--color-ink-soft)">${escape(p.eyebrow)}</p>
    <h1 style="margin:24px 0 0;font-family:var(--font-display);font-weight:600;font-size:${titleSize}px;line-height:1.05;letter-spacing:-0.01em">${escape(p.title)}</h1>
    <p style="margin:28px 0 0;font-size:28px;line-height:1.4;color:var(--color-ink-soft);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${escape(p.description)}</p>
  </div>
  <div style="position:absolute;left:80px;bottom:64px;display:flex;align-items:center;gap:16px">
    <img src="/ditto.svg" width="44" height="44" alt="">
    <span style="font-family:var(--font-display);font-weight:600;font-size:26px;color:var(--color-accent-text)">williamshiao.github.io</span>
  </div>
</div></body></html>`;
}

const iconHtml = (head: string) => `<!doctype html><html><head>${head}</head><body style="margin:0">
<div id="card" style="width:180px;height:180px;display:grid;place-items:center;background:var(--color-pastel-lilac)">
  <img src="/ditto.svg" width="124" height="124" alt="">
</div></body></html>`;

async function render(page: Page, html: string, out: string) {
  await page.route(`${ORIGIN}/__card`, (route) =>
    route.fulfill({ body: html, contentType: "text/html; charset=utf-8" }),
  );
  await page.goto(`${ORIGIN}/__card`);
  await page.evaluate(() => document.fonts.ready);
  for (const root of [PUBLIC, DIST]) {
    mkdirSync(dirname(join(root, out)), { recursive: true });
  }
  await page.locator("#card").screenshot({ path: join(PUBLIC, out) });
  copyFileSync(join(PUBLIC, out), join(DIST, out));
  await page.unroute(`${ORIGIN}/__card`);
}

async function main() {
  const previews = htmlFiles(DIST).map(readPreview);
  const head = siteHead();
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light" });
  // Serve the built site's CSS, fonts and icon to the card.
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    route.fulfill({ path: join(DIST, path), contentType: MIME[extname(path)] ?? "application/octet-stream" });
  });
  for (const preview of previews) {
    await render(page, cardHtml(head, preview), preview.image);
    console.log(`${preview.image}  ${preview.title}`);
  }
  await render(page, iconHtml(head), "apple-touch-icon.png");
  await browser.close();

  const manifest = Object.fromEntries(
    previews
      .sort((a, b) => a.image.localeCompare(b.image))
      .map(({ image, title, description }) => [image, { title, description }]),
  );
  writeFileSync(join(PUBLIC, "og", "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
}

await main();
