import { endpointId, lineWidth, type ForceGraphData, type GraphNode } from "@/lib/graph";
import { DOT, dotRadius, knownDot, nameBox, placeNames, type Box } from "@/lib/graph-view";
import { readMapColors, type MapColors } from "@/lib/theme";
import { myCloseness, type Relationship } from "@/lib/types";

interface Dot {
  id: string;
  name: string;
  /** Where the simulation has put them. */
  at: GraphNode;
  size: number;
  /** 0 for most people, 1 for people I know, higher for me and whoever is in focus. */
  rank: number;
  /** Me and the people I know are drawn in the accent color. */
  mine: boolean;
  joined: boolean;
}

interface Line {
  a: GraphNode;
  b: GraphNode;
  mine: boolean;
  confirmed: boolean;
  width: number;
}

export interface Scene {
  /** Least important first: later dots are drawn on top and named first. */
  dots: readonly Dot[];
  lines: readonly Line[];
  meId: string | null;
  selectedId: string | null;
  hoveredId: string | null;
  /** The selected person and everyone they know; the rest of the map fades back. */
  near: ReadonlySet<string> | null;
}

/** Combine who people are (`graph`) with where they stand (`placed`) and how close I am to them (`ties`). */
export function buildScene(
  graph: ForceGraphData,
  placed: ForceGraphData,
  ties: ReadonlyMap<string, Relationship>,
  meId: string | null,
  selectedId: string | null,
  hoveredId: string | null,
): Scene {
  const position = new Map(placed.nodes.map((node) => [node.id, node]));
  const degree = new Map<string, number>();
  const known = new Set<string>();
  const near = selectedId && position.has(selectedId) ? new Set([selectedId]) : null;

  const lines = graph.links.flatMap((link): Line[] => {
    const from = endpointId(link.source), to = endpointId(link.target);
    const a = position.get(from), b = position.get(to);
    if (!a || !b) return [];
    for (const [id, other] of [[from, to], [to, from]]) {
      degree.set(id, (degree.get(id) ?? 0) + 1);
      if (id === meId && link.confirmed) known.add(other);
      if (id === selectedId) near?.add(other);
    }
    const mine = from === meId || to === meId;
    return [{ a, b, mine, confirmed: link.confirmed, width: lineWidth(link.strength) }];
  });

  const dots = graph.nodes.flatMap(({ id, name, claimed }): Dot[] => {
    const at = position.get(id);
    if (!at) return [];
    const me = id === meId;
    const tie = known.has(id) ? ties.get(id) : undefined;
    return [{
      id, at,
      name: me ? "You" : name.length > 28 ? `${name.slice(0, 27).trimEnd()}…` : name,
      size: me ? DOT.me : tie ? knownDot(myCloseness(tie)) : DOT.other,
      rank: me ? 4 : id === selectedId ? 3 : id === hoveredId ? 2 : known.has(id) ? 1 : 0,
      mine: me || known.has(id),
      joined: claimed,
    }];
  }).sort((a, b) => a.rank - b.rank || (degree.get(a.id) ?? 0) - (degree.get(b.id) ?? 0));

  return { dots, lines, meId, selectedId, hoveredId, near };
}

const nameSize = (dot: Dot) => (dot.rank ? 13 : 12);
const nameFont = (dot: Dot, size: number, family: string) => `${dot.rank ? 600 : 500} ${size}px ${family}`;

/** What the canvas needs from the page's styles: colors, the font, and text widths. */
export interface Look {
  colors: MapColors;
  family: string;
  nameWidth: (dot: Dot) => number;
}

export function readLook(element: Element): Look {
  const family = getComputedStyle(element).fontFamily;
  const ctx = document.createElement("canvas").getContext("2d")!;
  const widths = new Map<string, number>();
  return {
    colors: readMapColors(element),
    family,
    nameWidth(dot) {
      const key = nameSize(dot) + dot.name;
      let width = widths.get(key);
      if (width === undefined) {
        ctx.font = nameFont(dot, nameSize(dot), family);
        widths.set(key, width = ctx.measureText(dot.name).width + 6);
      }
      return width;
    },
  };
}

