/**
 * The map is a canvas, which cannot use CSS classes, so it reads the same
 * color variables as the rest of the interface. They are all defined in one
 * place: src/app/globals.css.
 */
const MAP_COLORS = ["map", "ink", "muted", "dot", "accent", "accent-strong"] as const;

export type MapColors = Record<(typeof MAP_COLORS)[number], string>;

export function readMapColors(element: Element): MapColors {
  const style = getComputedStyle(element);
  return Object.fromEntries(
    MAP_COLORS.map((name) => [name, style.getPropertyValue(`--color-${name}`).trim()]),
  ) as MapColors;
}
