"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import GraphCanvas from "@/components/graph/GraphCanvas";
import type { MapHandle } from "@/components/graph/useMapCamera";
import ContributionDialog from "@/components/dialogs/ContributionDialog";
import { firstRequest, incomingRequests } from "@/lib/contribution";
import InspectPanel from "@/components/panels/InspectPanel";
import ManagePanel from "@/components/panels/ManagePanel";
import RequestsPanel from "@/components/panels/RequestsPanel";
import Button from "@/components/ui/Button";
import { PlusIcon } from "@/components/ui/icons";
import { countOf } from "@/lib/count";
import { explorerReducer, openedByLink, type Panel } from "@/lib/explorer-state";
import { useGraphStore } from "@/lib/GraphStore";
import { findRelationship } from "@/lib/store-core";
import FirstRequestCard from "./FirstRequestCard";
import MapControls from "./MapControls";
import MapOverlays from "./MapOverlays";
import MobileNav from "./MobileNav";
import TopBar from "./TopBar";

/** Adding or changing a connection: with someone on the map, or with someone new. */
type Dialog = { personId: string } | { name: string };

/**
 * The map screen. The canvas fills the viewport; everything else floats over
 * it or slides in beside it.
 *
 * This component only connects the pieces: people and connections come from
 * the store, and what is open is kept by the explorer reducer.
 */
