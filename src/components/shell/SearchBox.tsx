"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import PersonLabel from "@/components/ui/PersonLabel";
import { CircleMark, CloseIcon, SearchIcon } from "@/components/ui/icons";
import { aboutEntry, directory, searchDirectory } from "@/lib/connect";
import { useGraphStore } from "@/lib/GraphStore";

/**
 * Finds someone by name and opens their profile. The map is a canvas, so this
 * is also how anyone on it can be reached with a keyboard or a screen reader.
 */
export default function SearchBox({ onPerson, onMissing }: {
  onPerson: (id: string) => void;
  /** Nobody here has this name. */
  onMissing: (name: string) => void;
}) {
  const { data, claimedPersonId: me } = useGraphStore();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const name = query.trim();
  const everyone = useMemo(() => directory(data, me), [data, me]);
  const results = useMemo(() => (name ? searchDirectory(everyone, name) : []), [everyone, name]);
  const listed = open && name !== "";
  const last = Math.max(0, results.length - 1);

  const clear = () => {
    setQuery("");
    setOpen(false);
    setActive(0);
  };
  const choose = (index: number) => {
    clear();
    if (results[index]) onPerson(results[index].person.id);
    else onMissing(name);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && query) clear(); // With nothing to clear, Escape closes the open panel.
    else if (event.key === "Enter" && listed) choose(Math.min(active, last));
    else if (event.key === "ArrowDown" && name) { setOpen(true); setActive(Math.min(active + 1, last)); }
    else if (event.key === "ArrowUp" && name) { setOpen(true); setActive(Math.max(active - 1, 0)); }
    else return;
    event.preventDefault();
  };

  const optionClass = (index: number) =>
    `flex min-h-13 items-center rounded-xl px-2.5 py-1.5 ${index === Math.min(active, last) ? "bg-sunken" : ""}`;

  return (
    <div className="pointer-events-auto relative">
      <div className="floating flex h-11 items-center rounded-full pl-3 has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <CircleMark className="md:hidden" />
        <SearchIcon className="ml-0.5 hidden text-muted md:block" />
        <input
          ref={input}
          role="combobox"
          aria-label="Find someone"
          aria-expanded={listed}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={listed ? `${id}-${Math.min(active, last)}` : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="Find someone"
          maxLength={120}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted placeholder:opacity-100 pointer-fine:text-[15px]"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => { clear(); input.current?.focus(); }}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink"
          >
            <CloseIcon size={18} />
          </button>
        )}
      </div>
      {listed && (
        <ul
          id={id}
          role="listbox"
          aria-label="People"
          // Keep the focus, and the list, while it is being pressed or scrolled.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          className="floating absolute inset-x-0 top-full mt-2 max-h-[min(27.5rem,45dvh)] overflow-y-auto overscroll-contain rounded-2xl p-1.5"
        >
          {results.map((entry, index) => (
            <li
              key={entry.person.id}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === Math.min(active, last)}
              onPointerMove={(event) => { if (event.pointerType === "mouse") setActive(index); }}
              onClick={() => choose(index)}
              className={optionClass(index)}
            >
              <PersonLabel person={entry.person} me={me} tie={entry.tie} detail={entry.person.id === me ? entry.person.name : aboutEntry(entry)} />
            </li>
          ))}
          {!results.length && (
            <li id={`${id}-0`} role="option" aria-selected onClick={() => choose(0)} className={optionClass(0)}>
              <span>
                <span className="block text-[15px] font-medium wrap-anywhere">Nobody called “{name}” yet</span>
                <span className="block text-[13px] text-accent-strong">Add someone you know</span>
              </span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
