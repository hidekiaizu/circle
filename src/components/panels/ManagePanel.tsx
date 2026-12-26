"use client";

import { useMemo, useState } from "react";
import { aboutEntry, directory, searchDirectory, suggestPeople } from "@/lib/connect";
import { useGraphStore } from "@/lib/GraphStore";
import Button from "@/components/ui/Button";
import PersonLabel from "@/components/ui/PersonLabel";
import Panel from "./Panel";

export default function ManagePanel({ onClose, onPick, onCreate }: {
  onClose: () => void; onPick: (id: string) => void; onCreate: (name: string) => void;
}) {
  const { data, claimedPersonId } = useGraphStore();
  const [query, setQuery] = useState("");
  const others = useMemo(() => directory(data, claimedPersonId).filter(({ person }) => person.id !== claimedPersonId), [data, claimedPersonId]);
  const results = query.trim() ? searchDirectory(others, query) : suggestPeople(others);
  return <Panel title="Add someone you know" subject="add" cover="max-md:h-[85dvh]" onClose={onClose}>
    <label className="block text-sm">Who do you know directly?
      <input autoFocus type="search" className="field mt-2" placeholder="Search by name" value={query} onChange={e => setQuery(e.target.value)} />
    </label>
    <div className="mt-4 divide-y divide-line">{results.map((entry) => <button key={entry.person.id} className="flex min-h-14 w-full items-center py-2 text-left" onClick={() => onPick(entry.person.id)}>
      <PersonLabel person={entry.person} me={claimedPersonId} tie={entry.tie} detail={aboutEntry(entry)} />
    </button>)}</div>
    {query && !results.length && <p className="my-4 text-sm text-ink-2">Nobody by that name on your map.</p>}
    <Button className="mt-4" onClick={() => onCreate(query.trim())}>Add someone new</Button>
  </Panel>;
}
