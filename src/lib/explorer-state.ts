/**
 * What is open on the map screen, as one small state machine.
 *
 * The screen has a single panel slot (a side card on desktop, a sheet on
 * phones) and a single dialog slot, so two panels can never fight for space
 * and "what is showing" is always one value, not a dozen booleans.
 * Pure, so every transition can be unit tested.
 */

import type { GraphFilters } from "./selectors";
import type { FitResult } from "./graph-view";
import type { ConnectionMode } from "./connection-paths";

export interface PathPanel {
  kind: "path";
  id: string;
  mode: ConnectionMode;
  choice: number;
  profileCamera?: FitResult;
  origin?: PathPanel;
  inspecting?: { id: string; camera?: FitResult };
}

export type Panel =
  | PathPanel
  | { kind: "person"; id: string }
  | { kind: "edge"; id: string }
  | { kind: "add" }
  | { kind: "connections" }
  | { kind: "filters" }
  | { kind: "requests" };

export type Dialog =
  | { kind: "key" }
  | { kind: "welcome" }
  | { kind: "contribution"; personId: string }
  | { kind: "newPerson"; name: string };

interface ReturnView {
  panel: Panel | null;
  focusedId: string | null;
  camera?: FitResult;
  filters?: GraphFilters;
  previous?: ReturnView;
}

export interface ExplorerState {
  panel: Panel | null;
  returnView?: ReturnView;
  restoreRequest?: { camera: FitResult };
  dialog: Dialog | null;
  /** The person whose one-hop neighborhood the map is narrowed to. */
  focusedId: string | null;
  /** Tapping people on the map connects them to me instead of opening them. */
  connectMode: boolean;
  /** Phone-only search row under the top bar. */
  searchOpen: boolean;
  /** Bumped to make the canvas re-center on a person, even the same one twice. */
  focusRequest: { id: string; nonce: number } | null;
  /** Bumped to make the canvas frame everything visible. */
  fitRequest: number;
  zoomRequest: { direction: 1 | -1; nonce: number } | null;
}

export type ExplorerAction =
  /** `filters`: the filters this selection had to clear, to put back on close. */
  | { type: "selectPerson"; id: string; returnOnClose?: boolean; camera?: FitResult; filters?: GraphFilters }
  | { type: "pathUnavailable" }
  | { type: "openPath"; id: string; mode: ConnectionMode; camera?: FitResult }
  | { type: "changePath"; mode: ConnectionMode; choice: number }
  | { type: "inspectPathPerson"; id: string; camera?: FitResult }
  | { type: "locate"; id: string }
  | { type: "selectEdge"; id: string }
  /** A tap on empty map: put away whatever was being inspected. */
  | { type: "clearSelection" }
  | { type: "openPanel"; panel: "add" | "filters" | "requests" }
  | { type: "togglePanel"; panel: "add" | "filters" | "requests" }
  /** My own connections editor, centered on me. */
  | { type: "openConnections"; meId: string }
  | { type: "closePanel" }
  | { type: "openDialog"; dialog: Dialog }
  | { type: "closeDialog" }
  /** Leave a person's neighborhood and frame the whole map. */
  | { type: "showAll" }
  | { type: "fit" }
  | { type: "zoom"; direction: 1 | -1 }
  | { type: "toggleSearch" }
  | { type: "closeSearch" }
  | { type: "toggleConnectMode" }
  /** Phone "Map" tab: close everything and show the whole map. */
  | { type: "home" };

export function initialExplorerState(showWelcome: boolean): ExplorerState {
  return {
    panel: null,
    dialog: showWelcome ? { kind: "welcome" } : null,
    focusedId: null,
    connectMode: false,
    searchOpen: false,
    focusRequest: null,
    fitRequest: 0,
    zoomRequest: null,
  };
}

const inspecting = (panel: Panel | null) => panel?.kind === "person" || panel?.kind === "edge" || panel?.kind === "path";

function focusOn(state: ExplorerState, id: string): Pick<ExplorerState, "focusedId" | "focusRequest"> {
  return { focusedId: id, focusRequest: { id, nonce: (state.focusRequest?.nonce ?? 0) + 1 } };
}

