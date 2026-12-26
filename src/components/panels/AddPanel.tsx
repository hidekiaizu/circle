"use client";

import { useId, useMemo, useState } from "react";
import Button from "@/components/ui/Button";
import ErrorText from "@/components/ui/ErrorText";
import PersonLabel from "@/components/ui/PersonLabel";
import { PlusIcon } from "@/components/ui/icons";
import { aboutEntry, directory, searchDirectory, suggestPeople, type Entry } from "@/lib/connect";
import { useGraphStore } from "@/lib/GraphStore";
import { findRelationship, makeId } from "@/lib/store-core";
import { useAddConnection, useContribution } from "@/lib/useContribution";
import Panel, { isSheet } from "./Panel";

const rowClass = "-ml-2 flex min-h-13 min-w-0 flex-1 rounded-xl px-2 py-1.5 text-left hover:bg-sunken disabled:opacity-50";

/** Find people I know and add them, whether or not they are on Circle. */
export default function AddPanel({ name = "", onPerson, onDone, onClose }: {
  /** What to start searching for. */
  name?: string;
  /** Open someone's profile. `search` is what to come back to. */
  onPerson: (id: string, search: string) => void;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const { data, claimedPersonId: me } = useGraphStore();
  const id = useId();
  // Results only change with the search, so nobody moves while I add them.
  const [search, setSearch] = useState({ query: name, data });
  const query = search.query.trim();
  const found = useMemo(() => {
    const others = directory(search.data, me).filter(({ person }) => person.id !== me);
    return search.query.trim() ? searchDirectory(others, search.query) : suggestPeople(others);
  }, [search, me]);
  // On a phone the keyboard would cover the suggestions.
  const [focusFirst] = useState(() => !isSheet());

  return (
    <Panel title="Add someone you know" subject="add" cover="max-md:h-[85dvh]" onClose={onClose}>
      <label htmlFor={id} className="sr-only">Their name</label>
      <input
        id={id}
        autoFocus={focusFirst}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        maxLength={120}
        placeholder="Their name"
        value={search.query}
        onChange={(event) => setSearch({ query: event.target.value, data })}
        // The results are already there: a phone's Search key uncovers them.
        onKeyDown={(event) => { if (event.key === "Enter" && isSheet()) event.currentTarget.blur(); }}
        className="field"
      />
      <ul className="mt-3">
        {found.map((entry) => (
          <Match key={entry.person.id} entry={entry} onOpen={() => onPerson(entry.person.id, query)} onDone={onDone} />
        ))}
        {query && (
          <NewPerson key={query} name={query} onAdded={(personId) => {
            onDone(`${query} added`);
            onPerson(personId, query);
          }} />
        )}
      </ul>
      {!query && !found.length && <p className="text-[15px] leading-relaxed text-muted">Type the name of someone you know.</p>}
    </Panel>
  );
}

function Match({ entry, onOpen, onDone }: { entry: Entry; onOpen: () => void; onDone: (message: string) => void }) {
  const { data, claimedPersonId: me } = useGraphStore();
  const { person, inCommon } = entry;
  const tie = findRelationship(data, me ?? "", person.id);
  const { add, busy, error } = useAddConnection(person.id);
  return (
    <li>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onOpen} className={rowClass}>
          <PersonLabel person={person} me={me} tie={tie} detail={aboutEntry({ person, tie, inCommon })} />
        </button>
        {!tie && (
          <Button
            disabled={busy}
            aria-label={`Add ${person.name}`}
            onClick={async () => { if (await add()) onDone(`Request sent to ${person.name}`); }}
          >
            Add
          </Button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

/** Someone who isn't on Circle: they get a place on my map, and I can invite them. */
function NewPerson({ name, onAdded }: { name: string; onAdded: (id: string) => void }) {
  const { claimedPersonId: me } = useGraphStore();
  const { send, busy, error } = useContribution();
  // The same on a retry, so nobody is added twice.
  const [ids] = useState(() => ({ person: makeId("p"), tie: makeId("r") }));
  const add = async () => {
    if (me && await send({
      action: "addConnectedPerson",
      person: { id: ids.person, name },
      relationship: { id: ids.tie, personAId: me, personBId: ids.person, closeness: null, kinds: [] },
    })) onAdded(ids.person);
  };
  return (
    <li>
      <button type="button" onClick={() => void add()} disabled={busy} className={`${rowClass} w-[calc(100%+1rem)] items-center gap-3`}>
        <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed border-accent text-accent-strong"><PlusIcon size={18} /></span>
        <span className="min-w-0">
          <span className="block text-[15px] font-medium wrap-anywhere">Add “{name}”</span>
          <span className="block text-[13px] text-muted">Not on Circle yet? Invite them next.</span>
        </span>
      </button>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
