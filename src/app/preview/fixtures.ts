import type { Category, GraphData, Person, Relationship } from "@/lib/types";

export const ME = "me";

/** Someone who hasn't joined is always someone I added, so I may invite them. */
export function person(id: string, name: string, claimed = true): Person {
  return {
    id, name, claimed, createdAt: "2026-01-01T00:00:00.000Z",
    ...(claimed ? {} : { canInvite: true }),
  };
}

/** Someone else's mutual connection: no closeness, as the server sends it. */
export function tie(a: string, b: string): Relationship {
  return { id: `r-${a}-${b}`, personAId: a, personBId: b, createdAt: "2026-01-01T00:00:00.000Z", confirmed: true, proposedByPersonId: null };
}
/** One of my own connections, with my private closeness. */
export function mine(other: string, closeness: Category | null, confirmed = true): Relationship {
  return { ...tie(ME, other), confirmed, proposedByPersonId: ME, mine: { closeness, kinds: [] } };
}

/** The 17 people used for visual comparisons. */
export const SMALL_NETWORK: GraphData = {
  people: [
    person(ME, "Maya Okafor"),
    person("leo", "Leo Brandt"),
    person("ines", "Inés Varga"),
    person("sam", "Sam Whitlock"),
    person("priya", "Priya Nair"),
    person("tom", "Tomás Reyes"),
    person("ada", "Ada Lindqvist"),
    person("noor", "Noor Haddad"),
    person("ben", "Ben Achterberg"),
    person("yuki", "Yuki Tanaka"),
    person("cole", "Cole Mercer"),
    person("zoe", "Zoë Fontaine"),
    person("ravi", "Ravi Menon"),
    person("elle", "Elle Marchetti"),
    person("kai", "Kai Brandt"),
    person("hana", "Hana Sato"),
    person("jo", "Jo Abara", false),
  ],
  relationships: [
    mine("leo", 5), mine("ines", 4), mine("sam", 3), mine("noor", 2), mine("yuki", null),
    mine("jo", 3, false),
    // Hana says she knows me; I have not answered yet.
    { ...tie("hana", ME), confirmed: false, proposedByPersonId: "hana" },
    tie("leo", "ines"), tie("leo", "sam"), tie("sam", "priya"), tie("priya", "tom"),
    tie("tom", "ada"), tie("sam", "ada"), tie("priya", "yuki"), tie("yuki", "cole"),
    tie("cole", "zoe"), tie("yuki", "zoe"), tie("noor", "ben"), tie("ines", "noor"),
    tie("ravi", "elle"), tie("ravi", "tom"), tie("elle", "ada"), tie("kai", "hana"),
    tie("kai", "ben"), tie("hana", "leo"), tie("zoe", "kai"),
  ],
};

/** The same people as a brand-new member sees them: only Hana's request is waiting. */
export const NEW_MEMBER_NETWORK: GraphData = {
  people: SMALL_NETWORK.people
    .filter(({ id }) => id !== "jo")
    .map((entry) => entry.id === ME ? { ...entry, invitedByPersonId: "hana" } : entry),
  relationships: SMALL_NETWORK.relationships.filter(
    ({ personAId, personBId, proposedByPersonId }) =>
      (personAId !== ME && personBId !== ME) || proposedByPersonId === "hana",
  ),
};
