/**
 * Where things go on the map, as pure functions: how large dots and their tap
 * targets are, which names fit, and which camera shows a group of people.
 * Kept free of React and canvas APIs so they can be unit tested.
 */

import type { Category } from "./types";

/** What the map is centered on, and how far in it is zoomed. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 4;

/** Dot radii in screen px at zoom 1. */
export const DOT = { me: 14, known: 9.5, other: 7.5 } as const;
const CLOSE_DOT: Record<Category, number> = { 1: 8.5, 2: 10, 3: 11.5, 4: 13, 5: 15 };
/** The largest a dot gets, for anything that has to leave room for one. */
export const LARGEST_DOT = CLOSE_DOT[5];

/** Someone I know: larger the closer I said we are, or in between if I haven't said. */
export function knownDot(closeness: Category | null): number {
  return closeness ? CLOSE_DOT[closeness] : DOT.known;
}

/** Dots grow with the map but more slowly, so zooming in makes room for names. */
export function dotRadius(base: number, zoom: number): number {
  return base * Math.sqrt(Math.min(2, Math.max(0.35, zoom)));
}

/**
 * Radius of a dot's pointer target, in map units: 22 screen px (a 44px
 * target), but no more than half way to the nearest dot, so a tap picks the
 * dot under the finger. Never smaller than the dot itself.
 */
export function hitRadius(zoom: number, dotPx: number, nearestDistance = Infinity): number {
  return Math.max((dotPx + 2) / zoom, Math.min(22 / zoom, nearestDistance / 2));
}

/** Screen px a name takes below or above its dot. */
export const NAME_HEIGHT = 17;
const NAME_GAP = 3;

/** A dot on screen, and the name that goes with it. */
export interface NamedDot {
  /** Center and radius in px. */
  x: number;
  y: number;
  r: number;
  /** Width of the name in px. */
  width: number;
  /** A name may cover dots of a lower rank, but never one of its own or higher. */
  rank: number;
  /** Show the name even where something is in the way. */
  always?: boolean;
}

export type Box = readonly [left: number, top: number, right: number, bottom: number];

/** Boxes filed by the squares they touch, so each is only compared to its neighbors. */
function boxIndex(cell = 64) {
  const filed = new Map<string, Box[]>();
  const squares = ([left, top, right, bottom]: Box) => {
    const keys: string[] = [];
    for (let col = Math.floor(left / cell); col * cell < right; col++) {
      for (let row = Math.floor(top / cell); row * cell < bottom; row++) keys.push(`${col}:${row}`);
    }
    return keys;
  };
  return {
    add(box: Box) {
      for (const key of squares(box)) {
        const list = filed.get(key);
        if (list) list.push(box);
        else filed.set(key, [box]);
      }
    },
    overlaps(box: Box) {
      const [left, top, right, bottom] = box;
      return squares(box).some((key) => filed.get(key)?.some(
        ([l, t, r, b]) => left < r && right > l && top < b && bottom > t,
      ));
    },
  };
}

/** The space a name takes under (1) or above (-1) its dot. */
export function nameBox({ x, y, r, width }: NamedDot, side: 1 | -1): Box {
  const top = side === 1 ? y + r + NAME_GAP : y - r - NAME_GAP - NAME_HEIGHT;
  return [x - width / 2, top, x + width / 2, top + NAME_HEIGHT];
}

/**
 * Which names fit: under the dot (1), above it (-1), or not shown (0). Takes
 * dots in order of importance, highest rank first. Names never overlap,
 * except for those that must always show.
 */
export function placeNames(dots: readonly NamedDot[]): (1 | -1 | 0)[] {
  const taken = boxIndex();
  let reserved = 0;
  return dots.map((dot) => {
    for (; reserved < dots.length && dots[reserved].rank >= dot.rank; reserved++) {
      const { x, y, r } = dots[reserved];
      taken.add([x - r, y - r, x + r, y + r]);
    }
    const side = !taken.overlaps(nameBox(dot, 1)) ? 1 : !taken.overlaps(nameBox(dot, -1)) ? -1 : dot.always ? 1 : 0;
    if (side) taken.add(nameBox(dot, side));
    return side;
  });
}

/** Screen px kept clear around a framed group. */
const MARGIN = 20;

export interface FitInput {
  /** People to keep in view, with the width in px of the name under each. */
  people: readonly { x: number; y: number; width: number }[];
  /** Size in px of the area to fit them into. */
  width: number;
  height: number;
  /** Keep this point in the middle instead of the middle of the group. */
  center?: { x: number; y: number };
  maxZoom?: number;
}

/** The closest camera that shows every person in the group, names included. */
export function fitView({ people, width, height, center, maxZoom = MAX_ZOOM }: FitInput): Camera {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { x, y } of people) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const x = center?.x ?? (people.length ? (left + right) / 2 : 0);
  const y = center?.y ?? (people.length ? (top + bottom) / 2 : 0);

  // On a very small area, keep at least a quarter of it usable.
  const room = (size: number, beside: number) => Math.max(size / 2 - MARGIN - beside, size / 8);
  const roomY = room(height, NAME_HEIGHT + LARGEST_DOT);
  let zoom = maxZoom;
  for (const person of people) {
    zoom = Math.min(zoom,
      room(width, Math.max(person.width / 2, LARGEST_DOT)) / Math.abs(person.x - x),
      roomY / Math.abs(person.y - y));
  }
  return { x, y, zoom: Math.max(MIN_ZOOM, zoom) };
}

/**
 * The camera part of the way (`t`, 0 to 1) from one view to another. Zoom
 * changes by a constant ratio, and the center moves so that whatever both
 * views show glides in a straight line instead of swinging past.
 */
export function viewBetween(from: Camera, to: Camera, t: number): Camera {
  const zoom = from.zoom * (to.zoom / from.zoom) ** t;
  const span = 1 / to.zoom - 1 / from.zoom;
  const s = Math.abs(span) * from.zoom < 1e-3 ? t : (1 / zoom - 1 / from.zoom) / span;
  return { x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, zoom };
}
