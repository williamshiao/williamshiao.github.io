/**
 * Absolute URLs and link-preview data shared by the page head, the sitemap
 * and the preview-image script (scripts/og-images.ts).
 */
import { caseStudies } from "../data/caseStudies";
import { localizePath } from "../i18n/paths";
import type { Lang } from "../i18n/strings";

export const SITE_URL = "https://williamshiao.github.io";

/** Every indexable page, as written for English. */
export const PAGE_PATHS = ["/", "/about", "/art", ...caseStudies.map((study) => `/work/${study.slug}`)];

/** Open Graph locales; the site is written for Montréal. */
export const OG_LOCALE: Record<Lang, string> = { en: "en_CA", fr: "fr_CA" };

/** The address a page is served at. GitHub Pages serves each page as a
 * folder, so the canonical form ends in a slash (no redirect). */
export function pageUrl(lang: Lang, path: string, site: URL | string = SITE_URL): string {
  const localized = localizePath(lang, path);
  return new URL(localized.endsWith("/") ? localized : `${localized}/`, site).href;
}

/** The 1200x630 preview image for a page (made by `npm run og`). */
export function ogImagePath(lang: Lang, path: string): string {
  return `/og/${lang}${path === "/" ? "/home" : path}.png`;
}
