import { visualStrength } from "./strength";
import {
  myCloseness,
  type GraphData,
  type Person,
  type Relationship,
} from "./types";

/**
 * The node/link shapes consumed by react-force-graph-2d. The force simulation
 * mutates these objects in place (adding x, y, vx, vy), so they are plain
 * objects distinct from our immutable domain model.
 */
export interface GraphNode {
  id: string;
  name: string;
  claimed: boolean;
  // Mutated by the force simulation at runtime:
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number;
  fy?: number;
}

export interface GraphLink {
  id: string;
  source: string | GraphNode;
  target: string | GraphNode;
  /**
   * Visual strength, 0..1, used for width and opacity only. Neutral for every
   * link except the viewer's own rated relationships.
   */
  strength: number;
  /** Whether both people acknowledge the relationship. */
  confirmed: boolean;
}

export interface ForceGraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

/** Line width in canvas units, scaled moderately by strength. */
export function linkWidth(strength: number): number {
  return 0.6 + strength * 4.4; // ~0.6 (weak) .. 5 (strong)
}

/** Line opacity, scaled by strength so weak ties recede. */
export function linkOpacity(strength: number): number {
  return 0.18 + strength * 0.62; // ~0.18 (weak) .. 0.8 (strong)
}

/**
 * A desired link distance for a strength. The canvas calls this with the
 * neutral strength for every link, so the layout reflects structure only.
 */
export function linkDistance(strength: number): number {
  return 160 - strength * 90; // 160 (weak) .. 70 (strong)
}

/** d3 link force strength for a strength; see linkDistance. */
export function linkForceStrength(strength: number): number {
  return 0.08 + strength * 0.22; // 0.08 .. 0.30, kept gentle to avoid clumping
}

/** Map our domain graph into the force-graph node/link shape. */
export function toForceGraphData(
  data: GraphData,
  previous?: ForceGraphData,
): ForceGraphData {
  const previousNodes = new Map(previous?.nodes.map((node) => [node.id, node]));
  const count = data.people.length;
  const nodes: GraphNode[] = data.people.map((p: Person, index) => {
    const previousNode = previousNodes.get(p.id);
    // Seed every new node away from the origin. react-force-graph otherwise
    // paints all undefined positions at (0, 0) before its first simulation
    // ticks, producing a visibly crushed initial graph.
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    const radius = count <= 1 ? 0 : 45 + 18 * Math.sqrt(index);
    return {
      id: p.id,
      name: p.name,
      claimed: p.claimed,
      x: previousNode?.x ?? Math.cos(angle) * radius,
      y: previousNode?.y ?? Math.sin(angle) * radius,
      vx: previousNode?.vx ?? 0,
      vy: previousNode?.vy ?? 0,
    };
  });

  const nodeIds = new Set(nodes.map((n) => n.id));

  const links: GraphLink[] = data.relationships
    .filter(
      (r: Relationship) =>
        nodeIds.has(r.personAId) && nodeIds.has(r.personBId),
    )
    .map((r: Relationship) => ({
      id: r.id,
      source: r.personAId,
      target: r.personBId,
      strength: visualStrength(r),
      confirmed: r.confirmed,
    }));

  return { nodes, links };
}

/** Resolve a link endpoint to a node id, whether it is a string or object. */
export function endpointId(endpoint: string | GraphNode): string {
  return typeof endpoint === "object" ? endpoint.id : endpoint;
}

/** Visible one-hop focus: the anchor plus neighbors on currently shown links. */
export function focusNodeIds(anchorId: string, data: ForceGraphData): Set<string> {
  const ids = new Set<string>([anchorId]);
  for (const link of data.links) {
    const source = endpointId(link.source);
    const target = endpointId(link.target);
    if (source === anchorId) ids.add(target);
    else if (target === anchorId) ids.add(source);
  }
  return ids;
}

export interface Neighbor {
  person: Person;
  relationship: Relationship;
}

/**
 * Direct neighbors of a person, each paired with the relationship that
 * connects them. The viewer's own closest relationships come first, then by
 * name; ones they have not rated follow, also by name.
 */
export function neighborsOf(
  personId: string,
  data: GraphData,
): Neighbor[] {
  const peopleById = new Map(data.people.map((p) => [p.id, p]));
  const result: Neighbor[] = [];

  for (const rel of data.relationships) {
    let otherId: string | null = null;
    if (rel.personAId === personId) otherId = rel.personBId;
    else if (rel.personBId === personId) otherId = rel.personAId;
    if (!otherId) continue;

    const person = peopleById.get(otherId);
    if (person) result.push({ person, relationship: rel });
  }

  return result.sort(
    (a, b) => (myCloseness(b.relationship) ?? 0) - (myCloseness(a.relationship) ?? 0) ||
      a.person.name.localeCompare(b.person.name),
  );
}

/** My own connections and open requests, by the other person's id. */
export function tiesOf(data: GraphData, me: string | null): Map<string, Relationship> {
  const ties = new Map<string, Relationship>();
  for (const tie of data.relationships) {
    if (tie.personAId === me) ties.set(tie.personBId, tie);
    else if (tie.personBId === me) ties.set(tie.personAId, tie);
  }
  return ties;
}
