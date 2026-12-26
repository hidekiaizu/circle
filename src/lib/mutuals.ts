import type { GraphData } from "./types";

/** The caller supplies the server-authorized projection. The index contains
 * only joined people and confirmed ties, with one edge ID per unordered pair. */
export type ConfirmedNetwork = ReadonlyMap<string, ReadonlyMap<string, string>>;

export function confirmedNetwork(data: GraphData): ConfirmedNetwork {
  const network = new Map<string, Map<string, string>>();
  for (const person of data.people) {
    if (person.claimed) network.set(person.id, new Map());
  }
  for (const { id, personAId: a, personBId: b, confirmed } of data.relationships) {
    const left = network.get(a), right = network.get(b);
    if (!confirmed || a === b || !left || !right) continue;
    const existing = left.get(b);
    if (existing === undefined || id < existing) {
      left.set(b, id);
      right.set(a, id);
    }
  }
  // Canonical neighbor order makes results independent of response order,
  // display names, and either member's private assessment.
  for (const [id, neighbors] of network) {
    network.set(id, new Map([...neighbors.keys()].sort().map(other => [other, neighbors.get(other)!])));
  }
  return network;
}

export function mutualFriendIds(network: ConfirmedNetwork, a: string, b: string) {
  const left = network.get(a), right = network.get(b);
  if (a === b || !left || !right) return [];
  const [small, large] = left.size <= right.size ? [left, right] : [right, left];
  return [...small.keys()].filter(id => large.has(id));
}
