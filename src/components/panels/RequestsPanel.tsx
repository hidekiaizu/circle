"use client";

import PersonLabel from "@/components/ui/PersonLabel";
import { incomingRequests } from "@/lib/contribution";
import { useGraphStore } from "@/lib/GraphStore";
import AnswerRequest from "./AnswerRequest";
import Panel from "./Panel";

/** Everyone who says they know me and is waiting for an answer. */
export default function RequestsPanel({ onPerson, onDone, onClose }: {
  onPerson: (id: string) => void;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const { data, claimedPersonId: me } = useGraphStore();
  const requests = incomingRequests(data, me).flatMap((tie) => {
    const person = data.people.find(({ id }) => id === (tie.personAId === me ? tie.personBId : tie.personAId));
    return person ? [{ tie, person }] : [];
  });

  return (
    <Panel title="Requests" subject="requests" cover="max-md:max-h-[85dvh]" onClose={onClose}>
      <p className="text-[15px] leading-relaxed text-muted">
        {requests.length
          ? "They say they know you. Once you confirm, everyone on Circle can see that you’re connected."
          : "Nothing to answer right now."}
      </p>
      <ul className="mt-3 divide-y divide-line">
        {requests.map(({ tie, person }) => (
          <li key={tie.id} className="py-3">
            <button type="button" onClick={() => onPerson(person.id)} className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] rounded-xl px-2 text-left hover:bg-sunken">
              <PersonLabel person={person} me={me} tie={tie} />
            </button>
            <div className="mt-2 pl-12">
              <AnswerRequest
                id={tie.id}
                name={person.name}
                onDone={(message) => {
                  onDone(message);
                  if (requests.length === 1) onClose();
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
