// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ME, mine, person } from "@/app/preview/fixtures";
import { GraphStoreProvider, useGraphStore } from "./GraphStore";
import type { GraphData } from "./types";

const graph: GraphData = { people: [person(ME, "Me"), person("leo", "Leo")], relationships: [mine("leo", 3)] };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let read: () => Response | Promise<Response>;
let write: () => Response;
let reads: number;

beforeEach(() => {
  vi.useFakeTimers();
  reads = 0;
  read = () => json(graph);
  write = () => json({ ok: true });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/auth/session") return json({ personId: ME });
    if (init?.method === "POST") return write();
    reads++;
    return read();
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = async () => {
  const { result } = renderHook(useGraphStore, {
    wrapper: ({ children }) => createElement(GraphStoreProvider, null, children),
  });
  await wait(1);
  return result;
};

it("is not hydrated by a failed first load, and recovers on the next poll", async () => {
  read = () => json({ error: "db down" }, 500);
  const store = await open();
  expect(store.current).toMatchObject({ hydrated: false, error: "db down" });

  read = () => json(graph);
  await wait(15_000);
  expect(store.current).toMatchObject({ hydrated: true, error: null, claimedPersonId: ME });
});

it("says something useful when the server gives no reason", async () => {
  read = () => new Response("", { status: 502 });
  expect((await open()).current.error).toBe("Circle isn’t responding right now.");
});

it("keeps the same data when a poll brings nothing new", async () => {
  const store = await open();
  const before = store.current.data;
  await wait(15_000);
  expect(reads).toBe(2);
  expect(store.current.data).toBe(before);
});

it("stops polling while nobody is looking, and catches up on return", async () => {
  await open();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  await wait(60_000);
  expect(reads).toBe(1);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  await wait(1);
  expect(reads).toBe(2);
});

it("rejects a refused profile save and leaves the profile as it was", async () => {
  const store = await open();
  write = () => json({ error: "Invalid graph change." }, 400);
  await expect(store.current.updateProfile({ name: "New" })).rejects.toThrow("Invalid graph change.");
  expect(store.current.data).toEqual(graph);
});

it("applies a saved profile", async () => {
  const store = await open();
  await act(() => store.current.updateProfile({ name: " New " }));
  expect(store.current.data.people[0]).toMatchObject({ name: "New" });
});

it("shows a change once it is saved, and is not undone by a read that started before it", async () => {
  const store = await open();
  let finish: (response: Response) => void = () => {};
  read = () => new Promise((resolve) => { finish = resolve; });
  await wait(15_000); // A poll is under way, with the graph as it was.
  await act(() => store.current.contribute({ action: "deleteRelationship", id: graph.relationships[0].id }));
  expect(store.current.data.relationships).toEqual([]);
  await act(async () => { finish(json(graph)); });
  await wait(1);
  expect(store.current.data.relationships).toEqual([]);
});

it("reloads after a refused change, because the map was out of date", async () => {
  const store = await open();
  write = () => json({ error: "This request has already been confirmed." }, 409);
  read = () => json({ ...graph, relationships: [] });
  await act(() => expect(
    store.current.contribute({ action: "deleteRelationship", id: graph.relationships[0].id, pendingOnly: true }),
  ).rejects.toThrow("This request has already been confirmed."));
  await wait(1);
  expect(store.current.data.relationships).toEqual([]);
});
