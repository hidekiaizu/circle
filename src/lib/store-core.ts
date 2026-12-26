/**
 * Pure graph operations. They never mutate their input, and an operation that
 * changes nothing returns the same GraphData.
 */

import type { GraphData, Person, Relationship } from "./types";

/** Generate a reasonably unique id. */
export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export const emptyGraph: GraphData = { people: [], relationships: [] };

export function renamePerson(
  data: GraphData,
  personId: string,
  name: string,
): GraphData {
  const trimmed = name.trim();
  const person = data.people.find((candidate) => candidate.id === personId);
  if (!trimmed || !person || person.name === trimmed) return data;

  return {
    ...data,
    people: data.people.map((candidate) =>
      candidate.id === personId ? { ...candidate, name: trimmed } : candidate,
    ),
  };
}

/** Find the relationship between two people, whichever way round it is stored. */
export function findRelationship(data: GraphData, aId: string, bId: string): Relationship | undefined {
  return data.relationships.find(({ personAId, personBId }) =>
    (personAId === aId && personBId === bId) || (personAId === bId && personBId === aId));
}

export function removeRelationship(
  data: GraphData,
  relationshipId: string,
): GraphData {
  const removed = data.relationships.find(
    (relationship) => relationship.id === relationshipId,
  );
  if (!removed) return data;

  const relationships = data.relationships.filter(
    (relationship) => relationship.id !== relationshipId,
  );
  // Mirror the server: an unclaimed endpoint left with no connections is deleted.
  const orphaned = (person: Person) =>
    !person.claimed &&
    (person.id === removed.personAId || person.id === removed.personBId) &&
    !relationships.some(
      (relationship) =>
        relationship.personAId === person.id ||
        relationship.personBId === person.id,
    );

  return {
    ...data,
    people: data.people.filter((person) => !orphaned(person)),
    relationships,
  };
}
