"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { connectionStatus, type Contribution } from "@/lib/contribution";
import { useGraphStore } from "@/lib/GraphStore";
import { personContext } from "@/lib/connect";
import { makeId } from "@/lib/store-core";
import { CATEGORY_OPTIONS, RELATIONSHIP_KINDS, type Category, type Person, type Relationship } from "@/lib/types";

export default function ContributionDialog({ person, initialName, tie, onClose, onSaved }: {
  person?: Person;
  initialName?: string;
  tie?: Relationship;
  onClose: () => void;
  onSaved: (personId: string, message: string, removed: boolean) => void;
}) {
  const { claimedPersonId: me, contribute } = useGraphStore();
  const [ids] = useState(() => ({ person: makeId("p"), tie: makeId("r") }));
  const [name, setName] = useState(initialName ?? "");
  const [closeness, setCloseness] = useState<Category | null>(tie?.mine?.closeness ?? null);
  const [kinds, setKinds] = useState(tie?.mine?.kinds ?? []);
  const [originalTie] = useState(tie);
  const changed = originalTie?.id !== tie?.id || originalTie?.confirmed !== tie?.confirmed;
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const incoming = !!tie && !tie.mine && !tie.confirmed;
  const target = person?.id ?? ids.person;
  const label = person?.name ?? name.trim();
  const removeLabel = incoming ? "Decline request" : tie?.confirmed ? "Remove connection" : "Withdraw request";
  const action = removing ? removeLabel : incoming ? "Yes, I know them" : tie ? "Save private details" : "I know them directly";

  async function save() {
    if (!me || !label || busy || changed) return;
    setBusy(true);
    setError("");
    const perspective = { closeness, kinds };
    const relationship = { id: ids.tie, personAId: me, personBId: target, ...perspective };
    let change: Contribution;
    if (removing && tie) change = { action: "deleteRelationship", id: tie.id, pendingOnly: !tie.confirmed };
    else if (tie) change = { action: "updateRelationship", id: tie.id, patch: { ...perspective, ...(incoming ? { confirmed: true } : {}) } };
    else if (person) change = { action: "insertRelationship", relationship };
    else change = { action: "addConnectedPerson", relationship, person: { id: target, name: label } };
    try {
      await contribute(change);
      const message = removing ? "Connection removed" : incoming ? "Connection acknowledged" :
        tie ? "Private details saved" : person ? "Request sent" : "Private entry added";
      onSaved(target, message, removing);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save. Try again.");
      setBusy(false);
    }
  }

  return <Modal eyebrow={person ? "Your connection" : "New private entry"}
    title={person?.name ?? "Add someone you know"} onClose={() => { if (!busy) onClose(); }}
    footer={<>
      <Button variant="quiet" disabled={busy} onClick={() => removing ? setRemoving(false) : onClose()}>Cancel</Button>
      <Button className="flex-1" variant={removing ? "danger" : "primary"} disabled={!label || busy || changed} onClick={save}>{busy ? "Saving…" : action}</Button>
    </>}>
    {removing ? <p className="text-sm text-ink-2">{incoming
      ? "This removes the request. They can ask again."
      : !person?.claimed ? "This removes your connection and the unclaimed entry if nobody else is connected to it."
      : "This removes the line for both people and deletes any private details recorded for this connection."}</p> : <>
      {person && <p className="text-sm text-ink-2">{personContext(person)}</p>}
      {!person && <label className="block text-sm">Their name<input className="field mt-1" maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>}
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{tie
        ? (incoming ? "They said they know you directly. Acknowledge to show this connection on the shared map." : connectionStatus(tie) + ".")
        : person ? "Say you know them directly. Only the two of you see the request until they acknowledge it."
        : "Only you can see this entry. You can invite them to claim it after you save."}</p>
      <details open={tie?.mine ? true : undefined} className="mt-4 rounded-xl border border-line px-4">
        <summary className="cursor-pointer py-3 text-sm font-medium">Private details <span className="text-ink-3">· optional</span></summary>
        <fieldset disabled={busy} className="space-y-3 pb-4">
          <p className="text-xs text-ink-2">Only you see these answers, even after you both acknowledge.</p>
          <label className="block text-sm">How close do you feel?<select className="field mt-1" value={closeness ?? ""} onChange={e => setCloseness(e.target.value ? Number(e.target.value) as Category : null)}>
            <option value="">Unspecified</option>{CATEGORY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></label>
          <div className="flex gap-4">{RELATIONSHIP_KINDS.map(kind => <label key={kind} className="flex min-h-11 items-center gap-2 text-sm capitalize">
            <input type="checkbox" className="accent-accent" checked={kinds.includes(kind)} onChange={e => setKinds(e.target.checked ? [...kinds, kind] : kinds.filter(k => k !== kind))} />{kind}
          </label>)}</div>
        </fieldset>
      </details>
      {tie && <Button variant="ghost" className="mt-3 text-danger" disabled={busy} onClick={() => setRemoving(true)}>{removeLabel}</Button>}
    </>}
    {changed && <p className="mt-3 text-sm text-ink-2">This connection changed while you were viewing it. Close and reopen it to continue.</p>}
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
  </Modal>;
}
