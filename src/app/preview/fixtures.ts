import type { Category, GraphData, Person, Relationship } from "@/lib/types";

export const ME = "me";

export function person(id: string, name: string, major: string, year: string, residence: string, claimed = true): Person {
  return {
    id, name, claimed, claimToken: "", createdAt: "2026-01-01T00:00:00.000Z",
    attributes: claimed ? { major, year, residence, hometown: "", clubs: [] } : undefined,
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
    person(ME, "Maya Okafor", "Design", "2027", "Morewood"),
    person("leo", "Leo Brandt", "Design", "2027", "Morewood"),
    person("ines", "Inés Varga", "Design", "2026", "Stever"),
    person("sam", "Sam Whitlock", "Computer Science", "2027", "Morewood"),
    person("priya", "Priya Nair", "Computer Science", "2027", "Mudge"),
    person("tom", "Tomás Reyes", "Computer Science", "2026", "Mudge"),
    person("ada", "Ada Lindqvist", "Computer Science", "2028", "Donner"),
    person("noor", "Noor Haddad", "Architecture", "2027", "Stever"),
    person("ben", "Ben Achterberg", "Architecture", "2026", "Off campus"),
    person("yuki", "Yuki Tanaka", "Music", "2027", "Mudge"),
    person("cole", "Cole Mercer", "Music", "2028", "Donner"),
    person("zoe", "Zoë Fontaine", "Music", "2026", "Off campus"),
    person("ravi", "Ravi Menon", "Physics", "2027", "Stever"),
    person("elle", "Elle Marchetti", "Physics", "2028", "Donner"),
    person("kai", "Kai Brandt", "Economics", "2026", "Off campus"),
    person("hana", "Hana Sato", "Economics", "2027", "Morewood"),
    person("jo", "Jo Abara", "", "", "", false),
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
    .map((entry) => entry.id === ME ? { ...entry, attributes: undefined, invitedByPersonId: "hana" } : entry),
  relationships: SMALL_NETWORK.relationships.filter(
    ({ personAId, personBId, proposedByPersonId }) =>
      (personAId !== ME && personBId !== ME) || proposedByPersonId === "hana",
  ),
};
