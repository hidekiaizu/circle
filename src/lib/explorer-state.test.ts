import { describe, expect, it } from "vitest";
import {
  explorerReducer,
  initialExplorerState,
  selectedEdgeId,
  selectedPersonId,
  type ExplorerAction,
  type ExplorerState,
} from "./explorer-state";

const run = (actions: ExplorerAction[], from: ExplorerState = initialExplorerState(false)) =>
  actions.reduce(explorerReducer, from);

describe("explorer state", () => {
  it("opens the welcome dialog only on a first visit", () => {
    expect(initialExplorerState(true).dialog).toEqual({ kind: "welcome" });
    expect(initialExplorerState(false).dialog).toBeNull();
  });

  it("selecting a person opens their panel and narrows the map to them", () => {
    const state = run([{ type: "toggleSearch" }, { type: "selectPerson", id: "ann" }]);
    expect(selectedPersonId(state)).toBe("ann");
    expect(state.focusedId).toBe("ann");
    expect(state.focusRequest).toEqual({ id: "ann", nonce: 1 });
    expect(state.searchOpen).toBe(false);
  });

  it("re-centers when the same person is selected again", () => {
    const state = run([{ type: "selectPerson", id: "ann" }, { type: "selectPerson", id: "ann" }]);
    expect(state.focusRequest).toEqual({ id: "ann", nonce: 2 });
  });

  it("holds one panel at a time", () => {
    const state = run([
      { type: "selectPerson", id: "ann" },
      { type: "selectEdge", id: "r1" },
    ]);
    expect(selectedPersonId(state)).toBeNull();
    expect(selectedEdgeId(state)).toBe("r1");
    expect(run([{ type: "openPanel", panel: "add" }], state).panel).toEqual({ kind: "add" });
  });

  it("keeps the neighborhood when the person panel is closed", () => {
    const state = run([{ type: "selectPerson", id: "ann" }, { type: "closePanel" }]);
    expect(state.panel).toBeNull();
    expect(state.focusedId).toBe("ann");
  });

  it("a tap on empty map closes an inspector but not the add or filter panel", () => {
    expect(run([{ type: "selectPerson", id: "ann" }, { type: "clearSelection" }]).panel).toBeNull();
    const adding = run([{ type: "openPanel", panel: "add" }]);
    expect(explorerReducer(adding, { type: "clearSelection" })).toBe(adding);
  });

  it("toggles the add and filter panels from their buttons", () => {
    const open = run([{ type: "togglePanel", panel: "filters" }]);
    expect(open.panel).toEqual({ kind: "filters" });
    expect(run([{ type: "togglePanel", panel: "filters" }], open).panel).toBeNull();
    expect(run([{ type: "togglePanel", panel: "add" }], open).panel).toEqual({ kind: "add" });
  });

  it("opens my connections centered on me", () => {
    const state = run([{ type: "openConnections", meId: "me" }]);
    expect(state.panel).toEqual({ kind: "connections" });
    expect(state.focusedId).toBe("me");
  });

  it("show all leaves the neighborhood, closes the inspector, and frames the map", () => {
    const state = run([{ type: "selectPerson", id: "ann" }, { type: "showAll" }]);
    expect(state).toMatchObject({ panel: null, focusedId: null, focusRequest: null, fitRequest: 1 });
  });

  it("requests fits and zooms with fresh nonces", () => {
    const state = run([{ type: "fit" }, { type: "zoom", direction: 1 }, { type: "zoom", direction: -1 }]);
    expect(state.fitRequest).toBe(1);
    expect(state.zoomRequest).toEqual({ direction: -1, nonce: 2 });
  });

  it("connect mode clears everything else and turns off when a panel opens", () => {
    const on = run([{ type: "selectPerson", id: "ann" }, { type: "toggleConnectMode" }]);
    expect(on).toMatchObject({ connectMode: true, panel: null, focusedId: null });
    expect(run([{ type: "openPanel", panel: "add" }], on).connectMode).toBe(false);
    expect(run([{ type: "toggleConnectMode" }], on).connectMode).toBe(false);
  });

  it("opens and closes dialogs independently of the panel", () => {
    const state = run([
      { type: "selectPerson", id: "ann" },
      { type: "openDialog", dialog: { kind: "key" } },
    ]);
    expect(state.dialog).toEqual({ kind: "key" });
    expect(selectedPersonId(state)).toBe("ann");
    expect(run([{ type: "closeDialog" }], state).dialog).toBeNull();
  });

  it("opening phone search puts the filter sheet away", () => {
    const state = run([{ type: "openPanel", panel: "filters" }, { type: "toggleSearch" }]);
    expect(state).toMatchObject({ searchOpen: true, panel: null });
  });

  it("home returns to the bare map", () => {
    const state = run([
      { type: "selectPerson", id: "ann" },
      { type: "openDialog", dialog: { kind: "key" } },
      { type: "toggleSearch" },
      { type: "home" },
    ]);
    expect(state).toMatchObject({
      panel: null, dialog: null, connectMode: false, searchOpen: false, focusedId: null,
    });
  });

  it("returns the same state for no-op actions", () => {
    const state = initialExplorerState(false);
    expect(explorerReducer(state, { type: "closePanel" })).toBe(state);
    expect(explorerReducer(state, { type: "closeDialog" })).toBe(state);
    expect(explorerReducer(state, { type: "closeSearch" })).toBe(state);
  });
});

