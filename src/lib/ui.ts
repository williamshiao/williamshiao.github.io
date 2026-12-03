/** Class recipes for the shared components. Kept here, not in the .astro
 * files, so the React hero island draws its button the same way. Colors
 * are tokens only, so every recipe has its dark variant for free. */

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "md" | "sm";

const BUTTON_BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-medium transition-colors " +
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-active",
  secondary: "border border-ink-soft bg-surface text-ink hover:border-accent hover:text-accent-text active:bg-canvas",
  ghost: "text-ink hover:bg-line active:bg-line/60",
};

const BUTTON_SIZE: Record<ButtonSize, string> = {
  md: "px-6 text-base",
  sm: "px-4 text-sm sm:min-h-9",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return `${BUTTON_BASE} ${BUTTON_VARIANT[variant]} ${BUTTON_SIZE[size]}`;
}

/** Inline text link: accent text, underline that firms up on hover. */
export const LINK_CLASSES =
  "inline-flex min-h-11 items-center font-medium text-accent-text underline decoration-accent/40 decoration-2 " +
  "underline-offset-4 transition-colors hover:decoration-accent active:text-accent-active sm:min-h-6 " +
  "aria-disabled:pointer-events-none aria-disabled:text-ink-soft aria-disabled:no-underline";

/** Square icon or short-label control in the header. */
export const ICON_BUTTON_CLASSES =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md font-medium text-ink transition-colors " +
  "hover:bg-line active:bg-line/60 disabled:pointer-events-none disabled:opacity-50 sm:min-h-9 sm:min-w-9";

/** A bordered surface; interactive cards add CARD_INTERACTIVE. */
export const CARD_CLASSES = "rounded-2xl border border-line bg-surface";
export const CARD_INTERACTIVE = "transition-colors hover:border-accent active:bg-canvas";
