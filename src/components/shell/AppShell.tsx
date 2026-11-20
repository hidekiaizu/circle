"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import GraphCanvas from "@/components/graph/GraphCanvas";
import ClosenessDialog from "@/components/dialogs/ClosenessDialog";
import MapKey from "@/components/dialogs/MapKey";
import Welcome from "@/components/dialogs/Welcome";
import ConnectionsEditor from "@/components/panels/ConnectionsEditor";
import EdgeInspector from "@/components/panels/EdgeInspector";
import FilterSheet from "@/components/panels/FilterSheet";
import InspectPanel from "@/components/panels/InspectPanel";
import ManagePanel from "@/components/panels/ManagePanel";
import Button from "@/components/ui/Button";
import { PlusIcon } from "@/components/ui/icons";
import {
  explorerReducer,
  initialExplorerState,
  selectedEdgeId,
  selectedPersonId,
} from "@/lib/explorer-state";
import { toForceGraphData, type ForceGraphData } from "@/lib/graph";
import { useGraphStore } from "@/lib/GraphStore";
import {
  activeFilterChips,
  clearChipFilters,
  clearFilter,
  EMPTY_FILTERS,
  filterGraphData,
  type ColorBy,
  type FilterKey,
} from "@/lib/selectors";
import { findRelationship } from "@/lib/store-core";
import { myCloseness } from "@/lib/types";
import MapControls from "./MapControls";
import MapOverlays from "./MapOverlays";
import MobileNav from "./MobileNav";
import TopBar from "./TopBar";

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

const WELCOME_KEY = "circle:welcome-seen:v1";

function readWelcomeSeen(): boolean {
  try {
    return window.localStorage.getItem(WELCOME_KEY) === "1";
  } catch {
    return true;
  }
}

function markWelcomeSeen(): void {
  try {
    window.localStorage.setItem(WELCOME_KEY, "1");
  } catch {
    // ignore
  }
}

/**
 * The map screen. The canvas fills the viewport; everything else floats over
 * it or slides in beside it.
 *
 * This component only wires things together: graph data comes from the
 * store, "what is open" lives in the explorer reducer, and each visible piece
 * is its own component under shell/, panels/, and dialogs/.
 */
