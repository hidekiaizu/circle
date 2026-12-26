"use client";

import { useId, useMemo, useState } from "react";
import { aboutEntry, directory, searchDirectory, suggestPeople } from "@/lib/connect";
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
  const others = useMemo(() => directory(data, claimedPersonId).filter(({ person }) => person.id !== claimedPersonId), [data, claimedPersonId]);
  const results = query.trim() ? searchDirectory(others, query) : suggestPeople(others);
  return <PanelSheet labelledBy={id} onClose={onClose} focusCloseOnOpen={false}
    title={<h2 id={id} className="font-display text-3xl">Add a connection</h2>}>
    <label className="block text-sm">Who do you know directly?
      <input autoFocus type="search" className="field mt-2" placeholder="Search by name" value={query} onChange={e => setQuery(e.target.value)} />
    </label>
    <div className="mt-4 divide-y divide-line">{results.map((entry) => <button key={entry.person.id} className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => onPick(entry.person.id)}>
      <Avatar name={entry.person.name} claimed={entry.person.claimed} size="sm" /><span><span className="block text-sm font-medium">{entry.person.name}</span>
      <span className="text-xs text-ink-2">{aboutEntry(entry)}</span></span>
    </button>)}</div>
    {query && !results.length && <p className="my-4 text-sm text-ink-2">Nobody by that name on your map.</p>}
    <Button className="mt-4" onClick={() => onCreate(query.trim())}>Add someone new</Button>
  </PanelSheet>;
}
