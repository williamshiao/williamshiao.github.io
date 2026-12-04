/**
 * One recipe for every raster image: AVIF and WebP with a JPEG fallback, at
 * the widths the brief asks for. Astro skips widths larger than the source.
 */
export const PICTURE_FORMATS = ["avif", "webp"] as const;
export const PICTURE_FALLBACK = "jpg" as const;
export const PICTURE_WIDTHS = [400, 800, 1600];
