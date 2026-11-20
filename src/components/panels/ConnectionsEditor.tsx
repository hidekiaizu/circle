"use client";

import { useId, useMemo, useState } from "react";
import PanelSheet from "@/components/panels/PanelSheet";
import StrengthPicker from "@/components/panels/StrengthPicker";
import { useGraphStore } from "@/lib/GraphStore";
import { rankCandidatesFor, type Candidate } from "@/lib/graph";
import type { Category, Person } from "@/lib/types";

interface ConnectionsEditorProps {
  person: Person;
  /** Called with a short message whenever a connection changes (for the confirmation toast). */
  onChanged: (message: string) => void;
  onClose: () => void;
}

/**
 * Idea A+B+C: batch connections editor for the signed-in member's own
 * connections. The pills set their own private closeness for each one.
 * - Segmented strength pills instead of a dropdown (one click to set/clear).
 * - Candidates ranked by relevance (connected first, then shared ties).
 * - Split into "Connected" (pinned) and "Add a connection" (searchable).
 */
export default function ConnectionsEditor({
  person,
  onChanged,
  onClose,
}: ConnectionsEditorProps) {
  const { data, claimedPersonId, setRelationship } = useGraphStore();
  const [query, setQuery] = useState("");
  const titleId = useId();

  const ranked = useMemo(
    () => rankCandidatesFor(person.id, data),
    [data, person.id],
  );

  const connected = useMemo(
    () => ranked.filter((c) => c.connected),
    [ranked],
  );

  const unconnected = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ranked
      .filter((c) => !c.connected)
      .filter((c) => (q ? c.person.name.toLowerCase().includes(q) : true));
  }, [ranked, query]);

  const apply = (
    other: Person,
    category: Category | null,
    hadCategory: boolean,
  ) => {
    setRelationship(person.id, other.id, category);
    if (category == null && hadCategory) {
      onChanged(`Disconnected ${person.name} and ${other.name}`);
    } else if (!hadCategory) {
      onChanged(`Connected ${person.name} and ${other.name}`);
    } else {
      onChanged(`Updated ${person.name} and ${other.name}`);
    }
  };

  if (claimedPersonId !== person.id) return null;

  return (
    <PanelSheet
      labelledBy={titleId}
      onClose={onClose}
      mobile="full"
      contentClassName="px-2 py-2"
      title={
        <>
          <p className="eyebrow">
            Connections
          </p>
          <h2 id={titleId} className="mt-1 truncate font-display text-[1.6rem] leading-tight text-ink">{person.name}</h2>
          <p className="mt-1 text-sm text-ink-2">
            Connected to {connected.length} of {data.people.length - 1}
          </p>
        </>
      }
      footer={
        <button
          onClick={onClose}
          className="min-h-11 w-full rounded-full bg-ink px-3 py-2 text-sm font-medium text-paper transition hover:bg-ink/85 lg:min-h-9"
        >
          Done
        </button>
      }
    >
        {data.people.length <= 1 ? (
          <p className="px-3 py-6 text-center text-sm text-ink-3">
            Add more people first, then connect them here.
          </p>
        ) : (
          <>
            {connected.length > 0 && (
              <Section title="Connected">
                {connected.map((c) => (
                  <CandidateRow
                    key={c.person.id}
                    candidate={c}
                    onChange={(cat) => apply(c.person, cat, true)}
                  />
                ))}
              </Section>
            )}

            <Section
              title={connected.length > 0 ? "Add a connection" : "People"}
              action={
                <label className="flex items-center gap-2 text-xs text-ink-2">
                  <span>Filter</span>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="name…"
                    className="field lg:min-h-9 w-28 !py-1"
                  />
                </label>
              }
            >
              {unconnected.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-ink-3">
                  {query ? `No matches for “${query}”.` : "Everyone connected."}
                </p>
              ) : (
                unconnected.map((c) => (
                  <CandidateRow
                    key={c.person.id}
                    candidate={c}
                    onChange={(cat) => apply(c.person, cat, false)}
                  />
                ))
              )}
            </Section>
          </>
        )}
    </PanelSheet>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-2">
      <div className="flex items-center justify-between px-3 py-1.5">
        <h3 className="eyebrow">
          {title}
        </h3>
        {action}
      </div>
      <ul className="space-y-0.5">{children}</ul>
    </section>
  );
}

function CandidateRow({
  candidate,
  onChange,
}: {
  candidate: Candidate;
  onChange: (category: Category | null) => void;
}) {
  const { person, mutualCount } = candidate;
  return (
    <li className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 hover:bg-sunken">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {person.name}
        </span>
        {mutualCount > 0 && (
          <span className="text-[11px] text-ink-3">
            {mutualCount} mutual
          </span>
        )}
      </span>
      <StrengthPicker value={candidate.category} onChange={onChange} />
    </li>
  );
}
