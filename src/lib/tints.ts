/** The five pastel tokens (see global.css), and the one each destination
 * keeps everywhere: its hero shape, its section marker and its chips. */
export const TINTS = ["pink", "lilac", "blue", "mint", "sand"] as const;
export type Tint = (typeof TINTS)[number];

export const DESTINATION_TINT = {
  work: "lilac",
  about: "blue",
  art: "mint",
  contact: "pink",
} as const satisfies Record<string, Tint>;

export type Destination = keyof typeof DESTINATION_TINT;

/** For inline SVG and style attributes. */
export function tintVar(tint: Tint): string {
  return `var(--color-pastel-${tint})`;
}

/** Full class names, so Tailwind can see them. */
export const TINT_BG: Record<Tint, string> = {
  pink: "bg-pastel-pink",
  lilac: "bg-pastel-lilac",
  blue: "bg-pastel-blue",
  mint: "bg-pastel-mint",
  sand: "bg-pastel-sand",
};