export default function AppShell({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const {
    data,
    hydrated,
    error,
    retry,
    claimedPersonId: meId,
  } = useGraphStore();
  const [{ panel, view }, dispatch] = useReducer(explorerReducer, useSearchParams(), openedByLink);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const map = useRef<MapHandle>(null);
  const clearArea = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Auto-dismiss the confirmation toast after a few seconds.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // ----- Derived values ----------------------------------------------------
  const people = useMemo(() => new Map(data.people.map(person => [person.id, person])), [data.people]);
  const personById = (id: string | null) => id ? people.get(id) ?? null : null;
  const me = personById(meId);
  // Someone may leave Circle while their profile is open here.
  const person = personById(panel?.kind === "person" ? panel.id : null);
  const requestCount = incomingRequests(data, meId).length;
  const summary = hydrated
    ? `${countOf(data.people.length, "person", "people")} · ${countOf(data.relationships.length, "connection")}`
    : "Loading…";

  const showRequests = panel?.kind === "requests" && me !== null;
  const showAdd = panel?.kind === "add" && me !== null;
  const panelOpen = !!person || showRequests || showAdd;
  const target = personById(dialog && "personId" in dialog ? dialog.personId : null);
  const newName = dialog && "name" in dialog ? dialog.name : undefined;
  const dialogOpen = !!target || newName !== undefined;
  // Below lg an open sheet or dialog takes over, so the bars step aside.
  const mobileSurfaceOpen = panelOpen || dialogOpen;

  // ----- Actions -----------------------------------------------------------
  const inspect = (id: string) => {
    setSearchOpen(false);
    dispatch({ type: "inspect", id, camera: map.current?.moved() });
  };
  const open = (kind: Exclude<Panel["kind"], "person">) => {
    setSearchOpen(false);
    dispatch({ type: "open", panel: { kind } });
  };
  const close = () => dispatch({ type: "close" });
  const openMe = () => { if (meId) inspect(meId); };

  const signOut = useCallback(async () => {
    if (!preview) await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }, [router, preview]);

  // Add, answer, or change my connection to someone.
  const editConnection = (id: string) => {
    if (meId && id !== meId) setDialog({ personId: id });
  };
  const createEntry = (name: string) => setDialog({ name });
  const ownTie = target && meId ? findRelationship(data, meId, target.id) : undefined;
  const alone = hydrated && !!meId && !data.relationships.some(r => r.personAId === meId || r.personBId === meId);

  const request = hydrated ? firstRequest(data, meId) : null;
  const requester = personById(request?.proposedByPersonId ?? null);

  return (
    <main className="graph-shell relative flex flex-col bg-paper">
      <TopBar
        me={me}
        summary={summary}
        requestCount={requestCount}
        addOpen={showAdd}
        searchOpen={searchOpen}
        hiddenOnMobile={mobileSurfaceOpen}
        onPickPerson={inspect}
        onNewEntry={createEntry}
        onRequests={() => open("requests")}
        onCloseSearch={() => setSearchOpen(false)}
        onAdd={() => (showAdd ? close() : open("add"))}
        onOpenMe={openMe}
        onSignOut={() => void signOut()}
      />

      <div className="relative min-h-0 flex-1">
        <div className={`relative ${person ? "h-[32dvh] lg:h-full" : "h-full"} ${panelOpen ? "lg:mr-[25.5rem]" : ""}`}>
          <GraphCanvas
            data={data}
            meId={meId}
            selectedId={person?.id ?? null}
            view={view}
            clearArea={clearArea}
            handle={map}
            onSelect={(id) => { if (id) inspect(id); else if (person) close(); }}
            onReady={() => setDrawn(true)}
          />
          {/* The part of the map that the bars leave free. */}
          <div ref={clearArea} aria-hidden className="pointer-events-none absolute inset-0 lg:top-[4.5rem]" />
        </div>

        <MapOverlays
          hiddenOnMobile={mobileSurfaceOpen}
          error={error}
          loading={!drawn && !error}
          onRetry={retry}
        />

        <MapControls
          hiddenOnMobile={mobileSurfaceOpen}
          canLocate={me !== null}
          onZoom={(direction) => map.current?.zoomBy(direction > 0 ? 1.6 : 1 / 1.6)}
          onFit={() => dispatch({ type: "showEveryone" })}
          onLocate={() => { if (meId) dispatch({ type: "locate", id: meId }); }}
        />

        {request && requester && !panelOpen && !dialogOpen && (
          <div className="pointer-events-none absolute inset-x-0 bottom-28 flex justify-center px-6">
            <div className="floating pointer-events-auto max-w-sm rounded-3xl px-6 py-5 text-center">
              <FirstRequestCard
                key={request.id}
                request={request}
                other={requester}
                invitedMe={me?.invitedByPersonId === requester.id}
                onAnswered={setToast}
              />
            </div>
          </div>
        )}
        {alone && !panelOpen && !dialogOpen && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center px-6 lg:bottom-28">
            <div className="floating pointer-events-auto max-w-sm rounded-3xl px-6 py-5 text-center">
              <p className="font-display text-2xl leading-tight text-ink">Your map starts with you</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                Add the people you know. Each one appears here, and the map
                fills in as they add theirs.
              </p>
              <Button variant="primary" className="mt-4" onClick={() => open("add")}>
                <PlusIcon size={18} />
                Add someone you know
              </Button>
            </div>
          </div>
        )}

        {showAdd && (
          <ManagePanel
            onClose={close}
            onPick={editConnection}
            onCreate={createEntry}
          />
        )}
        {showRequests && (
          <RequestsPanel
            onProfile={inspect}
            onEdit={editConnection}
            onChanged={setToast}
            onClose={close}
          />
        )}
        {person && (
          <InspectPanel
            key={person.id}
            person={person}
            data={data}
            onSelectPerson={inspect}
            onEdit={editConnection}
            onClose={close}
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
        searchOpen={searchOpen}
        onHome={() => { setSearchOpen(false); dispatch({ type: "showEveryone" }); }}
        onToggleSearch={() => setSearchOpen(!searchOpen)}
        onAdd={() => open("add")}
        onMe={openMe}
      />

      {dialogOpen && <ContributionDialog
        key={target?.id ?? "new"}
        person={target ?? undefined}
        tie={ownTie}
        initialName={newName}
        onClose={() => setDialog(null)}
        onSaved={(id, message, removed) => {
          setDialog(null);
          setToast(message);
          if (removed && person && !target?.claimed) close(); // They are gone from the map.
          else if (!removed && (showAdd || !target)) inspect(id);
        }}
      />}
    </main>
  );
}
