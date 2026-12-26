"use client";

import { useId, useMemo, useState } from "react";
import { neighborsOf, rankCandidatesFor } from "@/lib/graph";
import {
  connectionSummary,
  NEIGHBOR_SORT_OPTIONS,
  sortNeighbors,
  type NeighborSort,
} from "@/lib/graph-view";
import { useGraphStore } from "@/lib/GraphStore";
import OverflowMenu, { MenuItem } from "@/components/ui/Menu";
import PanelSheet from "@/components/panels/PanelSheet";
import Avatar from "@/components/ui/Avatar";
import Button, { buttonClass } from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { LinkIcon } from "@/components/ui/icons";
import {
  CATEGORY_LABELS,
  type GraphData,
  type Person,
  type PersonAttributes,
} from "@/lib/types";

import { findRelationship } from "@/lib/store-core";
import type { ConnectionMode, ConfirmedNetwork } from "@/lib/connection-paths";
import { connectionStatus } from "@/lib/contribution";

interface InspectPanelProps {
  person: Person;
  data: GraphData;
  onSelectPerson: (id: string) => void;
  mutualCount: number;
  network: ConfirmedNetwork;
  onExplore: (mode: ConnectionMode) => void;
  backToPath?: () => void;
  onEdit: (id: string) => void;
  onEditConnections: (id: string) => void;
  onClose: () => void;
}

