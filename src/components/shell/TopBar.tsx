"use client";

import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import { CircleMark, PlusIcon } from "@/components/ui/icons";
import { countOf } from "@/lib/count";
import type { Person } from "@/lib/types";
import SearchBox from "./SearchBox";

export interface ShellActions {
  requestCount: number;
  onRequests: () => void;
  onAdd: () => void;
}

/** How many people are waiting for an answer from me. Nothing when nobody is. */
export function RequestsButton({ requestCount, onRequests }: Pick<ShellActions, "requestCount" | "onRequests">) {
  if (!requestCount) return null;
  return (
    <button
      type="button"
      onClick={onRequests}
      className="floating pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full pr-4 pl-2.5 text-[15px] font-semibold whitespace-nowrap hover:bg-sunken"
    >
      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-soft px-1.5 text-[13px] text-accent-strong tabular-nums">{requestCount}</span>
      {requestCount === 1 ? "request" : "requests"}
    </button>
  );
}

export function AddButton({ onAdd }: Pick<ShellActions, "onAdd">) {
  return (
    <Button variant="primary" onClick={onAdd} className="pointer-events-auto h-11 pr-5 shadow-float">
      <PlusIcon />Add someone
    </Button>
  );
}

/** Over the top of the map: what this is, finding someone, and what I can do. */
export default function TopBar({ me, peopleCount, requestCount, className = "", onPerson, onMissing, onRequests, onAdd, onMe }: ShellActions & {
  me: Person | null;
  peopleCount: number;
  className?: string;
  onPerson: (id: string) => void;
  onMissing: (name: string) => void;
  onMe: () => void;
}) {
  return (
    <header className={`relative z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[1fr_minmax(0,24rem)_1fr] ${className}`}>
      <div className="floating pointer-events-auto hidden h-11 items-center gap-2 justify-self-start rounded-full pr-4 pl-3 whitespace-nowrap md:flex">
        <CircleMark />
        <h1 className="text-lg font-semibold">Circle</h1>
        <p className="ml-1 text-sm text-muted">{countOf(peopleCount, "person", "people")}</p>
      </div>
      <SearchBox onPerson={onPerson} onMissing={onMissing} />
      <div className="flex items-center gap-2 justify-self-end">
        <div className="hidden gap-2 md:flex">
          <RequestsButton requestCount={requestCount} onRequests={onRequests} />
          <AddButton onAdd={onAdd} />
        </div>
        {me && (
          <button
            type="button"
            aria-label="Your profile"
            title="Your profile"
            onClick={onMe}
            className="floating pointer-events-auto inline-flex size-11 items-center justify-center rounded-full"
          >
            <Avatar name={me.name} tone="me" />
          </button>
        )}
      </div>
    </header>
  );
}
