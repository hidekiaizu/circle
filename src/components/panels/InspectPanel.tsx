"use client";

import { useId, useState } from "react";
import { neighborsOf } from "@/lib/graph";
import { countOf } from "@/lib/count";
import { useGraphStore } from "@/lib/GraphStore";
import OverflowMenu, { MenuItem } from "@/components/ui/Menu";
import PanelSheet from "@/components/panels/PanelSheet";
import Avatar, { toneFor } from "@/components/ui/Avatar";
import Button, { buttonClass } from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { LinkIcon } from "@/components/ui/icons";
import {
  CATEGORY_LABELS,
  type GraphData,
  type Person,
} from "@/lib/types";

import { findRelationship } from "@/lib/store-core";
import { connectionStatus } from "@/lib/contribution";

interface InspectPanelProps {
  person: Person;
  data: GraphData;
  onSelectPerson: (id: string) => void;
  onEdit: (id: string) => void;
  onSignOut: () => void;
  onClose: () => void;
}

export default function InspectPanel({
  person,
  data,
  onSelectPerson,
  onEdit,
  onSignOut,
  onClose,
}: InspectPanelProps) {
  const {
    claimedPersonId,
    updateProfile,
    deleteProfile,
    createInvite,
  } = useGraphStore();
  const isOwner = claimedPersonId === person.id;
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [copied, setCopied] = useState(false);
  const direct = findRelationship(data, claimedPersonId ?? "", person.id);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draftName, setDraftName] = useState(person.name);

  const neighbors = neighborsOf(person.id, data);
  const waiting = neighbors.filter(({ relationship }) => !relationship.confirmed).length;
  const editProfile = () => {
    setDraftName(person.name);
    setSaveError("");
    setEditing(true);
  };

  const saveProfile = async () => {
    if (!isOwner || saving) return;
    const name = draftName.trim();
    if (!name) { setSaveError("Enter your name."); return; }
    setSaving(true);
    setSaveError("");
    try {
      await updateProfile({ name });
      setEditing(false);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save your name. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const copyInvite = async () => {
    setInviteError("");
    let url = inviteUrl;
    if (!url) {
      try {
        url = await createInvite(person.id);
        setInviteUrl(url);
      } catch (cause) {
        setInviteError(cause instanceof Error ? cause.message : "Couldn’t make a link. Try again.");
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
            <Avatar large name={person.name} tone={toneFor(person, claimedPersonId, direct)} />
            <div className="min-w-0">
              <p className="eyebrow">
                {isOwner ? "You" : person.claimed ? "On Circle" : "Not on Circle yet"}
              </p>
              <h2 id={titleId} className="truncate font-display text-[1.6rem] leading-tight text-ink">{person.name}</h2>
            </div>
          </div>
          {isOwner && (
            <OverflowMenu label="Profile options">
              {(close) => (
                <>
                  <MenuItem onClick={() => { close(); onSignOut(); }}>Sign out</MenuItem>
                  <MenuItem
                    className="!text-danger hover:!bg-danger/5"
                    onClick={() => {
                      close();
                      setConfirmingDelete(true);
                    }}
                  >
                    Delete profile
                  </MenuItem>
                </>
              )}
            </OverflowMenu>
          )}
        </div>
      }
      footer={
        isOwner ? (
          !editing && <Button block variant="quiet" onClick={editProfile}>Edit name</Button>
        ) : <Button block variant="primary" onClick={() => onEdit(person.id)}>{direct ? direct.mine ? "Manage your connection" : "Respond to request" : "I know them directly"}</Button>
      }
    >
      <div>
        {!isOwner && <section className="mb-5 border-b border-line pb-4">
          <p className="eyebrow">Your connection</p>
          <p className={direct && !direct.confirmed ? "mt-1 text-pending" : "mt-1 text-ink"}>{connectionStatus(person, direct)}</p>
          {direct?.mine && <p className="mt-1 text-sm text-ink-2">Only you see this · {direct.mine.closeness ? CATEGORY_LABELS[direct.mine.closeness] : "Closeness not set"}</p>}
        </section>}
        {editing ? (
          <NameForm name={draftName} setName={setDraftName} saving={saving} error={saveError} onSave={saveProfile} onCancel={() => setEditing(false)} />
        ) : !person.claimed && (
          <p className="text-sm text-ink-2">They get their own profile once they join.</p>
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
          <h3 className="eyebrow">Connections</h3>
          <p className="mt-1 text-sm text-ink-2">{countOf(neighbors.length, "connection")}{waiting > 0 && `, ${waiting} waiting`}</p>
          {neighbors.length === 0 ? (
            <p className="py-4 text-sm text-ink-3">No connections yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
              {neighbors.map(({ person: other, relationship }) => (
                <li key={relationship.id}>
                  <button onClick={() => onSelectPerson(other.id)} className="flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left text-sm hover:bg-sunken">
                    <span className="font-medium">{other.name}</span>
                    <span className={relationship.confirmed ? "text-xs text-ink-2" : "text-xs text-pending"}>{relationship.confirmed ? "Confirmed" : "Waiting"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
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

function NameForm({
  name,
  setName,
  saving,
  error,
  onSave,
  onCancel,
}: {
  name: string;
  setName: (name: string) => void;
  saving: boolean;
  error: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <label className="block text-xs text-ink-2">
        Name
        <input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 field" />
      </label>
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
  onDelete: (password: string) => Promise<void>;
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
          try {
            await onDelete(password);
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Couldn’t delete your profile. Try again.");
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
