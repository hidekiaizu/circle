"use client";

import { useCallback, useMemo, useState } from "react";
import { GraphStoreContext, type GraphStoreValue } from "@/lib/GraphStore";
import {
  addConnectedPerson,
  addRelationship,
  confirmRelationship,
  makeId,
  removeRelationship,
  renamePerson,
  setAttributes,
  setMyCloseness,
  setRelationship,
} from "@/lib/store-core";
import type { Category, GraphData, Person, Relationship } from "@/lib/types";

const ME = "me";

function person(id: string, name: string, major: string, year: string, residence: string, claimed = true): Person {
  return {
    id, name, claimed, claimToken: "", createdAt: "2026-01-01T00:00:00.000Z",
    attributes: claimed ? { major, year, residence, hometown: "", clubs: [] } : undefined,
  };
}

/** Someone else's mutual connection: no closeness, as the server sends it. */
function tie(a: string, b: string): Relationship {
  return { id: `r-${a}-${b}`, personAId: a, personBId: b, createdAt: "2026-01-01T00:00:00.000Z", confirmed: true, proposedByPersonId: null };
}
/** One of my own connections, with my private closeness. */
function mine(other: string, closeness: Category | null, confirmed = true): Relationship {
  return { ...tie(ME, other), confirmed, proposedByPersonId: ME, mine: { closeness, kinds: [] } };
}

const FIXTURE: GraphData = {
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

/**
 * The GraphStore interface backed by local state and the same pure functions
 * the real store applies optimistically. Nothing leaves the browser.
 */
export function PreviewGraphStoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<GraphData>(FIXTURE);
  const apply = useCallback((change: (current: GraphData) => GraphData) => setData(change), []);

  const value = useMemo<GraphStoreValue>(
    () => ({
      data,
      hydrated: true,
      loading: false,
      error: null,
      claimedPersonId: ME,
      reload: async () => {},
      addConnectedPerson: (name, category) => {
        const id = makeId("p");
        apply((current) => addConnectedPerson(current, ME, name, category, id));
        return id;
      },
      renamePerson: (id, name) => apply((current) => renamePerson(current, id, name)),
      deleteProfile: async () => "Deleting is turned off in the design preview.",
      setAttributes: (id, attributes) => apply((current) => setAttributes(current, id, attributes)),
      addRelationship: (a, b, category) => apply((current) => addRelationship(current, a, b, category, ME)),
      setMyCloseness: (id, category) => apply((current) => setMyCloseness(current, id, category)),
      confirmRelationship: (id) => apply((current) => confirmRelationship(current, id, ME)),
      removeRelationship: (id) => apply((current) => removeRelationship(current, id)),
      setRelationship: (a, b, category) => apply((current) => setRelationship(current, a, b, category, ME)),
    }),
    [apply, data],
  );

  return <GraphStoreContext.Provider value={value}>{children}</GraphStoreContext.Provider>;
}
