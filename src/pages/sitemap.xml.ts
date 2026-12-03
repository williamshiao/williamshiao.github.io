import type { APIRoute } from "astro";
import { LANGS } from "../i18n/strings";
import { PAGE_PATHS, pageUrl } from "../lib/seo";

/** Every page in both languages, each listing its translations. */
export const GET: APIRoute = ({ site }) => {
  const entries = PAGE_PATHS.flatMap((path) =>
    LANGS.map((lang) => {
      const alternates = [
        ...LANGS.map((alt) => ({ hreflang: alt, href: pageUrl(alt, path, site) })),
        { hreflang: "x-default", href: pageUrl("en", path, site) },
      ]
        .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"/>`)
        .join("\n");
      return `  <url>\n    <loc>${pageUrl(lang, path, site)}</loc>\n${alternates}\n  </url>`;
    }),
  );
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
