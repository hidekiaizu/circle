"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import GraphCanvas from "@/components/graph/GraphCanvas";
import ConnectionPathPanel from "@/components/panels/ConnectionPathPanel";
import { confirmedNetwork, connectionOverlay, mutualFriendIds, shortestRoutes } from "@/lib/connection-paths";
import ContributionDialog from "@/components/dialogs/ContributionDialog";
import { incomingRequests } from "@/lib/contribution";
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
import { reconcileLayout } from "@/lib/graph-layout";
import type { FitResult } from "@/lib/graph-view";
import { toForceGraphData } from "@/lib/graph";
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
export default function AppShell({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    data,
    hydrated,
    loading,
    error,
    claimedPersonId: meId,
  } = useGraphStore();
  const [state, dispatch] = useReducer(explorerReducer, false, initialExplorerState);
  const [colorBy, setColorBy] = useState<ColorBy>("major");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [toast, setToast] = useState<string | null>(null);

  // Auto-dismiss the confirmation toast after a few seconds.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // ----- Graph data for the canvas -----------------------------------------
  const filteredData = useMemo(() => filterGraphData(data, filters), [data, filters]);
  const projection = useMemo(() => toForceGraphData(data, undefined, colorBy), [data, colorBy]);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [layout, setLayout] = useState(() => ({
    projection, version: layoutVersion, graph: reconcileLayout(projection),
  }));
  let forceData = layout.graph;
  if (layout.projection !== projection || layout.version !== layoutVersion) {
    forceData = reconcileLayout(projection, layout.version === layoutVersion ? layout.graph : undefined);
    setLayout({ projection, version: layoutVersion, graph: forceData });
  }
  const readCamera = useRef<(() => FitResult | undefined) | null>(null);
  const visible = useMemo(() => ({
    people: new Set(filteredData.people.map(p => p.id)),
    ties: new Set(filteredData.relationships.map(r => r.id)),
  }), [filteredData]);

  // ----- Derived values ----------------------------------------------------
  const people = useMemo(() => new Map(data.people.map(person => [person.id, person])), [data.people]);
  const personById = (id: string | null) => id ? people.get(id) ?? null : null;
  const me = personById(meId);
  const selectedPerson = personById(selectedPersonId(state));
  const path = state.panel?.kind === "path" ? state.panel : null;
  const destination = personById(path?.id ?? null);
  const network = useMemo(() => confirmedNetwork(data), [data]);
  const mutualSubject = selectedPerson?.id ?? destination?.id;
  const mutuals = useMemo(() => meId && mutualSubject ? mutualFriendIds(network, meId, mutualSubject) : [], [network, meId, mutualSubject]);
  const showPath = !!(me && destination && path && !path.inspecting);
  const result = useMemo(() => showPath && meId && destination
    ? shortestRoutes(network, meId, destination.id) : null, [showPath, network, meId, destination]);
  const choice = Math.max(0, Math.min(path?.choice ?? 0, (result?.routes.length ?? 1) - 1));
  const route = result?.routes[choice];
  const mode = path?.mode;
  const overlay = useMemo(() => showPath && meId && destination && mode
    ? connectionOverlay(network, meId, destination.id, route, mutuals, mode) : null,
    [showPath, network, meId, destination, route, mutuals, mode]);
  const outsideFilters = !!overlay && ([...overlay.people].some(id => !visible.people.has(id)) ||
    [...overlay.ties].some(id => !visible.ties.has(id)));
  // Temporarily include a route member's neighborhood while inspecting them.
  // The underlying filter selection is still available on return.
  const mapVisible = useMemo(() => path?.inspecting ? {
    people: new Set(people.keys()), ties: new Set(data.relationships.map(r => r.id)),
  } : visible, [path?.inspecting, people, data.relationships, visible]);
  const focusedPerson = state.focusedId && mapVisible.people.has(state.focusedId) ? personById(state.focusedId) : null;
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
  const requestCount = incomingRequests(data, meId).length;
  const filterChips = activeFilterChips(filters);
  const summary = hydrated
    ? `${pluralize(filteredData.people.length, "person", "people")} · ${pluralize(filteredData.relationships.length, "connection", "connections")}`
    : "Loading…";

  // Which panel is actually showing. A panel whose subject has disappeared
  // (for example removed by someone else) simply is not rendered.
  const panel = state.panel;
  const showPerson = (panel?.kind === "person" || !!(path?.inspecting && destination)) && selectedPerson !== null;
  const showEdge = panel?.kind === "edge" && selectedRelationship !== null;
  const showConnections = (panel?.kind === "connections" || panel?.kind === "requests") && me !== null;
  const showAdd = panel?.kind === "add";
  const showFilters = panel?.kind === "filters";
  const panelOpen = showPath || showPerson || showEdge || showConnections || showAdd || showFilters;
  const dialogOpen = state.dialog !== null &&
    (state.dialog.kind !== "welcome" || hydrated) &&
    (state.dialog.kind !== "contribution" || !!personById(state.dialog.personId));
  // Below lg an open sheet or dialog takes over, so the bars step aside.
  const mobileSurfaceOpen = panelOpen || dialogOpen;

  // ----- Actions -----------------------------------------------------------
  const inspectResult = (id: string) => {
    const hidden = !visible.people.has(id);
    if (hidden) setFilters(EMPTY_FILTERS);
    dispatch({ type: "selectPerson", id, returnOnClose: true, filters: hidden ? filters : undefined, camera: readCamera.current?.() });
  };
  const openAdd = () => dispatch({ type: "openPanel", panel: "add" });
  const openMe = () => { if (meId) inspectResult(meId); };
  const locateMe = () => {
    if (!meId) return;
    if (!visible.people.has(meId)) setFilters(EMPTY_FILTERS);
    dispatch({ type: "locate", id: meId });
  };
  const closeProfile = () => {
    if (!path && state.returnView?.filters) setFilters(state.returnView.filters);
    if (showPath) requestAnimationFrame(() => document.getElementById("explore-connection")?.focus({ preventScroll: true }));
    dispatch({ type: "closePanel" });
  };

  const inspectPathPerson = (id: string) => {
    dispatch({ type: "inspectPathPerson", id, camera: path?.inspecting?.camera ?? readCamera.current?.() });
  };

  // Reconcile navigation in the same render as a changed authorization
  // projection, including any filter snapshot belonging to the return view.
  if (path && (!destination || !me)) {
    if (!path.origin && state.returnView?.filters) setFilters(state.returnView.filters);
    dispatch({ type: "pathUnavailable" });
  } else if (path?.inspecting && !selectedPerson) {
    dispatch({ type: "closePanel" });
  }

  const dismissWelcome = useCallback(() => {
    markWelcomeSeen();
    dispatch({ type: "closeDialog" });
  }, []);

  const signOut = useCallback(async () => {
    if (!preview) await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }, [router, preview]);

  const handleNodeSelect = (id: string | null) => {
    if (id && path) inspectPathPerson(id);
    else if (id) inspectResult(id);
    else if (showPerson || showPath) closeProfile();
    else dispatch({ type: "clearSelection" });
  };

  // Connect mode: tapping someone else asks how well I know them.
  const editConnection = (id: string) => {
    if (meId && id !== meId) dispatch({ type: "openDialog", dialog: { kind: "contribution", personId: id } });
  };
  const createEntry = (name: string) => dispatch({ type: "openDialog", dialog: { kind: "newPerson", name } });
  // Deep links: `?person=<id>` opens someone, `?panel=add|filters` and
  // `?dialog=key` open a surface. Handled once, after the graph has loaded.
  const deepLinkHandled = useRef(false);
  useEffect(() => {
    if (deepLinkHandled.current || !hydrated) return;
    const personId = searchParams.get("person");
    if (personId && !data.people.some((person) => person.id === personId)) return;
    deepLinkHandled.current = true;
    const panelParam = searchParams.get("panel");
    const dialogParam = searchParams.get("dialog");
    if (!personId && meId) queueMicrotask(() => dispatch({ type: "locate", id: meId }));
    if (!personId && !panelParam && !dialogParam) {
      if (!requestCount && !readWelcomeSeen()) {
        queueMicrotask(() => dispatch({ type: "openDialog", dialog: { kind: "welcome" } }));
      }
      return;
    }
    // Deferred so the effect body itself does not set state.
    queueMicrotask(() => {
      markWelcomeSeen();
      dispatch({ type: "closeDialog" });
      if (personId) dispatch({ type: "selectPerson", id: personId });
      if (panelParam === "add" || panelParam === "filters" || panelParam === "requests") dispatch({ type: "openPanel", panel: panelParam });
      if (panelParam === "connections" && meId) dispatch({ type: "openConnections", meId });
      if (dialogParam === "key") dispatch({ type: "openDialog", dialog: { kind: "key" } });
      if (dialogParam === "welcome") dispatch({ type: "openDialog", dialog: { kind: "welcome" } });
    });
  }, [hydrated, searchParams, data.people, meId, requestCount]);

  const dialog = state.dialog;
  const target = dialog?.kind === "contribution" ? personById(dialog.personId) : null;
  const ownTie = target && meId ? findRelationship(data, meId, target.id) : undefined;
  const alone = hydrated && !!meId && !data.relationships.some(r => r.personAId === meId || r.personBId === meId);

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
        onPickPerson={inspectResult}
        onNewEntry={createEntry}
        onRequests={() => dispatch({ type: "openPanel", panel: "requests" })}
        onCloseSearch={() => dispatch({ type: "closeSearch" })}
        onAdd={() => dispatch({ type: "togglePanel", panel: "add" })}
        onOpenMe={openMe}
        onToggleConnectMode={() => dispatch({ type: "toggleConnectMode" })}
        onReorganize={() => { setLayoutVersion(version => version + 1); dispatch({ type: "fit" }); }}
        onShowKey={() => dispatch({ type: "openDialog", dialog: { kind: "key" } })}
        onShowWelcome={() => dispatch({ type: "openDialog", dialog: { kind: "welcome" } })}
        onSignOut={() => void signOut()}
      />

      <div className="relative min-h-0 flex-1">
        <div className={`${showPath ? "h-[44dvh] lg:h-full" : showPerson ? "h-[32dvh] lg:h-full" : "h-full"} ${panelOpen ? "lg:mr-[25.5rem]" : ""}`}>
          <GraphCanvas
            data={forceData}
            projection={projection}
            visible={mapVisible}
            overlay={overlay}
            readCamera={readCamera}
            restoreRequest={state.restoreRequest}
            selectedId={showPath ? destination.id : showPerson ? selectedPerson.id : null}
            meId={meId}
            focusedId={showPath ? null : focusedPerson?.id ?? null}
            onSelect={handleNodeSelect}
            focusRequest={state.focusRequest}
            fitRequest={state.fitRequest}
            zoomRequest={state.zoomRequest}
            connectMode={state.connectMode}
            pendingSourceId={state.connectMode ? meId : null}
            onNodeClickConnect={editConnection}
            onLinkClick={(id) => { if (!showPath && !state.connectMode) dispatch({ type: "selectEdge", id }); }}
          />
        </div>

        <MapOverlays
          hiddenOnMobile={mobileSurfaceOpen}
          connectMode={state.connectMode}
          onStopConnecting={() => dispatch({ type: "toggleConnectMode" })}
          error={error}
          loading={loading}
          focus={!path && focusedPerson ? { name: focusedPerson.name, connections: focusedConnections } : null}
          onShowAll={() => dispatch({ type: "showAll" })}
          chips={path ? [] : filterChips}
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
          onLocate={locateMe}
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
            onPick={editConnection}
            onCreate={createEntry}
          />
        )}
        {showConnections && (
          <ConnectionsEditor
            inbox={panel?.kind === "requests"}
            onProfile={inspectResult}
            onAdd={openAdd}
            onEdit={editConnection}
            onChanged={setToast}
            onClose={() => dispatch({ type: "closePanel" })}
          />
        )}
        {showPath && result && <ConnectionPathPanel viewer={me} destination={destination} people={people}
          mutuals={mutuals} mode={path.mode} routes={result.routes} choice={choice} hasMore={result.hasMore}
          outsideFilters={outsideFilters} onChange={(mode, choice) => dispatch({ type: "changePath", mode, choice })}
          onInspect={inspectPathPerson} onClose={closeProfile} />}
        {showPerson && (
          <InspectPanel
            key={selectedPerson.id}
            person={selectedPerson}
            data={data}
            onSelectPerson={path ? inspectPathPerson : inspectResult}
            network={network}
            mutualCount={mutuals.length}
            backToPath={path ? closeProfile : undefined}
            onExplore={mode => dispatch({ type: "openPath", id: selectedPerson.id, mode, camera: readCamera.current?.() })}
            onEdit={editConnection}
            onEditConnections={(id) => {
              if (id === meId) dispatch({ type: "openConnections", meId: id });
            }}
            onClose={closeProfile}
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
              onSelectPerson={inspectResult}
              onEdit={editConnection}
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
            className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-[60] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 animate-fade-in rounded-full bg-ink px-5 py-2.5 text-center text-sm text-paper shadow-float lg:absolute lg:bottom-6"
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
      {(target || dialog?.kind === "newPerson") && <ContributionDialog
        key={target?.id ?? "new"}
        person={target ?? undefined}
        tie={ownTie}
        initialName={dialog?.kind === "newPerson" ? dialog.name : undefined}
        onClose={() => dispatch({ type: "closeDialog" })}
        onSaved={(id, message, removed) => {
          dispatch({ type: "closeDialog" });
          setToast(message);
          if (removed && (showEdge || (showPerson && !target?.claimed))) dispatch({ type: "showAll" });
          else if (!removed && (showAdd || dialog?.kind === "newPerson")) inspectResult(id);
        }}
      />}
    </main>
  );
}
