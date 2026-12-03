import type { Lang } from "./strings";

/** A route as written for English (`/`, `/about`, `/work/slug`), mapped to
 * the same route in `lang`. French lives under `/fr`. */
export function localizePath(lang: Lang, path: string): string {
  if (lang === "en") return path;
  return path === "/" ? "/fr/" : `/fr${path}`;
}

/** Resume PDF per language. */
export const RESUME_PATH: Record<Lang, string> = {
  en: "/resume-william-shiao.pdf",
  fr: "/fr/cv-william-shiao.pdf",
};
