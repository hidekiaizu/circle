/**
 * What is open on the map screen and what the map shows, as one small state
 * machine. There is a single panel (a card beside the map, or a sheet on
 * phones), so two can never fight for space. Pure, so every transition can be
 * unit tested.
 */

import type { Camera } from "./graph-view";

export type Panel =
  | { kind: "person"; id: string }
  /** `name` starts the search, for example after looking for someone who is not here. */
  | { kind: "add"; name?: string }
  | { kind: "requests" };

/** What the map shows. A new object is a new request, even for the same view. */
export type View =
  | { show: "everyone" }
  | { show: "person"; id: string }
  | { show: "camera"; camera: Camera };

interface Place {
  panel: Panel | null;
  view: View;
}

export interface ExplorerState extends Place {
  /** What closing a profile returns to, however many were opened since. */
  back: Place | null;
}

export type ExplorerAction =
  /** Open a profile. `camera` is where the map had been moved to by hand, if it had. */
  | { type: "inspect"; id: string; camera?: Camera }
  | { type: "open"; panel: Exclude<Panel, { kind: "person" }> }
  | { type: "close" }
  | { type: "showEveryone" }
  /** Move to someone without opening their profile. */
  | { type: "locate"; id: string };

export const initialExplorerState: ExplorerState = {
  panel: null,
  view: { show: "everyone" },
  back: null,
};

/** Links can open someone (`?person=<id>`) or a panel (`?panel=add` or `?panel=requests`). */
export function openedByLink(params: Pick<URLSearchParams, "get">): ExplorerState {
  const id = params.get("person"), panel = params.get("panel");
  if (id) return explorerReducer(initialExplorerState, { type: "inspect", id });
  if (panel === "add" || panel === "requests") return { ...initialExplorerState, panel: { kind: panel } };
  return initialExplorerState;
}

const withoutProfile = (panel: Panel | null) => (panel?.kind === "person" ? null : panel);

export function explorerReducer(state: ExplorerState, action: ExplorerAction): ExplorerState {
  switch (action.type) {
    case "inspect":
      return {
        panel: { kind: "person", id: action.id },
        view: { show: "person", id: action.id },
        back: state.back ?? {
          panel: state.panel,
          view: action.camera ? { show: "camera", camera: action.camera } : state.view,
        },
      };
    case "open":
      return { panel: action.panel, view: state.back ? { ...state.back.view } : state.view, back: null };
    case "close":
      if (state.back) return { panel: state.back.panel, view: { ...state.back.view }, back: null };
      return state.panel ? { ...state, panel: null } : state;
    case "showEveryone":
      return { panel: withoutProfile(state.panel), view: { show: "everyone" }, back: null };
    case "locate":
      return { panel: withoutProfile(state.panel), view: { show: "person", id: action.id }, back: null };
  }
}
