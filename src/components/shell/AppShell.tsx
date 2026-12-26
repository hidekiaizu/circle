"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ContributionDialog from "@/components/dialogs/ContributionDialog";
import GraphCanvas from "@/components/graph/GraphCanvas";
import type { MapHandle } from "@/components/graph/useMapCamera";
import InspectPanel from "@/components/panels/InspectPanel";
import ManagePanel from "@/components/panels/ManagePanel";
import RequestsPanel from "@/components/panels/RequestsPanel";
import Button from "@/components/ui/Button";
import { PlusIcon } from "@/components/ui/icons";
import { firstRequest, incomingRequests } from "@/lib/contribution";
import { explorerReducer, openedByLink } from "@/lib/explorer-state";
import { tiesOf } from "@/lib/graph";
import { useGraphStore } from "@/lib/GraphStore";
import { findRelationship } from "@/lib/store-core";
import FirstRequestCard from "./FirstRequestCard";
import MapControls from "./MapControls";
import TopBar, { AddButton, RequestsButton } from "./TopBar";

const TOAST_MS = 4000;

/** Adding or changing a connection: with someone on the map, or with someone new. */
type Dialog = { personId: string } | { name: string };

/**
 * The map screen. The map fills the window and everything else floats over
 * it. This component only connects the pieces: people and connections come
 * from the store, and what is open is kept by the explorer reducer.
 */
