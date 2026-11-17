"use client";

import { useId, useMemo, useState } from "react";
import { neighborsOf, rankCandidatesFor } from "@/lib/graph";
import {
  connectionSummary,
  NEIGHBOR_SORT_OPTIONS,
  SHORT_CATEGORY_LABELS,
  sortNeighbors,
  type NeighborSort,
} from "@/lib/graph-view";
import { useGraphStore } from "@/lib/GraphStore";
import OverflowMenu from "./OverflowMenu";
import PanelSheet from "./PanelSheet";
import { useEscapeToClose } from "@/lib/escape-stack";
import {
  CATEGORY_OPTIONS,
  isCategory,
  myCloseness,
  type GraphData,
  type Person,
  type PersonAttributes,
} from "@/lib/types";

interface InspectPanelProps {
  person: Person;
  data: GraphData;
  onSelectPerson: (id: string) => void;
  onEditConnections: (id: string) => void;
  onClose: () => void;
}

export default function InspectPanel({
  person,
  data,
  onSelectPerson,
  onEditConnections,
  onClose,
}: InspectPanelProps) {
  const {
    claimedPersonId,
    renamePerson,
    deleteProfile,
    setAttributes,
    confirmRelationship,
    setMyCloseness,
    removeRelationship,
  } = useGraphStore();
  const isOwner = claimedPersonId === person.id;
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sortMode, setSortMode] = useState<NeighborSort>("closeness");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draft, setDraft] = useState(() => ({
    name: person.name,
    major: person.attributes?.major ?? "",
    year: person.attributes?.year ?? "",
    residence: person.attributes?.residence ?? "",
    hometown: person.attributes?.hometown ?? "",
    clubs: person.attributes?.clubs?.join(", ") ?? "",
  }));

  const neighbors = neighborsOf(person.id, data);
  const rows = sortNeighbors(person.id, neighbors, sortMode, data);
  const summary = connectionSummary(neighbors);
  const recommendations = useMemo(
    () =>
      rankCandidatesFor(person.id, data)
        .filter((candidate) => !candidate.connected && candidate.score > 0)
        .slice(0, 5),
    [data, person.id],
  );

  const saveProfile = () => {
    if (!isOwner) return;
    renamePerson(person.id, draft.name);
    const attributes: PersonAttributes = {
      major: draft.major,
      year: draft.year,
      residence: draft.residence,
      hometown: draft.hometown,
      clubs: draft.clubs.split(","),
    };
    setAttributes(person.id, attributes);
    setEditing(false);
  };

  return (
    <>
    <PanelSheet
      labelledBy={titleId}
      onClose={onClose}
      desktop="right"
      title={
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${person.claimed ? "bg-indigo-400 text-slate-950" : "border border-dashed border-slate-400 bg-slate-800 text-slate-300"}`}>
              {initials(person.name)}
            </div>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest text-indigo-400">
                {person.claimed ? "Claimed profile" : "Unclaimed profile"}
              </p>
              <h2 id={titleId} className="truncate text-xl font-semibold">{person.name}</h2>
            </div>
          </div>
          {isOwner && (
            <OverflowMenu label="Profile options">
              {(close) => (
                <button
                  role="menuitem"
                  onClick={() => {
                    close();
                    setConfirmingDelete(true);
                  }}
                  className="min-h-11 w-full rounded-lg px-3 py-2 text-left text-sm text-rose-300 transition hover:bg-rose-500/10"
                >
                  Delete profile
                </button>
              )}
            </OverflowMenu>
          )}
        </div>
      }
      footer={
        isOwner ? (
          <div className="flex gap-2">
            {!editing && <button onClick={() => setEditing(true)} className="min-h-11 flex-1 rounded-lg bg-indigo-500 px-3 py-2 text-sm font-semibold hover:bg-indigo-400">Edit profile</button>}
            <button onClick={() => onEditConnections(person.id)} className="min-h-11 flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20">Edit connections</button>
          </div>
        ) : undefined
      }
    >
      <div>
        {editing ? (
          <ProfileForm draft={draft} setDraft={setDraft} onSave={saveProfile} onCancel={() => setEditing(false)} />
        ) : (
          <ProfileDetails person={person} />
        )}

        {!person.claimed && person.canInvite && (
          <button
            onClick={async () => {
              try {
                const response = await fetch("/api/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ personId: person.id }) });
                if (!response.ok) throw new Error("Could not create invitation.");
                const { url } = await response.json() as { url: string };
                await navigator.clipboard.writeText(url);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              } catch { setCopied(false); }
            }}
            className="mt-4 w-full rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-2 text-sm font-medium text-indigo-200 hover:bg-indigo-500/20"
          >
            {copied ? "Invite link copied" : "Create and copy invite link"}
          </button>
        )}

        <section className="mt-6">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500">Connections</h3>
              <p className="mt-1 text-sm text-slate-400">{summary.text}</p>
            </div>
            {neighbors.length > 1 && (
              <label className="flex shrink-0 items-center gap-1 text-xs text-slate-500">
                Sort
                <select
                  value={sortMode}
                  onChange={(event) => setSortMode(event.target.value as NeighborSort)}
                  className="min-h-11 rounded-lg bg-white/10 px-2 text-base text-slate-200 sm:text-xs lg:min-h-8"
                >
                  {NEIGHBOR_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {neighbors.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No connections yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-white/5 overflow-hidden rounded-lg bg-white/5">
              {rows.map(({ person: other, relationship, mutualCount }) => {
                const canEditConnection =
                  claimedPersonId === relationship.personAId ||
                  claimedPersonId === relationship.personBId;
                const canConfirm =
                  !relationship.confirmed &&
                  claimedPersonId !== null &&
                  claimedPersonId !== relationship.proposedByPersonId &&
                  canEditConnection;
                const expanded = canEditConnection && expandedId === relationship.id;
                return (
                  <li key={relationship.id}>
                    <div className="flex items-center gap-2 pr-1">
                      <button
                        onClick={() => onSelectPerson(other.id)}
                        className="min-h-11 min-w-0 flex-1 py-2 pl-3 text-left hover:text-indigo-300"
                      >
                        <span className="block truncate text-sm font-medium">{other.name}</span>
                        <span className="block text-xs text-slate-500">{mutualCount} mutual</span>
                      </button>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="flex items-center gap-1.5">
                          {!relationship.confirmed && (
                            <span
                              role="img"
                              aria-label="Pending confirmation"
                              title="Pending confirmation"
                              className="h-2 w-2 rounded-full bg-amber-300/80"
                            />
                          )}
                          {relationship.mine ? (
                            // My own private closeness; nobody else's is ever sent to this browser.
                            <select
                              aria-label={`How well you know ${other.name} (only you can see this)`}
                              title="Only you can see this"
                              value={myCloseness(relationship) ?? ""}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                setMyCloseness(relationship.id, event.target.value !== "" && isCategory(value) ? value : null);
                              }}
                              className="min-h-11 max-w-32 rounded-lg bg-white/10 px-2 text-base sm:text-xs lg:min-h-8"
                            >
                              <option value="">Not set</option>
                              {CATEGORY_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{SHORT_CATEGORY_LABELS[option.value]}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-300">
                              {relationship.confirmed ? "Connected" : canConfirm ? "Wants to connect" : "Pending"}
                            </span>
                          )}
                        </span>
                      </div>
                      {canEditConnection && (
                        <button
                          onClick={() => setExpandedId(expanded ? null : relationship.id)}
                          aria-expanded={expanded}
                          aria-label={`${expanded ? "Hide" : "Show"} actions for ${other.name}`}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          <span aria-hidden="true" className={`text-xs transition ${expanded ? "rotate-180" : ""}`}>▾</span>
                        </button>
                      )}
                    </div>
                    {expanded && (
                      <div className="flex gap-2 px-3 pb-3">
                        {canConfirm && (
                          <button
                            onClick={() => confirmRelationship(relationship.id)}
                            className="min-h-11 flex-1 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 lg:min-h-9"
                          >
                            Confirm connection
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setExpandedId(null);
                            removeRelationship(relationship.id);
                          }}
                          className="min-h-11 flex-1 rounded-lg border border-rose-500/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 lg:min-h-9"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {recommendations.length > 0 && (
          <section className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500">People you might know</h3>
            <ul className="mt-2 space-y-2">
              {recommendations.map((candidate) => (
                <li key={candidate.person.id}>
                  <button onClick={() => onSelectPerson(candidate.person.id)} className="w-full rounded-lg bg-white/5 p-3 text-left hover:bg-white/10">
                    <span className="block text-sm font-medium">{candidate.person.name}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {candidate.reasons.map((reason) => <span key={reason} className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] text-indigo-200">{reason}</span>)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PanelSheet>
    {confirmingDelete && (
      <DeleteProfileDialog
        onCancel={() => setConfirmingDelete(false)}
        onDelete={deleteProfile}
      />
    )}
    </>
  );
}

function ProfileDetails({ person }: { person: Person }) {
  const fields = [
    ["Major", person.attributes?.major],
    ["Year", person.attributes?.year],
    ["Residence", person.attributes?.residence],
    ["Hometown", person.attributes?.hometown],
    ["Clubs", person.attributes?.clubs?.join(", ")],
  ];
  return (
    <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-2 text-sm">
      {fields.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-slate-500">{label}</dt>
          <dd className="text-slate-200">{value || "Not set"}</dd>
        </div>
      ))}
    </dl>
  );
}

function ProfileForm({
  draft,
  setDraft,
  onSave,
  onCancel,
}: {
  draft: Record<"name" | "major" | "year" | "residence" | "hometown" | "clubs", string>;
  setDraft: React.Dispatch<React.SetStateAction<typeof draft>>;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="space-y-3">
      {(["name", "major", "year", "residence", "hometown", "clubs"] as const).map((field) => (
        <label key={field} className="block text-xs capitalize text-slate-400">
          {field === "clubs" ? "Clubs (comma-separated)" : field}
          <input value={draft[field]} onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.value }))} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-base text-slate-100 outline-none focus:ring-1 focus:ring-indigo-500 sm:text-sm" />
        </label>
      ))}
      <div className="flex gap-2">
        <button onClick={onSave} className="flex-1 rounded-lg bg-indigo-500 px-3 py-2 text-sm font-semibold">Save</button>
        <button onClick={onCancel} className="rounded-lg bg-white/10 px-3 py-2 text-sm">Cancel</button>
      </div>
    </div>
  );
}

/**
 * Permanent deletion needs the password again: it removes the profile, every
 * connection it is part of, and what both people recorded about them.
 */
function DeleteProfileDialog({
  onCancel,
  onDelete,
}: {
  onCancel: () => void;
  /** Resolves to an error message, or null once the profile is gone. */
  onDelete: (password: string) => Promise<string | null>;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const titleId = useId();
  const messageId = useId();
  useEscapeToClose(onCancel);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
      onClick={onCancel}
    >
      <form
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="max-h-[85dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          const failure = await onDelete(password);
          if (failure) {
            setError(failure);
            setBusy(false);
          }
        }}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          Delete your profile?
        </h2>
        <p id={messageId} className="mt-2 text-sm text-slate-300">
          This permanently removes your profile, your account, and every
          connection you are part of, including what the other person recorded
          about it. It cannot be undone.
        </p>
        <label className="mt-4 block text-sm">
          Password
          <input
            autoFocus
            required
            type="password"
            autoComplete="current-password"
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg bg-white/10 px-3 py-2 text-base"
          />
        </label>
        {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/20"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !password}
            className="min-h-11 flex-1 rounded-lg bg-rose-500 px-3 py-2 text-sm font-semibold text-white transition hover:bg-rose-400 disabled:opacity-50"
          >
            {busy ? "Deleting…" : "Delete profile"}
          </button>
        </div>
      </form>
    </div>
  );
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