export default function AppShell() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    data,
    hydrated,
    loading,
    error,
    claimedPersonId: meId,
    setRelationship,
    removeRelationship,
  } = useGraphStore();
  const [state, dispatch] = useReducer(explorerReducer, false, initialExplorerState);
  const [colorBy, setColorBy] = useState<ColorBy>("major");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [toast, setToast] = useState<string | null>(null);

  // First visit: offer the introduction. Read after mount so the server and
  // the first client render agree.
  useEffect(() => {
    if (readWelcomeSeen()) return;
    queueMicrotask(() => dispatch({ type: "openDialog", dialog: { kind: "welcome" } }));
  }, []);

  // Auto-dismiss the confirmation toast after a few seconds.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // ----- Graph data for the canvas -----------------------------------------
  const filteredData = useMemo(() => filterGraphData(data, filters), [data, filters]);
  const visualSource = useMemo(() => ({ data: filteredData, colorBy }), [filteredData, colorBy]);
  const [visualGraph, setVisualGraph] = useState(() => ({
    source: visualSource,
    graph: toForceGraphData(visualSource.data, undefined, colorBy),
  }));
  // React's conditional state adjustment keeps simulation coordinates while
  // letting the canvas receive the new graph in the same render as an edit.
  let currentVisualGraph = visualGraph;
  if (visualGraph.source !== visualSource) {
    currentVisualGraph = {
      source: visualSource,
      graph: toForceGraphData(visualSource.data, visualGraph.graph, colorBy),
    };
    setVisualGraph(currentVisualGraph);
  }
  const forceData: ForceGraphData = currentVisualGraph.graph;

  // ----- Derived values ----------------------------------------------------
  const personById = useCallback(
    (id: string | null) => (id ? (data.people.find((person) => person.id === id) ?? null) : null),
    [data.people],
  );
  const nameOf = useCallback((id: string) => personById(id)?.name ?? "someone", [personById]);

  const me = personById(meId);
  const selectedPerson = personById(selectedPersonId(state));
  const focusedPerson = personById(state.focusedId);
  const selectedRelationship = useMemo(() => {
    const id = selectedEdgeId(state);
    return id ? (data.relationships.find((relationship) => relationship.id === id) ?? null) : null;
  }, [data.relationships, state]);

  const focusedConnections = focusedPerson
    ? filteredData.relationships.filter(
        (relationship) =>
          relationship.personAId === focusedPerson.id || relationship.personBId === focusedPerson.id,
      ).length
    : 0;
  const requestCount = meId
    ? data.relationships.filter(
        (relationship) =>
          !relationship.confirmed &&
          relationship.proposedByPersonId !== null &&
          relationship.proposedByPersonId !== meId &&
          (relationship.personAId === meId || relationship.personBId === meId),
      ).length
    : 0;
  const filterChips = activeFilterChips(filters);
  const summary = hydrated
    ? `${pluralize(forceData.nodes.length, "person", "people")} · ${pluralize(forceData.links.length, "connection", "connections")}`
    : "Loading…";

  // Which panel is actually showing. A panel whose subject has disappeared
  // (for example removed by someone else) simply is not rendered.
  const panel = state.panel;
  const showPerson = panel?.kind === "person" && selectedPerson !== null;
  const showEdge = panel?.kind === "edge" && selectedRelationship !== null;
  const showConnections = panel?.kind === "connections" && me !== null;
  const showAdd = panel?.kind === "add";
  const showFilters = panel?.kind === "filters";
  const panelOpen = showPerson || showEdge || showConnections || showAdd || showFilters;
  // A full-height card sits beside the map on desktop; the canvas makes room
  // for it so a focused person is centered in what remains visible.
  const reserveForPanel = showPerson || showEdge || showConnections || showAdd;
  const dialogOpen = state.dialog !== null && (state.dialog.kind !== "welcome" || hydrated);
  // Below lg an open sheet or dialog takes over, so the bars step aside.
  const mobileSurfaceOpen = panelOpen || dialogOpen;

  // ----- Actions -----------------------------------------------------------
  const selectPerson = useCallback((id: string) => dispatch({ type: "selectPerson", id }), []);
  const openAdd = useCallback(() => dispatch({ type: "openPanel", panel: "add" }), []);
  const openMe = useCallback(() => {
    if (meId) dispatch({ type: "selectPerson", id: meId });
  }, [meId]);

  const dismissWelcome = useCallback(() => {
    markWelcomeSeen();
    dispatch({ type: "closeDialog" });
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }, [router]);

  const handleNodeSelect = useCallback((id: string | null) => {
    dispatch(id ? { type: "selectPerson", id } : { type: "clearSelection" });
  }, []);

  // Connect mode: tapping someone else asks how well I know them.
  const handleConnectClick = useCallback(
    (id: string) => {
      if (!meId || id === meId) return;
      dispatch({ type: "openDialog", dialog: { kind: "closeness", personId: id } });
    },
    [meId],
  );

  const handleLinkClick = useCallback(
    (linkId: string) => {
      const relationship = data.relationships.find((candidate) => candidate.id === linkId);
      if (!relationship) return;
      if (!state.connectMode) {
        dispatch({ type: "selectEdge", id: linkId });
        return;
      }
      // In connect mode, tapping one of my own lines removes it.
      if (meId !== relationship.personAId && meId !== relationship.personBId) return;
      const other = relationship.personAId === meId ? relationship.personBId : relationship.personAId;
      removeRelationship(linkId);
      setToast(`Removed your connection with ${nameOf(other)}`);
    },
    [data.relationships, meId, nameOf, removeRelationship, state.connectMode],
  );

  // Deep links: `?person=<id>` opens someone, `?panel=add|filters` and
  // `?dialog=key` open a surface. Handled once, after the graph has loaded.
  const deepLinkHandled = useRef(false);
  useEffect(() => {
    if (deepLinkHandled.current || !hydrated) return;
    const personId = searchParams.get("person");
    if (personId && !data.people.some((person) => person.id === personId)) return; // still loading
    deepLinkHandled.current = true;
    const panelParam = searchParams.get("panel");
    const dialogParam = searchParams.get("dialog");
    if (!personId && !panelParam && !dialogParam) return;
    // Deferred so the effect body itself does not set state.
    queueMicrotask(() => {
      markWelcomeSeen();
      dispatch({ type: "closeDialog" });
      if (personId) dispatch({ type: "selectPerson", id: personId });
      if (panelParam === "add" || panelParam === "filters") dispatch({ type: "openPanel", panel: panelParam });
      if (panelParam === "connections" && meId) dispatch({ type: "openConnections", meId });
      if (dialogParam === "key") dispatch({ type: "openDialog", dialog: { kind: "key" } });
      if (dialogParam === "welcome") dispatch({ type: "openDialog", dialog: { kind: "welcome" } });
    });
  }, [hydrated, searchParams, data.people, meId]);

  const closenessTarget = state.dialog?.kind === "closeness" ? personById(state.dialog.personId) : null;
  const closenessExisting =
    closenessTarget && meId ? (findRelationship(data, meId, closenessTarget.id) ?? null) : null;
  const alone = hydrated && !loading && data.people.length <= 1;

  return (
    <main className="graph-shell relative flex flex-col bg-paper">
      <TopBar
        people={data.people}
        me={me}
        summary={summary}
        requestCount={requestCount}
        addOpen={showAdd}
        connectMode={state.connectMode}
        searchOpen={state.searchOpen}
        hiddenOnMobile={mobileSurfaceOpen}
        onPickPerson={selectPerson}
        onCloseSearch={() => dispatch({ type: "closeSearch" })}
        onAdd={() => dispatch({ type: "togglePanel", panel: "add" })}
        onOpenMe={openMe}
        onToggleConnectMode={() => dispatch({ type: "toggleConnectMode" })}
        onShowKey={() => dispatch({ type: "openDialog", dialog: { kind: "key" } })}
        onShowWelcome={() => dispatch({ type: "openDialog", dialog: { kind: "welcome" } })}
        onSignOut={() => void signOut()}
      />

      <div className="relative min-h-0 flex-1">
        <div className={`h-full ${reserveForPanel ? "lg:mr-[25.5rem]" : ""}`}>
          <GraphCanvas
            data={forceData}
            selectedId={showPerson ? selectedPerson.id : null}
            meId={meId}
            focusedId={focusedPerson?.id ?? null}
            onSelect={handleNodeSelect}
            focusRequest={state.focusRequest}
            fitRequest={state.fitRequest}
            zoomRequest={state.zoomRequest}
            connectMode={state.connectMode}
            pendingSourceId={state.connectMode ? meId : null}
            onNodeClickConnect={handleConnectClick}
            onLinkClick={handleLinkClick}
          />
        </div>

        <MapOverlays
          hiddenOnMobile={mobileSurfaceOpen}
          connectMode={state.connectMode}
          onStopConnecting={() => dispatch({ type: "toggleConnectMode" })}
          error={error}
          loading={loading}
          focus={focusedPerson ? { name: focusedPerson.name, connections: focusedConnections } : null}
          onShowAll={() => dispatch({ type: "showAll" })}
          chips={filterChips}
          onRemoveChip={(key) => setFilters((current) => clearFilter(current, key as FilterKey))}
          onClearChips={() => setFilters(clearChipFilters)}
        />

        <MapControls
          hiddenOnMobile={mobileSurfaceOpen}
          canLocate={me !== null}
          filtersOpen={showFilters}
          filterCount={filterChips.length}
          onZoom={(direction) => dispatch({ type: "zoom", direction })}
          onFit={() => dispatch({ type: "fit" })}
          onLocate={openMe}
          onFilters={() => dispatch({ type: "togglePanel", panel: "filters" })}
          onKey={() => dispatch({ type: "openDialog", dialog: { kind: "key" } })}
        />

        {alone && !panelOpen && !dialogOpen && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center px-6 lg:bottom-28">
            <div className="floating pointer-events-auto max-w-sm rounded-3xl px-6 py-5 text-center">
              <p className="font-display text-2xl leading-tight text-ink">Your map starts with you</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                Add the people you know. Each one appears here, and the map
                fills in as they add theirs.
              </p>
              <Button variant="primary" className="mt-4" onClick={openAdd}>
                <PlusIcon size={18} />
                Add someone you know
              </Button>
            </div>
          </div>
        )}

        {showAdd && (
          <ManagePanel
            onClose={() => dispatch({ type: "closePanel" })}
            onChanged={setToast}
            onPersonAdded={selectPerson}
            onPersonConnected={selectPerson}
          />
        )}
        {showConnections && (
          <ConnectionsEditor
            person={me}
            onChanged={setToast}
            onClose={() => dispatch({ type: "closePanel" })}
          />
        )}
        {showPerson && (
          <InspectPanel
            key={selectedPerson.id}
            person={selectedPerson}
            data={data}
            onSelectPerson={selectPerson}
            onEditConnections={(id) => {
              if (id === meId) dispatch({ type: "openConnections", meId: id });
            }}
            onClose={() => dispatch({ type: "closePanel" })}
          />
        )}
        {showEdge && (() => {
          const personA = personById(selectedRelationship.personAId);
          const personB = personById(selectedRelationship.personBId);
          if (!personA || !personB) return null;
          return (
            <EdgeInspector
              relationship={selectedRelationship}
              personA={personA}
              personB={personB}
              onSelectPerson={selectPerson}
              onRemoved={(aName, bName) => setToast(`Removed the connection between ${aName} and ${bName}`)}
              onClose={() => dispatch({ type: "closePanel" })}
            />
          );
        })()}
        {showFilters && (
          <FilterSheet
            people={data.people}
            filters={filters}
            onFiltersChange={setFilters}
            colorBy={colorBy}
            onColorByChange={setColorBy}
            onClose={() => dispatch({ type: "closePanel" })}
          />
        )}

        {/* Confirmation toast: above the phone bottom bar and sheet footers. */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-[60] max-w-[calc(100vw-2rem)] -translate-x-1/2 animate-fade-in rounded-full bg-ink px-5 py-2.5 text-center text-sm text-paper shadow-float lg:absolute lg:bottom-6"
          >
            {toast}
          </div>
        )}
      </div>

      <MobileNav
        hidden={mobileSurfaceOpen}
        canAdd={me !== null}
        searchOpen={state.searchOpen}
        filtersOpen={showFilters}
        filterCount={filterChips.length}
        onHome={() => dispatch({ type: "home" })}
        onToggleSearch={() => dispatch({ type: "toggleSearch" })}
        onAdd={openAdd}
        onFilters={() => dispatch({ type: "openPanel", panel: "filters" })}
        onMe={openMe}
      />

      {state.dialog?.kind === "key" && <MapKey onClose={() => dispatch({ type: "closeDialog" })} />}
      {state.dialog?.kind === "welcome" && hydrated && (
        <Welcome
          onStart={() => {
            dismissWelcome();
            openAdd();
          }}
          onShowKey={() => {
            markWelcomeSeen();
            dispatch({ type: "openDialog", dialog: { kind: "key" } });
          }}
          onClose={dismissWelcome}
        />
      )}
      {closenessTarget && meId && (
        <ClosenessDialog
          name={closenessTarget.name}
          connected={closenessExisting !== null}
          current={closenessExisting ? myCloseness(closenessExisting) : null}
          onPick={(category) => {
            setRelationship(meId, closenessTarget.id, category);
            if (category === null) setToast(`Removed your connection with ${closenessTarget.name}`);
            else if (closenessExisting) setToast(`Updated your connection with ${closenessTarget.name}`);
            else setToast(`You said you know ${closenessTarget.name}`);
            dispatch({ type: "closeDialog" });
          }}
          onCancel={() => dispatch({ type: "closeDialog" })}
        />
      )}
    </main>
  );
}
