"use client";

import { useId, useMemo, useRef, useState } from "react";
import Avatar from "@/components/ui/Avatar";
import { CloseIcon, SearchIcon } from "@/components/ui/icons";
import type { Person } from "@/lib/types";

import { personContext } from "@/lib/connect";

interface SearchBoxProps {
  people: Person[];
  onNewEntry: (name: string) => void;
  onPick: (id: string) => void;
  /** Focus the input on mount (used when search is revealed on mobile). */
  autoFocus?: boolean;
  /** Called on Escape when no result list is open (collapses mobile search). */
  onDismiss?: () => void;
  /** Visually hide the "Search people" label (it stays for screen readers). */
  hideLabel?: boolean;
  className?: string;
}

/**
 * Accessible type-ahead combobox that jumps to a person on the graph. Because
 * the graph itself is a canvas (not focusable DOM nodes), this doubles as the
 * keyboard path to any node: search, arrow to a result, Enter to focus it.
 */
export default function SearchBox({
  people,
  onPick,
  onNewEntry,
  autoFocus = false,
  onDismiss,
  hideLabel = false,
  className = "w-full",
}: SearchBoxProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const justFocused = useRef(false);
  const labelId = useId();
  const listId = useId();

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const byName = people.filter(person => person.name.toLowerCase().includes(q));
    const byContext = people.filter(person => {
      const attrs = person.attributes;
      return attrs && !person.name.toLowerCase().includes(q) &&
        [attrs.major, attrs.year, attrs.residence, attrs.hometown, ...(attrs.clubs ?? [])]
          .some(value => value?.toLowerCase().includes(q));
    });
    return [...byName, ...byContext].slice(0, 8);
  }, [people, query]);

  const pick = (person: Person) => {
    onPick(person.id);
    setQuery(person.name);
    setOpen(false);
    setActiveIndex(-1);
  };

  const clear = () => {
    setQuery("");
    setActiveIndex(-1);
    setOpen(false);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && !matches.length && query.trim()) {
        e.preventDefault();
        setOpen(false);
        onNewEntry(query.trim());
      } else if (open && matches[Math.max(0, activeIndex)]) {
        e.preventDefault();
        pick(matches[Math.max(0, activeIndex)]);
      }
    } else if (e.key === "Escape") {
      if (open && query.trim()) {
        // Claim Escape so an open panel behind the search stays open.
        e.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      } else {
        setOpen(false);
        setActiveIndex(-1);
        if (onDismiss) {
          e.preventDefault();
          onDismiss();
        }
      }
    }
  };

  return (
    <div className={`relative ${className}`} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <label
        id={labelId}
        htmlFor={`${listId}-input`}
        className={hideLabel ? "sr-only" : "eyebrow mb-1 block"}
      >
        Search people
      </label>
      <div className="floating relative flex items-center rounded-full">
      <SearchIcon className="pointer-events-none absolute left-3.5 text-ink-3" size={18} />
      <input
        ref={inputRef}
        id={`${listId}-input`}
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={listId}
        aria-labelledby={labelId}
        aria-autocomplete="list"
        aria-activedescendant={
          activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined
        }
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={(e) => {
          // Select the previous person's name so typing replaces it. A
          // click or tap collapses a selection made during focus on the
          // following mouseup/touchend, so select again after the pointer
          // sequence and cancel the first mouseup's caret placement.
          const input = e.currentTarget;
          input.select();
          window.setTimeout(() => {
            if (document.activeElement === input) input.select();
          }, 0);
          setOpen(true);
        }}
        onMouseDown={(e) => {
          // Only the click that focuses the field keeps the selection.
          justFocused.current = document.activeElement !== e.currentTarget;
        }}
        onMouseUp={(e) => {
          if (!justFocused.current) return;
          justFocused.current = false;
          e.preventDefault();
        }}
        onKeyDown={onKeyDown}
        placeholder="Find someone"
        className={`min-h-11 w-full rounded-full bg-transparent pl-10 text-base text-ink placeholder:text-ink-3 lg:text-sm ${query ? "pr-11" : "pr-4"}`}
      />
      {query && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={clear}
          aria-label="Clear search"
          className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-full text-ink-3 hover:text-ink"
        >
          <CloseIcon size={16} />
        </button>
      )}
      </div>
      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          className="floating absolute z-30 mt-2 w-full animate-fade-in overflow-hidden rounded-2xl p-1.5"
        >
          {matches.map((p, i) => {
            const detail = personContext(p);
            return (
              <li
                key={p.id}
                id={`${listId}-opt-${i}`}
                role="option"
                aria-selected={i === activeIndex}
              >
                <button
                  tabIndex={-1}
                  onMouseEnter={() => setActiveIndex(i)}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => pick(p)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left ${
                    i === activeIndex ? "bg-sunken" : "hover:bg-sunken"
                  }`}
                >
                  <Avatar name={p.name} claimed={p.claimed} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                    {detail && <span className="block truncate text-xs text-ink-3">{detail}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open && query.trim() && matches.length === 0 && (
        <div className="floating absolute z-30 mt-2 w-full rounded-2xl px-4 py-3 text-sm text-ink-2">
          Nobody on your map matches &ldquo;{query.trim()}&rdquo;.
          <button type="button" className="block min-h-11 font-medium underline" onMouseDown={e => e.preventDefault()} onClick={() => { setOpen(false); onNewEntry(query.trim()); }}>Add a private entry</button>
        </div>
      )}
    </div>
  );
}
