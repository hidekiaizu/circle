"use client";

import { useId, useState } from "react";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import { useGraphStore } from "@/lib/GraphStore";
import { connectionStatus, incomingRequests } from "@/lib/contribution";
import PanelSheet from "./PanelSheet";

/** Connections other people reported that are waiting for my answer. */
export default function RequestsPanel({ onClose, onProfile, onEdit, onChanged }: {
  onClose: () => void;
  onProfile: (id: string) => void;
  onEdit: (id: string) => void;
  onChanged: (message: string) => void;
}) {
  const { data, claimedPersonId: me, contribute } = useGraphStore();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const id = useId();
  const rows = incomingRequests(data, me);
  const peopleById = new Map(data.people.map(person => [person.id, person]));
  const visibleRows = rows.flatMap(tie => {
    const other = peopleById.get(tie.personAId === me ? tie.personBId : tie.personAId);
    return other ? [{ tie, other }] : [];
  });

  async function respond(requestId: string, accept: boolean) {
    setPending(requestId);
    setError("");
    try {
      await contribute(accept ? { action: "updateRelationship", id: requestId, patch: { confirmed: true, closeness: null, kinds: [] } }
        : { action: "deleteRelationship", id: requestId, pendingOnly: true });
      onChanged(accept ? "Connection acknowledged" : "Request declined");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update this request."); }
    finally { setPending(null); }
  }
  return <PanelSheet
    labelledBy={id}
    onClose={onClose}
    desktop="popover"
    mobileHeight="max-h-[85dvh]"
    title={<>
    <p className="eyebrow">Awaiting your reply</p>
    <h2 id={id} className="font-display text-3xl">Connection requests</h2>
  </>}>
    {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
    {rows.length > 0 && <p className="mb-3 text-sm text-ink-2">Acknowledge to show your connection on the shared map. Declining clears the request. They can ask again.</p>}
    {!rows.length && <p className="py-3 text-sm text-ink-2">You’re all caught up. New connection requests will appear here.</p>}
    <ul className="divide-y divide-line">{visibleRows.map(({ tie: r, other }) => {
      return <li key={r.id} className="py-3">
        <button className="flex min-h-11 w-full items-center gap-3 text-left hover:underline" onClick={() => onProfile(other.id)}>
          <Avatar name={other.name} size="sm" claimed={other.claimed} />
          <span className="font-display text-2xl">{other.name}</span>
          <span aria-hidden className="ml-auto text-ink-3">→</span>
        </button>
        <p className="mt-1 text-sm text-pending">{connectionStatus(r)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="solid" disabled={!!pending} onClick={() => respond(r.id, true)}>{pending === r.id ? "Saving…" : "Yes, I know them"}</Button>
          <Button disabled={!!pending} onClick={() => respond(r.id, false)}>Decline</Button>
          <Button variant="ghost" disabled={!!pending} onClick={() => onEdit(other.id)}>Review details</Button>
        </div>
      </li>;
    })}</ul>
  </PanelSheet>;
}