/** Where each name was drawn, in px from the middle of the simulation, so names can be tapped too. */
export type NameBoxes = Map<string, Box>;

/** The lines of whoever is pointed at, or else of whoever is selected. */
export function shownLines({ lines, hoveredId, selectedId }: Scene): Line[] {
  const id = hoveredId ?? selectedId;
  return lines.filter((line) => line.a.id === id || line.b.id === id);
}

/** Paint one frame. The context is already moved and scaled to the camera. */
export function drawMap(ctx: CanvasRenderingContext2D, zoom: number, scene: Scene, { colors, family, nameWidth }: Look): NameBoxes {
  const { dots, meId, selectedId, hoveredId, near } = scene;
  const px = 1 / zoom; // One screen pixel in map units.

  const stroke = (path: Path2D, color: string, alpha: number, width: number, dash: number[] = []) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width * px;
    ctx.setLineDash(dash.map((length) => length * px));
    ctx.stroke(path);
  };
  const circle = (x: number, y: number, r: number) => {
    const path = new Path2D();
    path.arc(x, y, r, 0, 2 * Math.PI);
    return path;
  };
  const extend = (path: Path2D, { a, b }: Line) => {
    path.moveTo(a.x ?? 0, a.y ?? 0);
    path.lineTo(b.x ?? 0, b.y ?? 0);
    return path;
  };

  // All the lines at once are a tangle, so only one person's are drawn. Mine are
  // in the accent color, as thick as we are close, and dashed until confirmed.
  for (const line of shownLines(scene)) {
    const path = extend(new Path2D(), line);
    if (!line.mine) stroke(path, colors.ink, 0.5, 1.5);
    else if (line.confirmed) stroke(path, colors.accent, 1, line.width);
    else stroke(path, colors.accent, 1, 1.5, [5, 4]);
  }

  const inView = (id: string) => !near || near.has(id) || id === hoveredId;
  for (const dot of dots) {
    const x = dot.at.x ?? 0, y = dot.at.y ?? 0;
    const r = dotRadius(dot.size, zoom) * px;
    const alpha = inView(dot.id) ? 1 : 0.22;
    if (dot.id === meId) {
      ctx.globalAlpha = alpha * 0.2;
      ctx.fillStyle = colors.accent;
      ctx.fill(circle(x, y, r + 6 * px));
    }
    const shape = circle(x, y, r);
    // A rim of map color keeps a dot apart from the lines that end at it.
    stroke(shape, colors.map, alpha, 4);
    ctx.fillStyle = !dot.joined ? colors.map : dot.mine ? colors.accent : colors.dot;
    ctx.fill(shape);
    if (!dot.joined) stroke(shape, colors.accent, alpha, 1.5, [3, 2.5]);
    if (dot.id === selectedId) stroke(circle(x, y, r + (dot.id === meId ? 6 : 4) * px), colors.ink, 1, 2);
    else if (dot.id === hoveredId) stroke(circle(x, y, r + 4 * px), colors.ink, 0.35, 1.5);
  }

  const named = dots.filter((dot) => inView(dot.id)).reverse().map((dot) => ({
    dot,
    x: (dot.at.x ?? 0) * zoom,
    y: (dot.at.y ?? 0) * zoom,
    r: dotRadius(dot.size, zoom),
    width: nameWidth(dot),
    rank: dot.rank,
    always: dot.rank > 1,
  }));
  const sides = placeNames(named);

  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colors.map;
  ctx.lineWidth = 4 * px;
  const boxes: NameBoxes = new Map();
  // Least important first again, so the names that always show end up on top.
  for (let i = named.length - 1; i >= 0; i--) {
    const side = sides[i];
    if (!side) continue;
    const { dot, x } = named[i];
    const box = nameBox(named[i], side);
    boxes.set(dot.id, box);
    const y = (box[1] + box[3]) / 2;
    ctx.font = nameFont(dot, nameSize(dot) * px, family);
    ctx.strokeText(dot.name, x * px, y * px);
    ctx.fillStyle = dot.id === meId ? colors["accent-strong"] : dot.rank ? colors.ink : colors.muted;
    ctx.fillText(dot.name, x * px, y * px);
  }
  return boxes;
}
