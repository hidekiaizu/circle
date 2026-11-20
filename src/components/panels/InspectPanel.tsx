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
import OverflowMenu, { MenuItem } from "@/components/ui/Menu";
import PanelSheet from "@/components/panels/PanelSheet";
import Avatar from "@/components/ui/Avatar";
import Button, { buttonClass } from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { ChevronDownIcon, LinkIcon } from "@/components/ui/icons";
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
      mobileHeight="h-[68dvh]"
      labelledBy={titleId}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar name={person.name} claimed={person.claimed} me={isOwner} />
            <div className="min-w-0">
              <p className="eyebrow">
                {isOwner ? "You" : person.claimed ? "On Circle" : "Not joined yet"}
              </p>
              <h2 id={titleId} className="truncate font-display text-[1.6rem] leading-tight text-ink">{person.name}</h2>
            </div>
          </div>
          {isOwner && (
            <OverflowMenu label="Profile options">
              {(close) => (
                <MenuItem
                  className="!text-danger hover:!bg-danger/5"
                  onClick={() => {
                    close();
                    setConfirmingDelete(true);
                  }}
                >
                  Delete profile
                </MenuItem>
              )}
            </OverflowMenu>
          )}
        </div>
      }
      footer={
        isOwner ? (
          <div className="flex gap-2">
            {!editing && <button onClick={() => setEditing(true)} className={buttonClass({ variant: "quiet", className: "flex-1" })}>Edit profile</button>}
            <button onClick={() => onEditConnections(person.id)} className={buttonClass({ variant: "solid", className: "flex-1" })}>Edit connections</button>
          </div>
        ) : undefined
      }
    >
      <div>
        {editing ? (
          <ProfileForm draft={draft} setDraft={setDraft} onSave={saveProfile} onCancel={() => setEditing(false)} />
        ) : person.claimed ? (
          <ProfileDetails person={person} />
        ) : (
          <p className="text-sm text-ink-2">This person hasn’t claimed their profile yet.</p>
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
            className={buttonClass({ variant: "quiet", block: true, className: "mt-4" })}
          >
            <LinkIcon size={16} />
            {copied ? "Invite link copied" : "Create and copy invite link"}
          </button>
        )}

        <section className="mt-6">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <h3 className="eyebrow">Connections</h3>
              <p className="mt-1 text-sm text-ink-2">{summary.text}</p>
            </div>
            {neighbors.length > 1 && (
              <label className="flex shrink-0 items-center gap-1 text-xs text-ink-3">
                Sort
                <select
                  value={sortMode}
                  onChange={(event) => setSortMode(event.target.value as NeighborSort)}
                  className="min-h-11 rounded-xl bg-sunken px-2 text-base text-ink sm:text-xs lg:min-h-8"
                >
                  {NEIGHBOR_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {neighbors.length === 0 ? (
            <p className="py-4 text-sm text-ink-3">No connections yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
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
                        className="min-h-11 min-w-0 flex-1 py-2 pl-3 text-left hover:text-accent-strong"
                      >
                        <span className="block truncate text-sm font-medium">{other.name}</span>
                        <span className="block text-xs text-ink-3">{mutualCount} mutual</span>
                      </button>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="flex items-center gap-1.5">
                          {!relationship.confirmed && (
                            <span
                              role="img"
                              aria-label="Pending confirmation"
                              title="Pending confirmation"
                              className="h-2 w-2 rounded-full bg-pending"
                            />
                          )}
                          {relationship.mine ? (
                            // My own private closeness; nobody else's is ever sent to this browser.
                            <select
                              aria-label={`How well you know ${isOwner ? other.name : person.name} (only you can see this)`}
                              title="Only you can see this"
                              value={myCloseness(relationship) ?? ""}
                              onChange={(event) => {
                                const value = Number(event.target.value);
                                setMyCloseness(relationship.id, event.target.value !== "" && isCategory(value) ? value : null);
                              }}
                              className="min-h-11 max-w-32 rounded-xl bg-sunken px-2 text-base sm:text-xs lg:min-h-8"
                            >
                              <option value="">Not set</option>
                              {CATEGORY_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{SHORT_CATEGORY_LABELS[option.value]}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-ink-2">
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
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-sunken hover:text-ink"
                        >
                          <ChevronDownIcon size={16} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
                        </button>
                      )}
                    </div>
                    {expanded && (
                      <div className="flex gap-2 px-3 pb-3">
                        {canConfirm && (
                          <button
                            onClick={() => confirmRelationship(relationship.id)}
                            className="min-h-11 flex-1 rounded-full bg-ink px-3 py-2 text-sm font-medium text-paper hover:bg-ink/85 lg:min-h-9"
                          >
                            Confirm connection
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setExpandedId(null);
                            removeRelationship(relationship.id);
                          }}
                          className="min-h-11 flex-1 rounded-full border border-danger/35 px-3 py-2 text-xs text-danger hover:bg-danger/5 lg:min-h-9"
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
            <h3 className="eyebrow">People you might know</h3>
            <ul className="mt-2 space-y-2">
              {recommendations.map((candidate) => (
                <li key={candidate.person.id}>
                  <button onClick={() => onSelectPerson(candidate.person.id)} className="w-full rounded-xl border border-line p-3 text-left transition-colors hover:border-line-strong hover:bg-sunken">
                    <span className="block text-sm font-medium">{candidate.person.name}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {candidate.reasons.map((reason) => <span key={reason} className="rounded-full bg-sunken px-2 py-0.5 text-[11px] text-ink-2">{reason}</span>)}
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
          <dt className="text-ink-3">{label}</dt>
          <dd className="text-ink">{value || "Not set"}</dd>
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
        <label key={field} className="block text-xs capitalize text-ink-2">
          {field === "clubs" ? "Clubs (comma-separated)" : field}
          <input value={draft[field]} onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.value }))} className="mt-1 field" />
        </label>
      ))}
      <div className="flex gap-2">
        <button onClick={onSave} className={buttonClass({ variant: "solid", className: "flex-1" })}>Save</button>
        <button onClick={onCancel} className={buttonClass({})}>Cancel</button>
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
  const formId = useId();

  return (
    <Modal
      alert
      title="Delete your profile?"
      onClose={onCancel}
      width="sm:max-w-sm"
      focusCloseOnOpen={false}
      footer={
        <>
          <Button className="flex-1" onClick={onCancel}>Cancel</Button>
          <Button type="submit" form={formId} variant="danger" className="flex-1" disabled={busy || !password}>
            {busy ? "Deleting…" : "Delete profile"}
          </Button>
        </>
      }
    >
      <form
        id={formId}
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
        <p className="text-sm leading-relaxed text-ink-2">
          This permanently removes your profile, your account, and every
          connection you are part of, including what the other person recorded
          about it. It cannot be undone.
        </p>
        <label className="mt-4 block text-sm text-ink-2">
          Password
          <input
            autoFocus
            required
            type="password"
            autoComplete="current-password"
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="field mt-1"
          />
        </label>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </form>
    </Modal>
  );
}
