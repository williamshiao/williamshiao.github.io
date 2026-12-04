import type { Lang } from "./strings";

/** A route as written for English (`/`, `/about`, `/work/slug`), mapped to
 * the same route in `lang`. French lives under `/fr`. Pages are folders on
 * GitHub Pages, so the result ends in a slash: no redirect on every click. */
export function localizePath(lang: Lang, path: string): string {
  const prefixed = lang === "en" || path === "/" ? (lang === "en" ? path : "/fr/") : `/fr${path}`;
  return prefixed.endsWith("/") ? prefixed : `${prefixed}/`;
}

/** Resume PDF per language. Only the English resume is current, so French
 * links to it too and says so (see `resumeNote`).
 * TODO(WILLIAM): add /fr/cv-william-shiao.pdf once the French CV is updated. */
export const RESUME_PATH: Record<Lang, string> = {
  en: "/resume-william-shiao.pdf",
  fr: "/resume-william-shiao.pdf",
};

/** The language the resume PDF is written in. */
export const RESUME_LANG: Lang = "en";