it("returns from a requester's profile to the inbox and prior neighborhood", () => {
  const state = run([
    { type: "selectPerson", id: "leo" }, { type: "closePanel" },
    { type: "openPanel", panel: "requests" },
    { type: "selectPerson", id: "hana", returnOnClose: true }, { type: "closePanel" },
  ]);
  expect(state.panel).toEqual({ kind: "requests" });
  expect(state.focusRequest?.id).toBe("leo");
});

it("restores the original camera through a second inspection and keeps locate separate from a profile", () => {
  const camera = { x: 215.125, y: -71.25, zoom: 1.875 };
  const state = run([
    { type: "locate", id: "me" },
    { type: "selectPerson", id: "ann", returnOnClose: true, camera },
    { type: "selectPerson", id: "leo", returnOnClose: true, camera: { x: 0, y: 0, zoom: 1 } },
    { type: "closePanel" },
  ]);
  expect(state.focusedId).toBe("me");
  expect(state.panel).toBeNull();
  expect(state.restoreRequest?.camera).toEqual(camera);
});

it("returns from an intermediate profile to the chosen path, destination, then the pre-search camera", () => {
  const original = { x: -12, y: 19, zoom: 1.7 };
  const profile = { x: 80, y: 48, zoom: 2 };
  const route = { x: 22, y: -45, zoom: 0.62 };
  const open = run([{ type: "locate", id: "me" }, { type: "selectPerson", id: "d", returnOnClose: true, camera: original },
    { type: "openPath", id: "d", mode: "path", camera: profile }, { type: "changePath", mode: "path", choice: 1 },
    { type: "inspectPathPerson", id: "b", camera: route }]);
  expect(selectedPersonId(open)).toBe("b");
  const back = explorerReducer(open, { type: "closePanel" });
  expect(back.panel).toMatchObject({ kind: "path", id: "d", choice: 1, inspecting: undefined });
  expect(back.restoreRequest?.camera).toEqual(route);
  const destination = explorerReducer(back, { type: "closePanel" });
  expect(selectedPersonId(destination)).toBe("d");
  expect(destination.restoreRequest?.camera).toEqual(profile);
  const closed = explorerReducer(destination, { type: "closePanel" });
  expect(closed).toMatchObject({ panel: null, focusedId: "me", restoreRequest: { camera: original } });
});

it("drops an unavailable path destination and returns directly to the saved view", () => {
  const state = run([{ type: "openPanel", panel: "requests" }, { type: "selectPerson", id: "lost", returnOnClose: true },
    { type: "openPath", id: "lost", mode: "mutuals" }, { type: "pathUnavailable" }]);
  expect(state.panel).toEqual({ kind: "requests" });
  expect(state.returnView).toBeUndefined();
});

it("can switch destinations from a path member or desktop search and retrace the exploration", () => {
  const atPath = run([{ type: "locate", id: "me" }, { type: "selectPerson", id: "d", returnOnClose: true },
    { type: "openPath", id: "d", mode: "mutuals" }]);
  const viaMember = run([{ type: "inspectPathPerson", id: "b" }, { type: "openPath", id: "b", mode: "path" },
    { type: "closePanel" }], atPath);
  expect(selectedPersonId(viaMember)).toBe("b");
  expect(explorerReducer(viaMember, { type: "closePanel" }).panel).toMatchObject({ kind: "path", id: "d", mode: "mutuals" });
  const viaSearch = run([{ type: "selectPerson", id: "x", returnOnClose: true }, { type: "closePanel" }], atPath);
  expect(viaSearch.panel).toEqual(atPath.panel);
  expect(viaSearch.returnView).toEqual(atPath.returnView);
});

describe("filters cleared to show a hidden person", () => {
  const filters = { major: "Music", year: "", residence: "", minCategory: 1 as const };
  const select = (id: string, cleared?: typeof filters) =>
    ({ type: "selectPerson", id, returnOnClose: true, filters: cleared }) as const;

  it("are kept for the return view even when a later selection cleared them", () => {
    expect(run([select("a"), select("b", filters)]).returnView?.filters).toEqual(filters);
    expect(run([select("a", filters), select("b")]).returnView?.filters).toEqual(filters);
  });

  it("are absent when nothing was cleared, so closing changes no filter", () => {
    expect(run([select("a"), select("b")]).returnView?.filters).toBeUndefined();
  });
});
