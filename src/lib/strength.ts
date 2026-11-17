import type { Category, Relationship } from "./types";

/**
 * How strongly a relationship is drawn.
 *
 * Closeness is private to each participant, so the shared graph cannot use it:
 * every relationship gets the same neutral weight, and the layout is driven by
 * who is connected to whom, never by how close anyone is. The one exception is
 * personal: a member's own rated relationships are drawn with their own
 * closeness, which only they receive.
 */

/** Weight of every relationship the viewer has no private rating for. */
export const NEUTRAL_STRENGTH = 0.5;

function clampStrength(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Map a 1..5 closeness level to a clamped 0..1 strength. */
export function strengthFromCategory(category: Category): number {
  return clampStrength((category - 1) / 4);
}

/**
 * Strength used to draw a relationship for the signed-in viewer: their own
 * closeness when they have rated it, otherwise neutral.
 */
export function visualStrength(relationship: Pick<Relationship, "mine">): number {
  const closeness = relationship.mine?.closeness;
  return closeness == null ? NEUTRAL_STRENGTH : strengthFromCategory(closeness);
}
