export function panelBackgroundTint(accentColor: string): string {
  return `color-mix(in srgb, ${accentColor} 10%, var(--color-surface))`;
}
