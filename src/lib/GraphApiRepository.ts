import type { Contribution } from "./contribution";
import type { GraphData } from "./types";

/** GET without a body, POST with one. `failure` is what to say when the server gives no reason. */
async function request<T>(url: string, failure: string, body?: unknown): Promise<T> {
  const response = await fetch(url, body === undefined ? { cache: "no-store" } : {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).catch(() => {
    throw new Error("Can’t reach Circle. Check your connection.");
  });
  if (response.status === 401 || (response.status === 403 && body === undefined)) {
    window.location.replace("/");
    throw new Error("Please sign in again.");
  }
  if (response.status === 403) throw new Error("This changed while you were looking at it. Check it and try again.");
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) throw new Error(result?.error ?? failure);
  return result as T;
}

const NOT_LOADED = "Circle isn’t responding right now.";
const NOT_SAVED = "Couldn’t save that. Try again.";

export class GraphApiRepository {
  load(): Promise<GraphData> {
    return request("/api/graph", NOT_LOADED);
  }
  session(): Promise<{ personId: string | null }> {
    return request("/api/auth/session", NOT_LOADED);
  }
  contribute(change: Contribution): Promise<void> {
    return request("/api/graph", NOT_SAVED, change);
  }
  updatePerson(id: string, patch: { name: string }): Promise<void> {
    return request("/api/graph", NOT_SAVED, { action: "updatePerson", id, patch });
  }
  deletePerson(id: string, password: string): Promise<void> {
    return request("/api/graph", "Couldn’t delete your profile. Try again.", { action: "deletePerson", id, password });
  }
  async createInvite(personId: string): Promise<string> {
    const { url } = await request<{ url: string }>("/api/invite", "Couldn’t make a link. Try again.", { personId });
    return url;
  }
}
