import { describe, expect, it } from "vitest";
import { explorerReducer, initialExplorerState, openedByLink, type ExplorerAction, type ExplorerState } from "./explorer-state";

const run = (actions: ExplorerAction[], from: ExplorerState = initialExplorerState) => actions.reduce(explorerReducer, from);
const camera = { x: 215.125, y: -71.25, zoom: 1.875 };

describe("opening a profile", () => {
  it("moves the map to them, and closing it returns to what was there before", () => {
    const open = run([{ type: "inspect", id: "ann" }]);
    expect(open).toMatchObject({ panel: { kind: "person", id: "ann" }, view: { show: "person", id: "ann" } });
    expect(run([{ type: "close" }], open)).toEqual(initialExplorerState);
  });

  it("restores a map that had been moved by hand, exactly, however many were opened since", () => {
    const state = run([
      { type: "inspect", id: "ann", camera },
      { type: "inspect", id: "leo", camera: { x: 0, y: 0, zoom: 1 } },
      { type: "close" },
    ]);
    expect(state).toEqual({ panel: null, view: { show: "camera", camera }, back: null });
  });

  it("goes back to the list it was opened from", () => {
    const fromRequests = run([{ type: "open", panel: { kind: "requests" } }, { type: "inspect", id: "hana" }, { type: "close" }]);
    expect(fromRequests.panel).toEqual({ kind: "requests" });
    const fromSearch = run([{ type: "open", panel: { kind: "add", name: "jo" } }, { type: "inspect", id: "jo" }, { type: "close" }]);
    expect(fromSearch.panel).toEqual({ kind: "add", name: "jo" });
  });
});

describe("the one panel", () => {
  it("shows either a list or a profile, and a list puts the map back", () => {
    const state = run([{ type: "inspect", id: "ann", camera }, { type: "open", panel: { kind: "add" } }]);
    expect(state).toEqual({ panel: { kind: "add" }, view: { show: "camera", camera }, back: null });
  });

  it("closes without moving the map, and changes nothing when there is nothing to close", () => {
    const adding = run([{ type: "open", panel: { kind: "add" } }]);
    expect(run([{ type: "close" }], adding).view).toBe(adding.view);
    expect(run([{ type: "close" }])).toBe(initialExplorerState);
  });
});

describe("moving the map from its buttons", () => {
  it("closes a profile but leaves a list open", () => {
    for (const action of [{ type: "showEveryone" }, { type: "locate", id: "me" }] as ExplorerAction[]) {
      expect(run([{ type: "inspect", id: "ann" }, action])).toMatchObject({ panel: null, back: null });
      expect(run([{ type: "open", panel: { kind: "add" } }, action]).panel).toEqual({ kind: "add" });
    }
    expect(run([{ type: "locate", id: "me" }]).view).toEqual({ show: "person", id: "me" });
  });

  it("is a new request every time, even for the same view", () => {
    expect(run([{ type: "showEveryone" }]).view).not.toBe(initialExplorerState.view);
    const back = run([{ type: "inspect", id: "ann" }, { type: "close" }]);
    expect(back.view).not.toBe(initialExplorerState.view);
  });
});

it("opens what a link asks for", () => {
  const opened = (query: string) => openedByLink(new URLSearchParams(query));
  expect(opened("")).toBe(initialExplorerState);
  expect(opened("person=leo")).toMatchObject({ panel: { kind: "person", id: "leo" }, view: { show: "person", id: "leo" } });
  expect(run([{ type: "close" }], opened("person=leo"))).toEqual(initialExplorerState);
  expect(opened("panel=requests").panel).toEqual({ kind: "requests" });
  expect(opened("panel=add").panel).toEqual({ kind: "add" });
  expect(opened("panel=anything")).toBe(initialExplorerState);
});