export default function InspectPanel({
  person,
  data,
  onSelectPerson,
  onEditConnections, mutualCount, network, onExplore, backToPath,
  onEdit,
  onClose,
}: InspectPanelProps) {
  const {
    claimedPersonId,
    updateProfile,
    deleteProfile,
  } = useGraphStore();
  const isOwner = claimedPersonId === person.id;
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [copied, setCopied] = useState(false);
  const [sortMode, setSortMode] = useState<NeighborSort>("closeness");
  const direct = findRelationship(data, claimedPersonId ?? "", person.id);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const savedProfile = () => ({
    name: person.name,
    major: person.attributes?.major ?? "",
    year: person.attributes?.year ?? "",
    residence: person.attributes?.residence ?? "",
    hometown: person.attributes?.hometown ?? "",
    clubs: person.attributes?.clubs?.join(", ") ?? "",
  });
  const [draft, setDraft] = useState(savedProfile);

  const neighbors = neighborsOf(person.id, data);
  const rows = sortNeighbors(person.id, neighbors, sortMode, data, network);
  const summary = connectionSummary(neighbors);
  const recommendations = useMemo(
    () =>
      // Suggestions are for the viewer, so they belong on the viewer's own profile.
      !isOwner ? [] : rankCandidatesFor(person.id, data, network)
        .filter((candidate) => !candidate.connected && candidate.score > 0)
        .slice(0, 5),
    [data, person.id, network, isOwner],
  );

  const editProfile = () => {
    setDraft(savedProfile());
    setSaveError("");
    setEditing(true);
  };

  const saveProfile = async () => {
    if (!isOwner || saving) return;
    const name = draft.name.trim();
    if (!name) { setSaveError("Enter your name."); return; }
    const attributes: PersonAttributes = {
      major: draft.major,
      year: draft.year,
      residence: draft.residence,
      hometown: draft.hometown,
      clubs: draft.clubs.split(","),
    };
    setSaving(true);
    setSaveError("");
    try {
      await updateProfile({ name, ...attributes });
      setEditing(false);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save your profile. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const copyInvite = async () => {
    setInviteError("");
    let url = inviteUrl;
    if (!url) {
      try {
        const response = await fetch("/api/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ personId: person.id }) });
        if (!response.ok) throw new Error();
        ({ url } = await response.json() as { url: string });
        setInviteUrl(url);
      } catch {
        setInviteError("Could not create the invitation. Check your connection, then try again.");
        return;
      }
    }
    // Some browsers (Safari) refuse the clipboard once a request has run since
    // the tap. The link stays on screen, so a second tap or a manual copy works.
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setInviteError("The link is ready, but your browser blocked copying it. Tap again, or copy it from the box above.");
    }
  };

  return (
    <>
    <PanelSheet
      interactiveMap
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
            {!editing && <button onClick={editProfile} className={buttonClass({ variant: "quiet", className: "flex-1" })}>Edit profile</button>}
            <button onClick={() => onEditConnections(person.id)} className={buttonClass({ variant: "solid", className: "flex-1" })}>Your connections</button>
          </div>
        ) : <Button block variant="primary" onClick={() => onEdit(person.id)}>{direct ? direct.mine ? "Manage your connection" : "Respond to request" : "I know them directly"}</Button>
      }
    >
      <div>
        {backToPath && <Button variant="ghost" className="mb-2" onClick={backToPath}>← Back to connection</Button>}
        {!isOwner && <section className="mb-5 border-b border-line pb-4">
          <p className="eyebrow">Your connection</p>
          <p className={direct && !direct.confirmed ? "mt-1 text-pending" : "mt-1 text-ink"}>{connectionStatus(direct)}</p>
          {direct?.mine && <p className="mt-1 text-sm text-ink-2">Only you see your details · {[direct.mine.closeness ? CATEGORY_LABELS[direct.mine.closeness] : "Closeness unspecified", ...direct.mine.kinds].join(" · ")}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-2">
            <Button id="explore-connection" variant="solid" onClick={() => onExplore("path")}>
              <LinkIcon size={15} /> How are we connected?
            </Button>
            {mutualCount > 0 && <Button variant="ghost" size="sm" onClick={() => onExplore("mutuals")}>
              {mutualCount} mutual {mutualCount === 1 ? "friend" : "friends"}
            </Button>}
          </div>
        </section>}
        {editing ? (
          <ProfileForm draft={draft} setDraft={setDraft} saving={saving} error={saveError} onSave={saveProfile} onCancel={() => setEditing(false)} />
        ) : person.claimed ? (
          <ProfileDetails person={person} />
        ) : (
          <p className="text-sm text-ink-2">This person hasn’t claimed their profile yet.</p>
        )}

        {!person.claimed && person.canInvite && (
          <button
            onClick={copyInvite}
            className={buttonClass({ variant: "quiet", block: true, className: "mt-4" })}
          >
            <LinkIcon size={16} />
            {copied ? "Invite link copied" : inviteUrl ? "Copy invite link" : "Create and copy invite link"}
          </button>
        )}
        {inviteUrl && <input readOnly aria-label="Invite link" value={inviteUrl} onFocus={(event) => event.currentTarget.select()} className="field mt-2" />}

        {inviteError && <p role="alert" className="mt-2 text-sm text-danger">{inviteError}</p>}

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
              {rows.map(({ person: other, relationship }) => (
                <li key={relationship.id}>
                  <button onClick={() => onSelectPerson(other.id)} className="flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left text-sm hover:bg-sunken">
                    <span className="font-medium">{other.name}</span>
                    <span className={relationship.confirmed ? "text-xs text-ink-2" : "text-xs text-pending"}>{relationship.confirmed ? "Acknowledged" : "Pending"}</span>
                  </button>
                </li>
              ))}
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
  saving,
  error,
  onSave,
  onCancel,
}: {
  draft: Record<"name" | "major" | "year" | "residence" | "hometown" | "clubs", string>;
  setDraft: React.Dispatch<React.SetStateAction<typeof draft>>;
  saving: boolean;
  error: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      {(["name", "major", "year", "residence", "hometown", "clubs"] as const).map((field) => (
        <label key={field} className="block text-xs capitalize text-ink-2">
          {field === "clubs" ? "Clubs (comma-separated)" : field}
          <input required={field === "name"} maxLength={field === "clubs" ? undefined : 120} value={draft[field]} onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.value }))} className="mt-1 field" />
        </label>
      ))}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="solid" className="flex-1" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        <Button onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
    </form>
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
