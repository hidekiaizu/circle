"use client";

import { useEffect, useId, useRef } from "react";
import type { Person } from "@/lib/types";
import type { ConnectionMode, ConnectionRoute } from "@/lib/connection-paths";
import Button from "@/components/ui/Button";
import { BackIcon } from "@/components/ui/icons";
import PanelSheet from "./PanelSheet";

interface Props {
  viewer: Person;
  destination: Person;
  people: ReadonlyMap<string, Person>;
  mutuals: string[];
  routes: ConnectionRoute[];
  choice: number;
  hasMore: boolean;
  mode: ConnectionMode;
  outsideFilters: boolean;
  onChange: (mode: ConnectionMode, choice: number) => void;
  onInspect: (id: string) => void;
  onClose: () => void;
}

function pathHeadline(route: ConnectionRoute | undefined, people: ReadonlyMap<string, Person>) {
  if (!route) return "No confirmed path is visible to you";
  if (route.people.length === 1) return "This is your profile";
  if (route.people.length === 2) return "You know each other directly";
  if (route.people.length === 3) return `You’re connected through ${people.get(route.people[1])!.name}`;
  return `You’re connected through ${route.people.length - 2} people`;
}

export default function ConnectionPathPanel({ viewer, destination, people, mutuals, routes, choice, hasMore,
  mode, outsideFilters, onChange, onInspect, onClose }: Props) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [destination.id]);
  const route = routes[choice];
  const mutualHeadline = mutuals.length === 0 ? "No visible mutual friends"
    : `You share ${mutuals.length} mutual ${mutuals.length === 1 ? "friend" : "friends"}`;
  const headline = mode === "mutuals" ? mutualHeadline : pathHeadline(route, people);
  const ids = mode === "path" ? route?.people ?? [] : mutuals;

  return <PanelSheet interactiveMap mobileHeight="h-[56dvh]" desktop="popover" labelledBy={titleId}
    focusCloseOnOpen={false} onClose={onClose}
    title={<><p className="eyebrow">Your connection</p>
      <h2 ref={heading} id={titleId} tabIndex={-1} className="font-display text-2xl leading-tight">You and {destination.name}</h2></>}
    footer={<div className="flex gap-2">
      <Button variant="quiet" className="flex-1" onClick={onClose}><BackIcon size={16} /> Back to profile</Button>
      {mode === "path" && routes.length > 1 &&
        <Button variant="solid" onClick={() => onChange("path", (choice + 1) % routes.length)}>Next path →</Button>}
    </div>}>
    <div className="flex gap-1 rounded-full bg-sunken p-1" role="group" aria-label="Explore this connection">
      {(["path", "mutuals"] as const).map(value =>
        <button key={value} type="button" aria-pressed={mode === value} onClick={() => onChange(value, choice)}
          className={`min-h-11 flex-1 rounded-full px-2 text-sm font-medium lg:min-h-9 ${mode === value ? "bg-surface text-ink shadow-lift" : "text-ink-2"}`}>
          {value === "path" ? "Connection path" : `Mutual friends · ${mutuals.length}`}
        </button>)}
    </div>
    <div className="mt-4" aria-live="polite" aria-atomic="true">
      <h3 className="font-display text-[1.45rem] leading-tight">{headline}</h3>
      {mode === "path" && routes.length > 1 &&
        <p className="mt-1 text-xs text-ink-2">Path {choice + 1} of {routes.length}{hasMore ? " shown" : ""}</p>}
    </div>
    {ids.length > 0 && <ol aria-label={mode === "path" ? "People in path order" : "Visible mutual friends"} className="mt-3">
      {ids.map((id, index) => {
        const person = people.get(id)!;
        const endpoint = id === viewer.id || id === destination.id;
        return <li key={id} className="relative flex min-h-11 items-center gap-3">
          {mode === "path" && index < ids.length - 1 && <span aria-hidden className="absolute top-1/2 bottom-[-50%] left-[5px] w-px bg-accent" />}
          <span aria-hidden className={`relative h-[11px] w-[11px] shrink-0 rounded-full border-2 ${endpoint ? "border-accent bg-accent" : "border-ink bg-surface"}`} />
          <button onClick={() => onInspect(id)} className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-1 text-left text-sm font-medium hover:underline">
            <span>{person.name}{id === viewer.id ? " · You" : ""}</span><span aria-hidden className="text-ink-3">›</span>
          </button>
        </li>;
      })}
    </ol>}
    <p className="mt-3 text-sm leading-relaxed text-ink-2">{mode === "mutuals"
      ? "A mutual friend has a confirmed connection with each of you."
      : !destination.claimed ? "This person hasn’t joined Circle to acknowledge a connection."
      : "Each link in a path is a connection both people have acknowledged."}</p>
    {outsideFilters && <p className="mt-3 text-xs text-ink-2">This view includes connections outside your map filters.</p>}
  </PanelSheet>;
}
