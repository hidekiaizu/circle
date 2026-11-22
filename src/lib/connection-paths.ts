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
  // Canonical neighbor order makes routes independent of response order,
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

export interface ConnectionRoute {
  people: string[];
  ties: string[];
}

export function shortestRoutes(network: ConfirmedNetwork, from: string, to: string) {
  const routes: ConnectionRoute[] = [];
  const limit = 3;
  if (!network.has(from) || !network.has(to)) return { routes, hasMore: false };
  // Distances from the destination give a strictly downhill choice at each
  // step. No path can contain a cycle, and every choice reaches the target.
  const distance = new Map([[to, 0]]);
  const queue = [to];
  for (let head = 0; head < queue.length && !distance.has(from); head++) {
    const here = queue[head];
    const nextDistance = distance.get(here)! + 1;
    for (const neighbor of network.get(here)!.keys()) {
      if (distance.has(neighbor)) continue;
      distance.set(neighbor, nextDistance);
      queue.push(neighbor);
    }
  }
  if (!distance.has(from)) return { routes, hasMore: false };

  const people = [from], ties: string[] = [];
  const choices = [network.get(from)!.entries()];
  while (people.length) {
    const here = people[people.length - 1];
    if (here === to) {
      if (routes.length === limit) return { routes, hasMore: true };
      routes.push({ people: [...people], ties: [...ties] });
    } else {
      const next = choices[choices.length - 1].next();
      if (!next.done) {
        const [neighbor, tie] = next.value;
        if (distance.get(neighbor) === distance.get(here)! - 1) {
          people.push(neighbor);
          ties.push(tie);
          choices.push(network.get(neighbor)!.entries());
        }
        continue;
      }
    }
    choices.pop();
    people.pop();
    ties.pop();
  }
  return { routes, hasMore: false };
}

export type ConnectionMode = "path" | "mutuals";

export function connectionOverlay(network: ConfirmedNetwork, viewer: string, destination: string,
  route: ConnectionRoute | undefined, mutuals: string[], mode: ConnectionMode) {
  const people = new Set([viewer, destination]);
  const ties = new Set<string>();
  if (mode === "mutuals") {
    for (const id of mutuals) {
      people.add(id);
      ties.add(network.get(viewer)!.get(id)!);
      ties.add(network.get(destination)!.get(id)!);
    }
  } else if (route) {
    route.people.forEach(id => people.add(id));
    route.ties.forEach(id => ties.add(id));
  }
  return { people, ties };
}
