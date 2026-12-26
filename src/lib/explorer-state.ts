/**
 * What is open on the map screen, as one small state machine.
 *
 * The screen has a single panel slot (a side card on desktop, a sheet on
 * phones) and a single dialog slot, so two panels can never fight for space
 * and "what is showing" is always one value, not a dozen booleans.
 * Pure, so every transition can be unit tested.
 */

import type { FitResult } from "./graph-view";

export type Panel =
  | { kind: "person"; id: string }
  | { kind: "add" }
  | { kind: "requests" };

export type Dialog =
  | { kind: "welcome" }
  | { kind: "contribution"; personId: string }
  | { kind: "newPerson"; name: string };

interface ReturnView {
  panel: Panel | null;
  focusedId: string | null;
  camera?: FitResult;
}

export interface FocusRequest {
  id: string;
  nonce: number;
  everyone?: boolean;
}

export interface ExplorerState {
  panel: Panel | null;
  returnView?: ReturnView;
  restoreRequest?: { camera: FitResult };
  dialog: Dialog | null;
  /** The person whose one-hop neighborhood the map is narrowed to. */
  focusedId: string | null;
  /** Phone-only search row under the top bar. */
  searchOpen: boolean;
  /**
   * Bumped to make the canvas re-center on a person, even the same one twice.
   * With `everyone`, the whole map stays in view around them.
   */
  focusRequest: FocusRequest | null;
  /** Bumped to make the canvas frame everything visible. */
  fitRequest: number;
  zoomRequest: { direction: 1 | -1; nonce: number } | null;
}

export type ExplorerAction =
  | { type: "selectPerson"; id: string; returnOnClose?: boolean; camera?: FitResult }
  | { type: "locate"; id: string }
  /** Arriving on the map: everyone in view, centered on me. */
  | { type: "land"; id: string }
  /** A tap on empty map: put away whatever was being inspected. */
  | { type: "clearSelection" }
  | { type: "openPanel"; panel: "add" | "requests" }
  | { type: "togglePanel"; panel: "add" | "requests" }
  | { type: "closePanel" }
  | { type: "openDialog"; dialog: Dialog }
  | { type: "closeDialog" }
  /** Leave a person's neighborhood and frame the whole map. */
  | { type: "showAll" }
  | { type: "fit" }
  | { type: "zoom"; direction: 1 | -1 }
  | { type: "toggleSearch" }
  | { type: "closeSearch" }
  /** Phone "Map" tab: close everything and show the whole map. */
  | { type: "home" };

export function initialExplorerState(showWelcome: boolean): ExplorerState {
  return {
    panel: null,
    dialog: showWelcome ? { kind: "welcome" } : null,
    focusedId: null,
    searchOpen: false,
    focusRequest: null,
    fitRequest: 0,
    zoomRequest: null,
  };
}

const inspecting = (panel: Panel | null) => panel?.kind === "person";

function focusOn(state: ExplorerState, id: string): Pick<ExplorerState, "focusedId" | "focusRequest"> {
  return { focusedId: id, focusRequest: { id, nonce: (state.focusRequest?.nonce ?? 0) + 1 } };
}

export function explorerReducer(state: ExplorerState, action: ExplorerAction): ExplorerState {
  switch (action.type) {
    case "locate":
      return { ...state, ...focusOn(state, action.id), panel: null, returnView: undefined, searchOpen: false };
    case "land":
      return { ...state, focusedId: null, focusRequest: { ...focusOn(state, action.id).focusRequest!, everyone: true } };
    case "selectPerson": {
      const saved = { focusedId: state.focusedId, panel: state.panel, camera: action.camera };
      return {
        ...state,
        ...focusOn(state, action.id),
        returnView: action.returnOnClose ? state.returnView ?? saved : undefined,
        panel: { kind: "person", id: action.id },
        searchOpen: false,
      };
    }
    case "clearSelection":
      return inspecting(state.panel) ? { ...state, panel: null } : state;
    case "openPanel":
      return { ...state, returnView: undefined, panel: { kind: action.panel }, searchOpen: false };
    case "togglePanel":
      return state.panel?.kind === action.panel
        ? { ...state, panel: null }
        : { ...state, returnView: undefined, panel: { kind: action.panel }, searchOpen: false };
    case "closePanel":
      if (state.panel?.kind === "person" && state.returnView) {
        const { focusedId, panel, camera } = state.returnView;
        return { ...state, panel, focusedId, returnView: undefined, restoreRequest: camera ? { camera } : undefined,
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
      return { ...state, focusRequest: state.focusRequest?.everyone ? null : state.focusRequest, fitRequest: state.fitRequest + 1 };
    case "zoom":
      return {
        ...state,
        zoomRequest: { direction: action.direction, nonce: (state.zoomRequest?.nonce ?? 0) + 1 },
      };
    case "toggleSearch":
      return {
        ...state,
        searchOpen: !state.searchOpen,
      };
    case "closeSearch":
      return state.searchOpen ? { ...state, searchOpen: false } : state;
    case "home":
      return {
        ...state,
        panel: null,
        dialog: null,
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
  return state.panel?.kind === "person" ? state.panel.id : null;
}
