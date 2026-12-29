import { endpointId, type ForceGraphData, type GraphNode } from "./graph";

/**
 * The simulation owns coordinates. Names, private closeness, and selection
 * live in the drawn graph and never need a new simulation, so the previous
 * layout is returned unless people or lines came or went. The viewer holds
 * the middle; everyone else settles around them.
 */
export function reconcileLayout(next: ForceGraphData, previous?: ForceGraphData, meId?: string | null): ForceGraphData {
  const oldNodes = new Map(previous?.nodes.map(node => [node.id, node]));
  const oldLinks = new Map(previous?.links.map(link => [link.id, link]));
  const changed = new Set<string>();
  const attachment = new Map<string, GraphNode>();
  for (const link of next.links) {
    const a = endpointId(link.source);
    const b = endpointId(link.target);
    const old = oldLinks.get(link.id);
    if (old && endpointId(old.source) === a && endpointId(old.target) === b) {
      oldLinks.delete(link.id);
      continue;
    }
    changed.add(a);
    changed.add(b);
    if (oldNodes.has(a)) attachment.set(b, oldNodes.get(a)!);
    if (oldNodes.has(b)) attachment.set(a, oldNodes.get(b)!);
  }
  for (const removed of oldLinks.values()) {
    changed.add(endpointId(removed.source));
    changed.add(endpointId(removed.target));
  }
  if (previous && !changed.size && next.nodes.length === oldNodes.size &&
      next.nodes.every(node => oldNodes.has(node.id))) return previous;

  const nodes = next.nodes.map((node, index) => {
    const old = oldNodes.get(node.id);
    if (old) {
      const { x, y } = old;
      const free = changed.has(node.id) && node.id !== meId;
      return { ...node, x, y, vx: 0, vy: 0, fx: free ? undefined : x, fy: free ? undefined : y };
    }
    if (node.id === meId) return { ...node, x: 0, y: 0, fx: 0, fy: 0 };
    const anchor = attachment.get(node.id);
    if (!anchor) return { ...node };
    const angle = index * 2.4;
    return { ...node, x: (anchor.x ?? 0) + 48 * Math.cos(angle), y: (anchor.y ?? 0) + 48 * Math.sin(angle) };
  });
  return { nodes, links: next.links.map(link => ({ ...link, source: endpointId(link.source), target: endpointId(link.target) })) };
}

/**
 * Pulls everyone toward the middle, so people with few connections (or none)
 * stay on the map. A stronger pull along one axis flattens the map that way.
 */
export function gravity(pullX: number, pullY: number) {
  let nodes: GraphNode[] = [];
  const force = (alpha: number) => {
    for (const node of nodes) {
      node.vx = (node.vx ?? 0) - (node.x ?? 0) * pullX * alpha;
      node.vy = (node.vy ?? 0) - (node.y ?? 0) * pullY * alpha;
    }
  };
  force.initialize = (all: GraphNode[]) => { nodes = all; };
  return force;
}

/** Freeze settled landmarks. During a drag only the neighbors need to settle. */
export function anchorLayout(nodes: GraphNode[], mobileIds?: Set<string>) {
  for (const node of nodes) {
    const free = mobileIds?.has(node.id);
    node.fx = free ? undefined : node.x;
    node.fy = free ? undefined : node.y;
  }
}

/** A local grid for one pointer-canvas paint. Only gaps smaller than the
 * desired hit diameter can constrain a target, including across cell edges. */
export function hitSpacing(nodes: GraphNode[], diameter: number) {
  const cells = new Map<string, GraphNode[]>();
  const key = (col: number, row: number) => col + ":" + row;
  for (const node of nodes) {
    const cell = key(Math.floor((node.x ?? 0) / diameter), Math.floor((node.y ?? 0) / diameter));
    const bucket = cells.get(cell);
    if (bucket) bucket.push(node);
    else cells.set(cell, [node]);
  }
  return (node: GraphNode) => {
    const x = node.x ?? 0, y = node.y ?? 0;
    const col = Math.floor(x / diameter), row = Math.floor(y / diameter);
    let best = diameter * diameter;
    for (let i = col - 1; i <= col + 1; i++) {
      for (let j = row - 1; j <= row + 1; j++) {
        for (const other of cells.get(key(i, j)) ?? []) {
          if (other === node) continue;
          best = Math.min(best, ((other.x ?? 0) - x) ** 2 + ((other.y ?? 0) - y) ** 2);
        }
      }
    }
    return Math.sqrt(best);
  };
}

/** Resolve a discrete tap against the current positions. The dot whose edge is
 * nearest wins, so a small dot can't take a tap inside a large one. Equidistant
 * targets use draw order, and an empty patch of canvas remains available for panning. */
export function nearestTap(nodes: readonly GraphNode[], x: number, y: number, radius: number,
  dotRadius: (node: GraphNode) => number = () => 0) {
  let best = Infinity;
  let target: GraphNode | undefined;
  for (const node of nodes) {
    if (node.x == null || node.y == null) continue;
    const distance = Math.hypot(node.x - x, node.y - y);
    const gap = distance - dotRadius(node);
    if (distance <= radius && gap <= best) {
      target = node;
      best = gap;
    }
  }
  return target;
}
