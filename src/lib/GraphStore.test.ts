// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GraphStoreProvider, useGraphStore } from "./GraphStore";

const graph = {
  people: [{ id: "me", name: "Me", createdAt: "", claimed: true, claimToken: "", attributes: { major: "Design", clubs: [] } }],
  relationships: [],
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
let read: () => Response;
let write: () => Response;

beforeEach(() => {
  vi.useFakeTimers();
  read = () => json(graph);
  write = () => json({ ok: true });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) =>
    url === "/api/auth/session" ? json({ personId: "me" }) : init?.method === "POST" ? write() : read()));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const open = async () => {
  const { result } = renderHook(useGraphStore, {
    wrapper: ({ children }) => createElement(GraphStoreProvider, null, children),
  });
  await act(() => vi.advanceTimersByTimeAsync(1));
  return result;
};

it("is not hydrated by a failed first load, and recovers on the next poll", async () => {
  read = () => json({ error: "db down" }, 500);
  const store = await open();
  expect(store.current).toMatchObject({ hydrated: false, loading: false, error: "db down" });

  read = () => json(graph);
  await act(() => vi.advanceTimersByTimeAsync(15_000));
  expect(store.current).toMatchObject({ hydrated: true, error: null, claimedPersonId: "me" });
});

it("rejects a refused profile save and leaves the profile as it was", async () => {
  const store = await open();
  write = () => json({ error: "Invalid graph change." }, 400);
  await expect(store.current.updateProfile({ name: "New", major: "Music" })).rejects.toThrow("Invalid graph change.");
  expect(store.current.data).toEqual(graph);
});

it("applies a saved profile", async () => {
  const store = await open();
  await act(() => store.current.updateProfile({ name: "New", major: "Music", clubs: [" Chess", ""] }));
  expect(store.current.data.people[0]).toMatchObject({ name: "New", attributes: { major: "Music", clubs: ["Chess"] } });
});