export function explorerReducer(state: ExplorerState, action: ExplorerAction): ExplorerState {
  switch (action.type) {
    case "pathUnavailable":
      if (state.panel?.kind !== "path") return state;
      if (state.panel.origin) {
        const origin = state.panel.origin;
        const camera = origin.inspecting?.camera;
        return { ...state, panel: { ...origin, inspecting: undefined }, ...focusOn(state, origin.id),
          restoreRequest: camera ? { camera } : undefined };
      }
      return state.returnView
        ? explorerReducer({ ...state, panel: { kind: "person", id: state.panel.id } }, { type: "closePanel" })
        : explorerReducer(state, { type: "showAll" });
    case "openPath":
      return { ...state, panel: { kind: "path", id: action.id, mode: action.mode, choice: 0, profileCamera: action.camera,
        origin: state.panel?.kind === "path" && state.panel.inspecting ? state.panel : undefined },
        ...focusOn(state, action.id), searchOpen: false, connectMode: false };
    case "changePath":
      if (state.panel?.kind !== "path") return state;
      return { ...state, panel: { ...state.panel, mode: action.mode, choice: action.choice }, fitRequest: state.fitRequest + 1 };
    case "inspectPathPerson":
      if (state.panel?.kind !== "path") return state;
      return { ...state, panel: { ...state.panel, inspecting: { id: action.id, camera: action.camera } }, ...focusOn(state, action.id) };
    case "locate":
      return { ...state, ...focusOn(state, action.id), panel: null, returnView: undefined, searchOpen: false };
    case "selectPerson": {
      const saved = { focusedId: state.focusedId, panel: state.panel, camera: action.camera, filters: action.filters };
      const returnView = state.panel?.kind === "path" ? { ...saved, previous: state.returnView }
        : state.returnView ? { ...state.returnView, filters: state.returnView.filters ?? action.filters } : saved;
      return {
        ...state,
        ...focusOn(state, action.id),
        returnView: action.returnOnClose ? returnView : undefined,
        panel: { kind: "person", id: action.id },
        searchOpen: false,
      };
    }
    case "selectEdge":
      return { ...state, returnView: undefined, panel: { kind: "edge", id: action.id } };
    case "clearSelection":
      return inspecting(state.panel) ? { ...state, panel: null } : state;
    case "openPanel":
      return { ...state, returnView: undefined, panel: { kind: action.panel }, searchOpen: false, connectMode: false };
    case "togglePanel":
      return state.panel?.kind === action.panel
        ? { ...state, panel: null }
        : { ...state, returnView: undefined, panel: { kind: action.panel }, searchOpen: false, connectMode: false };
    case "openConnections":
      return { ...state, returnView: undefined, ...focusOn(state, action.meId), panel: { kind: "connections" } };
    case "closePanel":
      if (state.panel?.kind === "path") {
        const path = state.panel;
        const camera = path.inspecting ? path.inspecting.camera : path.profileCamera;
        return { ...state,
          panel: path.inspecting ? { ...path, inspecting: undefined } : path.origin ?? { kind: "person", id: path.id },
          ...focusOn(state, path.id), restoreRequest: camera ? { camera } : undefined };
      }
      if (state.panel?.kind === "person" && state.returnView) {
        const { focusedId, panel, camera, previous } = state.returnView;
        return { ...state, panel, focusedId, returnView: previous, restoreRequest: camera ? { camera } : undefined,
          focusRequest: focusedId ? focusOn(state, focusedId).focusRequest : null, fitRequest: state.fitRequest + 1 };
      }
      return state.panel ? { ...state, panel: null } : state;
    case "openDialog":
      return { ...state, dialog: action.dialog };
    case "closeDialog":
      return state.dialog ? { ...state, dialog: null } : state;
    case "showAll":
      return {
        ...state,
        focusedId: null,
        focusRequest: null,
        returnView: undefined,
        panel: inspecting(state.panel) ? null : state.panel,
        fitRequest: state.fitRequest + 1,
      };
    case "fit":
      return { ...state, fitRequest: state.fitRequest + 1 };
    case "zoom":
      return {
        ...state,
        zoomRequest: { direction: action.direction, nonce: (state.zoomRequest?.nonce ?? 0) + 1 },
      };
    case "toggleSearch":
      return {
        ...state,
        searchOpen: !state.searchOpen,
        panel: state.panel?.kind === "filters" ? null : state.panel,
      };
    case "closeSearch":
      return state.searchOpen ? { ...state, searchOpen: false } : state;
    case "toggleConnectMode":
      return {
        ...state,
        connectMode: !state.connectMode,
        panel: null,
        dialog: null,
        focusedId: null,
        focusRequest: null,
        returnView: undefined,
        fitRequest: state.fitRequest + 1,
      };
    case "home":
      return {
        ...state,
        panel: null,
        dialog: null,
        connectMode: false,
        searchOpen: false,
        focusedId: null,
        focusRequest: null,
        returnView: undefined,
        fitRequest: state.fitRequest + 1,
      };
  }
}

/** The person being inspected, if any. */
export function selectedPersonId(state: ExplorerState): string | null {
  return state.panel?.kind === "person" ? state.panel.id : state.panel?.kind === "path" ? state.panel.inspecting?.id ?? null : null;
}

/** The connection being inspected, if any. */
export function selectedEdgeId(state: ExplorerState): string | null {
  return state.panel?.kind === "edge" ? state.panel.id : null;
}
