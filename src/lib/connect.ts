import { connectionStatus } from "./contribution";
import { countOf } from "./count";
import { tiesOf } from "./graph";
import { confirmedNetwork, mutualFriendIds } from "./mutuals";
import type { GraphData, Person, Relationship } from "./types";

/** Someone on the map, and how they relate to me. */
export interface Entry {
  person: Person;
  /** Our connection, or the request still open between us. */
  tie?: Relationship;
  /** How many people we both know. */
  inCommon: number;
}

/** Everyone on the map, me included. */
export function directory(data: GraphData, me: string | null): Entry[] {
  const ties = tiesOf(data, me);
  const network = confirmedNetwork(data);
  return data.people.map((person) => ({
    person,
    tie: ties.get(person.id),
    inCommon: me ? mutualFriendIds(network, me, person.id).length : 0,
  }));
}

/** Without case or accents, so "ines" finds Inés. */
function fold(text: string): string {
  return text.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * How well a name matches: 0 exactly, 1 from its start, 2 from the start of a
 * later word (a last name), 3 somewhere inside, or null if it does not.
 */
function matchTier(name: string, query: string): number | null {
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.split(/\s+/).some((word) => word.startsWith(query))) return 2;
  return name.includes(query) ? 3 : null;
}

const mostInCommon = (a: Entry, b: Entry) =>
  b.inCommon - a.inCommon || a.person.name.localeCompare(b.person.name);

/** The best matches for a name, then whoever shares the most people with me. */
export function searchDirectory(entries: readonly Entry[], query: string, limit = 8): Entry[] {
  const wanted = fold(query);
  return entries
    .map((entry) => ({ entry, tier: matchTier(fold(entry.person.name), wanted) }))
    .filter((match) => match.tier !== null)
    .sort((a, b) => a.tier! - b.tier! || mostInCommon(a.entry, b.entry))
    .slice(0, limit)
    .map(({ entry }) => entry);
}

/** People I may know but have not added yet. */
export function suggestPeople(entries: readonly Entry[], limit = 8): Entry[] {
  return entries.filter(({ tie }) => !tie).sort(mostInCommon).slice(0, limit);
}

/** What to say about someone under their name. */
export function aboutEntry({ person, tie, inCommon }: Entry): string | null {
  if (tie || !person.claimed) return connectionStatus(person, tie);
  return inCommon ? `${countOf(inCommon, "person", "people")} in common` : null;
}
