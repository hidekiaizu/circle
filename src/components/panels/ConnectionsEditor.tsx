"use client";

import { useId, useState } from "react";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import { useGraphStore } from "@/lib/GraphStore";
import { connectionStatus, incomingRequests } from "@/lib/contribution";
import PanelSheet from "./PanelSheet";

export default function ConnectionsEditor({ inbox, onClose, onProfile, onEdit, onAdd, onChanged }: {
  inbox: boolean;
  onClose: () => void;
  onProfile: (id: string) => void;
  onEdit: (id: string) => void;
  onAdd: () => void;
  onChanged: (message: string) => void;
}) {
  const { data, claimedPersonId: me, contribute } = useGraphStore();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const id = useId();
  const rows = inbox ? incomingRequests(data, me) : data.relationships.filter(r => r.personAId === me || r.personBId === me);
  const peopleById = new Map(data.people.map(person => [person.id, person]));
  const visibleRows = rows.flatMap(tie => {
    const other = peopleById.get(tie.personAId === me ? tie.personBId : tie.personAId);
    if (!other || (!inbox && !other.name.toLowerCase().includes(query.trim().toLowerCase()))) return [];
    return [{ tie, other }];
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
    desktop={inbox ? "popover" : "card"}
    mobileHeight="max-h-[85dvh]"
    title={<>
    <p className="eyebrow">{inbox ? "Awaiting your reply" : "Your map"}</p>
    <h2 id={id} className="font-display text-3xl">{inbox ? "Connection requests" : "Your connections"}</h2>
  </>}>
    {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
    {inbox && rows.length > 0 && <p className="mb-3 text-sm text-ink-2">Acknowledge to show your connection on the shared map. Declining clears the request. They can ask again.</p>}
    {!rows.length && <p className="py-3 text-sm text-ink-2">{inbox ? "You’re all caught up. New connection requests will appear here." : "Add someone you know to start your map."}</p>}
    {!inbox && rows.length > 0 && <label className="mb-2 block text-sm">Find a connection<input className="field mt-1" value={query} onChange={event => setQuery(event.target.value)} /></label>}
    {!inbox && query && !visibleRows.length && <p className="py-3 text-sm text-ink-2">No matching connections.</p>}
    <ul className="divide-y divide-line">{visibleRows.map(({ tie: r, other }) => {
      return <li key={r.id} className="py-3">
        <button className="flex min-h-11 w-full items-center gap-3 text-left hover:underline" onClick={() => onProfile(other.id)}>
          <Avatar name={other.name} size="sm" claimed={other.claimed} />
          <span className="font-display text-2xl">{other.name}</span>
          <span aria-hidden className="ml-auto text-ink-3">→</span>
        </button>
        <p className={r.confirmed ? "mt-1 text-sm text-ink-2" : "mt-1 text-sm text-pending"}>{connectionStatus(r)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {inbox && <><Button variant="solid" disabled={!!pending} onClick={() => respond(r.id, true)}>{pending === r.id ? "Saving…" : "Yes, I know them"}</Button>
            <Button disabled={!!pending} onClick={() => respond(r.id, false)}>Decline</Button></>}
          <Button variant="ghost" disabled={!!pending} onClick={() => onEdit(other.id)}>{inbox ? "Review details" : "Manage connection"}</Button>
        </div>
      </li>;
    })}</ul>
    {!inbox && <Button className="mt-4" onClick={onAdd}>Add a connection</Button>}
  </PanelSheet>;
}