export default function AppShell({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const { data, hydrated, error, retry, claimedPersonId: meId } = useGraphStore();
  const [{ panel, view }, dispatch] = useReducer(explorerReducer, useSearchParams(), openedByLink);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [drawn, setDrawn] = useState(false);
  const map = useRef<MapHandle>(null);
  const clearArea = useRef<HTMLDivElement>(null);

  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const people = useMemo(() => new Map(data.people.map((person) => [person.id, person])), [data.people]);
  const me = (meId && people.get(meId)) || null;
  // Someone may leave Circle while their profile is open here.
  const person = panel?.kind === "person" ? people.get(panel.id) : undefined;
  const requestCount = incomingRequests(data, meId).length;
  const request = firstRequest(data, meId);
  const alone = useMemo(() => tiesOf(data, meId).size === 0, [data, meId]);
  const requester = people.get(request?.proposedByPersonId ?? "");
  const starting = !!me && !person && (!!request || alone);
  const target = dialog && "personId" in dialog ? people.get(dialog.personId) : undefined;
  const newName = dialog && "name" in dialog ? dialog.name : undefined;

  const close = () => dispatch({ type: "close" });
  const inspect = (id: string) => dispatch({ type: "inspect", id, camera: map.current?.moved() });
  const openAdd = () => dispatch({ type: "open", panel: { kind: "add" } });
  const editConnection = (personId: string) => setDialog({ personId });
  const createEntry = (name: string) => setDialog({ name });
  const actions = {
    requestCount,
    onRequests: () => (panel?.kind === "requests" ? close() : dispatch({ type: "open", panel: { kind: "requests" } })),
    onAdd: () => (panel?.kind === "add" ? close() : openAdd()),
  };

  async function signOut() {
    try {
      if (!preview) await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } catch {
      setToast("Couldn’t sign out. Check your connection.");
    }
  }

  return (
    <main className="relative h-dvh overflow-hidden bg-map [--edge-b:max(0.75rem,env(safe-area-inset-bottom))] [--edge-x:max(0.75rem,env(safe-area-inset-left),env(safe-area-inset-right))]">
      <div className="absolute inset-0">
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
      </div>

      {!drawn && !error && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="sr-only">Loading the map</span>
          <span aria-hidden className="size-5 animate-wait rounded-full bg-accent" />
        </div>
      )}

      {hydrated && (
        <div className="pointer-events-none absolute inset-0 flex flex-col gap-3 px-(--edge-x) pt-[max(0.75rem,env(safe-area-inset-top))] pb-(--edge-b)">
          <TopBar
            {...actions}
            me={me}
            peopleCount={data.people.length}
            className={person ? "max-md:hidden" : ""}
            onPerson={inspect}
            onMissing={createEntry}
            onMe={() => { if (person && person === me) close(); else if (me) inspect(me.id); }}
          />

          <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <div ref={clearArea} className="flex min-h-0 flex-1 items-end justify-end">
                <div className={`md:absolute md:bottom-0 md:left-0 ${person ? "max-md:hidden" : ""}`}>
                  <MapControls
                    onZoom={(factor) => map.current?.zoomBy(factor)}
                    onEveryone={() => dispatch({ type: "showEveryone" })}
                    onMe={() => { if (me) dispatch({ type: "locate", id: me.id }); }}
                  />
                </div>
              </div>
              {starting && (
                <section className="floating pointer-events-auto mx-auto w-full max-w-sm shrink-0 animate-fade-in rounded-3xl p-5 text-center">
                  {request && requester ? (
                    <FirstRequestCard
                      key={request.id}
                      request={request}
                      other={requester}
                      invitedMe={me.invitedByPersonId === requester.id}
                      onAnswered={setToast}
                    />
                  ) : (
                    <>
                      <h2 className="text-lg leading-tight font-semibold">Your map starts with you</h2>
                      <p className="mt-1.5 mb-4 text-[15px] leading-relaxed text-muted">
                        Add the people you know. Each one appears here, and the map fills in as they add theirs.
                      </p>
                      <Button variant="primary" onClick={openAdd}><PlusIcon />Add someone</Button>
                    </>
                  )}
                </section>
              )}
            </div>

            {me && panel?.kind === "add" && (
              <ManagePanel onPick={editConnection} onCreate={createEntry} onClose={close} />
            )}
            {me && panel?.kind === "requests" && <RequestsPanel onProfile={inspect} onEdit={editConnection} onChanged={setToast} onClose={close} />}
            {person && (
              <InspectPanel
                key={person.id}
                person={person}
                data={data}
                onSelectPerson={inspect}
                onEdit={editConnection}
                onSignOut={() => void signOut()}
                onClose={close}
              />
            )}
            {/* Panels float over this, so keep their place free. */}
            {me && panel && <div aria-hidden className={`shrink-0 md:w-96 ${person ? "max-md:h-[66dvh]" : "max-md:hidden"}`} />}
          </div>

          {me && !person && !(starting && !request) && (
            <div className="flex items-center justify-between md:hidden">
              <div><RequestsButton {...actions} /></div>
              <AddButton {...actions} />
            </div>
          )}
        </div>
      )}

      {/* Messages: under the top bar, instead of it where a profile hides it, or
          in the middle while there is no map yet. */}
      <div className={`pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4 ${
        hydrated ? `top-[calc(4.25rem+env(safe-area-inset-top))] ${person ? "max-md:top-[max(0.75rem,env(safe-area-inset-top))]" : ""}` : "inset-y-0 justify-center"}`}>
        {error && (
          <div role="alert" className="floating pointer-events-auto flex items-center gap-1 rounded-full py-1 pr-1 pl-5 text-[15px]">
            {error}
            <Button variant="ghost" onClick={retry}>Try again</Button>
          </div>
        )}
        <p role="status" className={toast ? "animate-fade-in rounded-full bg-ink px-5 py-2.5 text-center text-[15px] font-medium text-surface shadow-float" : "sr-only"}>{toast}</p>
      </div>

      {me && (target || newName !== undefined) && (
        <ContributionDialog
          key={target?.id ?? "new"}
          person={target}
          tie={target && findRelationship(data, me.id, target.id)}
          initialName={newName}
          onClose={() => setDialog(null)}
          onSaved={(id, message, removed) => {
            setDialog(null);
            setToast(message);
            if (removed && person && !target?.claimed) close(); // They are gone from the map.
            else if (!removed && (panel?.kind === "add" || !target)) inspect(id);
          }}
        />
      )}
    </main>
  );
}
