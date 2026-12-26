"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { connectionStatus, type Contribution } from "@/lib/contribution";
import { useGraphStore } from "@/lib/GraphStore";
import { personContext } from "@/lib/connect";
import { makeId } from "@/lib/store-core";
import { CATEGORY_DEFINITIONS, CATEGORY_OPTIONS, type Category, type Person, type Relationship } from "@/lib/types";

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
  // Not editable here, but saving must not erase labels recorded earlier.
  const [kinds] = useState(tie?.mine?.kinds ?? []);
  const [originalTie] = useState(tie);
  const changed = originalTie?.id !== tie?.id || originalTie?.confirmed !== tie?.confirmed;
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const incoming = !!tie && !tie.mine && !tie.confirmed;
  const target = person?.id ?? ids.person;
  const label = person?.name ?? name.trim();
  const removeLabel = incoming ? "Decline request" : tie?.confirmed ? "Remove connection" : "Withdraw request";
  const action = removing ? removeLabel : incoming ? "Confirm" : tie ? "Save closeness" : "I know them directly";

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
      const message = removing ? "Connection removed" : incoming ? `You and ${label} are connected` :
        tie ? "Closeness saved" : person ? "Request sent" : `${label} added`;
      onSaved(target, message, removing);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t save that. Try again.");
      setBusy(false);
    }
  }

  return <Modal eyebrow={person ? "Your connection" : "Not on Circle yet"}
    title={person?.name ?? "Add someone you know"} onClose={() => { if (!busy) onClose(); }}
    footer={<>
      <Button variant="quiet" disabled={busy} onClick={() => removing ? setRemoving(false) : onClose()}>Cancel</Button>
      <Button className="flex-1" variant={removing ? "danger" : "primary"} disabled={!label || busy || changed} onClick={save}>{busy ? "Saving…" : action}</Button>
    </>}>
    {removing ? <p className="text-sm text-ink-2">{incoming
      ? "This removes the request. They can ask again."
      : !person?.claimed ? "This removes your connection, and them too if nobody else is connected to them."
      : "This removes the line for both people and deletes the closeness each of you recorded for this connection."}</p> : <>
      {person && <p className="text-sm text-ink-2">{personContext(person)}</p>}
      {!person && <label className="block text-sm">Their name<input className="field mt-1" maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>}
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{tie
        ? (incoming ? "They say they know you. Once you confirm, everyone on Circle can see that you’re connected." : person && connectionStatus(person, tie))
        : person ? "They’ll be asked to confirm. Until then, only the two of you can see it."
        : "Not on Circle yet? Only you can see them until they join. Invite them next."}</p>
      <details open={tie?.mine ? true : undefined} className="mt-4 rounded-xl border border-line px-4">
        <summary className="cursor-pointer py-3 text-sm font-medium">Closeness <span className="text-ink-3">· optional</span></summary>
        <fieldset disabled={busy} className="space-y-3 pb-4">
          <p className="text-xs text-ink-2">Only you can see this.</p>
          <label className="block text-sm">How close do you feel?<select className="field mt-1" value={closeness ?? ""} onChange={e => setCloseness(e.target.value ? Number(e.target.value) as Category : null)}>
            <option value="">Unspecified</option>{CATEGORY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></label>
          {closeness && <p className="text-sm text-ink-2">{CATEGORY_DEFINITIONS[closeness]}</p>}
        </fieldset>
      </details>
      {tie && <Button variant="ghost" className="mt-3 text-danger" disabled={busy} onClick={() => setRemoving(true)}>{removeLabel}</Button>}
    </>}
    {changed && <p className="mt-3 text-sm text-ink-2">This connection changed while you were viewing it. Close and reopen it to continue.</p>}
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
  </Modal>;
}
