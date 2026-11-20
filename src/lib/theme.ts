/**
 * Colors the map canvas draws with. A canvas cannot read CSS custom
 * properties cheaply per frame, so the values it needs are mirrored here from
 * the tokens in src/app/globals.css. Keep the two in step.
 */
export const INK = "#1c1a15";
export const INK_RGB = "28, 26, 21";
export const INK_FAINT = "#a59e8e";
export const PENDING = "#946410";
export const PAPER = "#f5f2ea";
export const SURFACE = "#fffdf8";
export const ACCENT = "#d5482b";
export const ACCENT_RGB = "213, 72, 43";

/** A person with no value for the attribute the map is colored by. */
export const NODE_NEUTRAL = "#aaa393";
/** People outside the current selection's neighborhood. */
export const NODE_DIM = "#dcd5c6";

/**
 * Muted, map-like tints for coloring people by an attribute. All are dark
 * enough for white initials and distinct from the accent, which is reserved
 * for the viewer and the selection.
 */
export const NODE_PALETTE = [
  "#4d6f9e", // slate blue
  "#5c8a62", // sage
  "#a9822f", // ochre
  "#7f5d97", // plum
  "#3d8580", // teal
  "#9a6a52", // umber
  "#73804a", // olive
  "#a15b7b", // mulberry
] as const;
