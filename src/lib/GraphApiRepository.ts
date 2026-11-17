import type { Category, GraphData, Person, PersonAttributes, Relationship } from "./types";

/** What the server needs to record a relationship the signed-in member reports. */
function reported(relationship: Relationship) {
  return {
    id: relationship.id,
    personAId: relationship.personAId,
    personBId: relationship.personBId,
    closeness: relationship.mine?.closeness ?? null,
  };
}

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? { cache: "no-store" } : {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (response.status === 401 || response.status === 403) {
    window.location.replace("/");
    throw new Error("Please sign in again.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error ?? "Could not save Circle.");
  return result as T;
}

export class GraphApiRepository {
  load(): Promise<GraphData> { return request<GraphData>("/api/graph"); }
  insertConnectedPerson(person: Person, relationship: Relationship): Promise<void> {
    return request<void>("/api/graph", {
      action: "addConnectedPerson", person: { id: person.id, name: person.name }, relationship: reported(relationship),
    });
  }
  updatePerson(id: string, patch: Partial<PersonAttributes> & { name?: string; claimed?: boolean }): Promise<void> {
    return request<void>("/api/graph", { action: "updatePerson", id, patch });
  }
  deletePerson(id: string, password: string): Promise<void> { return request<void>("/api/graph", { action: "deletePerson", id, password }); }
  insertRelationship(relationship: Relationship): Promise<void> {
    return request<void>("/api/graph", { action: "insertRelationship", relationship: reported(relationship) });
  }
  /** Changes only the signed-in member's own acknowledgment and closeness. */
  updateRelationship(id: string, patch: { closeness?: Category | null; confirmed?: true }): Promise<void> {
    return request<void>("/api/graph", { action: "updateRelationship", id, patch });
  }
  deleteRelationship(id: string): Promise<void> { return request<void>("/api/graph", { action: "deleteRelationship", id }); }
}
