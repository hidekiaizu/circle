import type { GraphData, PersonAttributes } from "./types";
import type { Contribution } from "./contribution";

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? { cache: "no-store" } : {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (response.status === 401 || (response.status === 403 && body === undefined)) {
    window.location.replace("/");
    throw new Error("Please sign in again.");
  }
  if (response.status === 403) throw new Error("This action is no longer available. Reopen the connection and try again.");
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) throw new Error(result?.error ?? "Could not save Circle.");
  return result as T;
}

export class GraphApiRepository {
  load(): Promise<GraphData> { return request<GraphData>("/api/graph"); }
  contribute(change: Contribution): Promise<void> { return request<void>("/api/graph", change); }
  updatePerson(id: string, patch: Partial<PersonAttributes> & { name?: string; claimed?: boolean }): Promise<void> {
    return request<void>("/api/graph", { action: "updatePerson", id, patch });
  }
  deletePerson(id: string, password: string): Promise<void> { return request<void>("/api/graph", { action: "deletePerson", id, password }); }
}
