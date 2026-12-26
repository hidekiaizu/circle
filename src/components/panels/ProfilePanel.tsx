"use client";

import { useMemo, useState } from "react";
import Avatar, { toneFor } from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import ErrorText from "@/components/ui/ErrorText";
import { PasswordField, TextField } from "@/components/ui/Field";
import PersonLabel from "@/components/ui/PersonLabel";
import { connectionStatus } from "@/lib/contribution";
import { countOf } from "@/lib/count";
import { useEscapeToClose } from "@/lib/escape-stack";
import { neighborsOf, tiesOf, type Neighbor } from "@/lib/graph";
import { useGraphStore } from "@/lib/GraphStore";
import { CATEGORY_LABELS, myCloseness, type Person, type Relationship } from "@/lib/types";
import { useAddConnection, useContribution } from "@/lib/useContribution";
import { useSaving } from "@/lib/useSaving";
import AnswerRequest from "./AnswerRequest";
import ClosenessPicker from "./ClosenessPicker";
import InviteLink from "./InviteLink";
import Panel from "./Panel";

/** Someone's name, where the two of us stand, and who they know. */
export default function ProfilePanel({ person, onPerson, onDone, onSignOut, onClose }: {
  person: Person;
  onPerson: (id: string) => void;
  onDone: (message: string) => void;
  onSignOut: () => void;
  onClose: () => void;
}) {
  const { data, claimedPersonId: me } = useGraphStore();
  const ties = useMemo(() => tiesOf(data, me), [data, me]);
  const isMe = person.id === me;
  const tie = ties.get(person.id);
  const neighbors = neighborsOf(person.id, data);
  const connections = neighbors.filter(({ relationship }) => relationship.confirmed);
  const waiting = isMe ? neighbors.filter(({ relationship }) => !relationship.confirmed) : [];

  const list = (people: Neighbor[], detail: (neighbor: Neighbor) => string | null) => (
    <ul className="-mx-2 mt-1">
      {people.map((neighbor) => (
        <li key={neighbor.relationship.id}>
          <button type="button" onClick={() => onPerson(neighbor.person.id)} className="flex min-h-13 w-full rounded-xl px-2 py-1.5 text-left hover:bg-sunken">
            <PersonLabel person={neighbor.person} me={me} tie={ties.get(neighbor.person.id)} detail={detail(neighbor)} />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <Panel
      subject={person.id}
      title={person.name}
      detail={isMe ? "This is you" : connectionStatus(person, tie)}
      avatar={<Avatar large name={person.name} tone={toneFor(person, me, tie)} />}
      onClose={onClose}
    >
      <div className="space-y-6">
        {isMe ? <MyAccount person={person} onSignOut={onSignOut} />
          : !tie ? <NotConnected person={person} onDone={onDone} />
          : !tie.confirmed && !tie.mine ? (
            <div>
              <p className="mb-3 text-[15px] leading-relaxed text-muted">If you confirm, everyone on Circle can see that you’re connected.</p>
              <AnswerRequest id={tie.id} name={person.name} onDone={onDone} />
            </div>
          ) : (
            <>
              {person.canInvite && <InviteLink personId={person.id} onDone={onDone} />}
              {tie.mine && <ClosenessPicker key={tie.id} tie={tie} />}
            </>
          )}

        {person.claimed && (
          <section>
            <h3 className="text-[15px] font-semibold">{connections.length ? countOf(connections.length, "connection") : "No connections yet"}</h3>
            {list(connections, ({ relationship }) => {
              const closeness = isMe && myCloseness(relationship);
              return closeness ? CATEGORY_LABELS[closeness] : null;
            })}
          </section>
        )}
        {waiting.length > 0 && (
          <section>
            <h3 className="text-[15px] font-semibold">{waiting.length} not confirmed yet</h3>
            {list(waiting, (neighbor) => connectionStatus(neighbor.person, neighbor.relationship))}
          </section>
        )}

        {isMe ? <DeleteProfile /> : tie && (tie.mine || tie.confirmed) && (
          <RemoveConnection person={person} tie={tie} onDone={onDone} onClose={onClose} />
        )}
      </div>
    </Panel>
  );
}

function NotConnected({ person, onDone }: { person: Person; onDone: (message: string) => void }) {
  const { add, busy, error } = useAddConnection(person.id);
  return (
    <div>
      <Button
        variant="primary"
        className="w-full"
        disabled={busy}
        onClick={async () => { if (await add()) onDone(`Request sent to ${person.name}`); }}
      >
        Add connection
      </Button>
      <p className="mt-2 text-[13px] leading-5 text-muted">They’ll be asked to confirm. Until then, only the two of you can see it.</p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

const quietClass = "-ml-4 hover:text-danger";

/** Undo a connection, a request I sent, or someone I added. */
function RemoveConnection({ person, tie, onDone, onClose }: {
  person: Person;
  tie: Relationship;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const { send, busy, error } = useContribution();
  const [asking, setAsking] = useState(false);
  const remove = (message: string, pendingOnly: boolean) => async () => {
    if (!await send({ action: "deleteRelationship", id: tie.id, pendingOnly })) return;
    setAsking(false);
    onDone(message);
    if (!person.claimed) onClose(); // They are gone from the map.
  };

  if (person.claimed && !tie.confirmed) {
    return (
      <div>
        <Button variant="plain" className={quietClass} disabled={busy} onClick={() => void remove("Request withdrawn", true)()}>Withdraw request</Button>
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }
  return (
    <div>
      <Button variant="plain" className={quietClass} onClick={() => setAsking(true)}>
        {person.claimed ? "Remove connection" : "Remove from your map"}
      </Button>
      {asking && (
        <Dialog
          title={person.claimed ? `Remove your connection to ${person.name}?` : `Remove ${person.name}?`}
          action="Remove"
          busy={busy}
          onAction={() => void remove(person.claimed ? "Connection removed" : `${person.name} removed`, !tie.confirmed)()}
          onClose={() => setAsking(false)}
        >
          <p>
            {person.claimed
              ? "The line between you goes away for everyone, and so does how close each of you said you are."
              : "They leave your map, and an invite link you sent them stops working."}
          </p>
          <ErrorText>{error}</ErrorText>
        </Dialog>
      )}
    </div>
  );
}

function MyAccount({ person, onSignOut }: { person: Person; onSignOut: () => void }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <NameForm name={person.name} onClose={() => setEditing(false)} />;
  return (
    <div className="flex gap-2">
      <Button onClick={() => setEditing(true)}>Edit name</Button>
      <Button onClick={onSignOut}>Sign out</Button>
    </div>
  );
}

function NameForm({ name, onClose }: { name: string; onClose: () => void }) {
  const { updateProfile } = useGraphStore();
  const { save, busy, error } = useSaving();
  const [draft, setDraft] = useState(name);
  useEscapeToClose(onClose);
  return (
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (draft.trim() === name || await save(() => updateProfile({ name: draft.trim() }))) onClose();
    }}>
      <TextField label="Your name" autoFocus required maxLength={120} autoComplete="name" value={draft} onChange={(event) => setDraft(event.target.value)} />
      <ErrorText>{error}</ErrorText>
      <div className="mt-3 flex gap-2">
        <Button type="submit" variant="primary" disabled={busy}>Save</Button>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}

/** Asks for the password again, because there is no way back. */
function DeleteProfile() {
  const { deleteProfile } = useGraphStore();
  const { save, busy, error } = useSaving();
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState("");
  const close = () => { setAsking(false); setPassword(""); };
  return (
    <div>
      <Button variant="plain" className={quietClass} onClick={() => setAsking(true)}>Delete profile</Button>
      {asking && (
        <Dialog title="Delete your profile?" action="Delete profile" busy={busy} onAction={() => void save(() => deleteProfile(password))} onClose={close}>
          <p>This deletes your account and every connection you have, for good. It can’t be undone.</p>
          <div className="text-ink">
            <PasswordField label="Your password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <ErrorText>{error}</ErrorText>
          </div>
        </Dialog>
      )}
    </div>
  );
}
