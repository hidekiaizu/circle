"use client";

import { useId, useState } from "react";
import { personContext, searchConnectCandidates } from "@/lib/connect";
import { useGraphStore } from "@/lib/GraphStore";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import PanelSheet from "./PanelSheet";

export default function ManagePanel({ onClose, onPick, onCreate }: {
  onClose: () => void; onPick: (id: string) => void; onCreate: (name: string) => void;
}) {
  const { data, claimedPersonId } = useGraphStore();
  const [query, setQuery] = useState("");
  const id = useId();
  const results = searchConnectCandidates(claimedPersonId ?? "", query, data);
  return <PanelSheet labelledBy={id} onClose={onClose} focusCloseOnOpen={false}
    title={<h2 id={id} className="font-display text-3xl">Add a connection</h2>}>
    <label className="block text-sm">Who do you know directly?
      <input autoFocus type="search" className="field mt-2" placeholder="Search by name" value={query} onChange={e => setQuery(e.target.value)} />
    </label>
    <div className="mt-4 divide-y divide-line">{results.map(({ person }) => <button key={person.id} className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => onPick(person.id)}>
      <Avatar name={person.name} claimed={person.claimed} size="sm" /><span><span className="block text-sm font-medium">{person.name}</span>
      <span className="text-xs text-ink-2">{personContext(person)}</span></span>
    </button>)}</div>
    {query && !results.length && <p className="my-4 text-sm text-ink-2">No matching profile on your map.</p>}
    <Button className="mt-4" onClick={() => onCreate(query.trim())}>Add a new private entry</Button>
  </PanelSheet>;
}
