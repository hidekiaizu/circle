import { visualStrength } from "./strength";
import { myCloseness, type GraphData, type Person, type Relationship } from "./types";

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
   * Visual strength, 0..1, used for line width only. Neutral for every link
   * except the viewer's own rated relationships.
   */
  strength: number;
  /** Whether both people have confirmed the relationship. */
  confirmed: boolean;
}

export interface ForceGraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

/**
 * Px width of one of the viewer's own lines: 1 (familiar) to 5 (very close).
 * Whole numbers, so that the closeness picker paints five different lines.
 */
export function lineWidth(strength: number): number {
  return 1 + strength * 4;
}

/** Map our domain graph into the force-graph node/link shape. */
export function toForceGraphData(data: GraphData): ForceGraphData {
  const nodes: GraphNode[] = data.people.map((p: Person, index) => {
    // Start everyone apart, on a spiral. From a single point the simulation
    // would have nothing to push on.
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    const radius = 45 + 18 * Math.sqrt(index);
    return {
      id: p.id,
      name: p.name,
      claimed: p.claimed,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      vx: 0,
      vy: 0,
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
