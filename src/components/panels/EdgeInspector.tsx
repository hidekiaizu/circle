"use client";

import { useId } from "react";
import { useGraphStore } from "@/lib/GraphStore";
import PanelSheet from "@/components/panels/PanelSheet";
import type { Person, Relationship } from "@/lib/types";
import Button from "@/components/ui/Button";
interface EdgeInspectorProps {
  relationship: Relationship;
  personA: Person;
  personB: Person;
  onSelectPerson: (id: string) => void;
  onEdit: (id: string) => void;
  onClose: () => void;
}

/**
 * Panel shown when a connection (edge) is clicked outside Connect mode. It
 * shows whether both people acknowledge the connection. On the viewer's own
 * connections it also shows their private closeness and lets them change it,
 * acknowledge it, or remove it. Nobody else's closeness is ever shown.
 */
export default function EdgeInspector({
  relationship,
  personA,
  personB,
  onSelectPerson,
  onEdit,
  onClose,
}: EdgeInspectorProps) {
  const { claimedPersonId } = useGraphStore();
  const titleId = useId();
  const isEndpoint =
    claimedPersonId === relationship.personAId ||
    claimedPersonId === relationship.personBId;
  const canConfirm =
    !relationship.confirmed &&
    isEndpoint &&
    claimedPersonId !== relationship.proposedByPersonId;

  return (
    <PanelSheet
      labelledBy={titleId}
      onClose={onClose}
      title={
        <>
          <p className="eyebrow">
            Connection
          </p>
          <h2 id={titleId} className="mt-1 font-display text-[1.6rem] leading-tight text-ink">
            <button
              onClick={() => onSelectPerson(personA.id)}
              className="min-h-11 hover:text-accent-strong lg:min-h-0"
            >
              {personA.name}
            </button>{" "}
            <span className="text-ink-3">&amp;</span>{" "}
            <button
              onClick={() => onSelectPerson(personB.id)}
              className="min-h-11 hover:text-accent-strong lg:min-h-0"
            >
              {personB.name}
            </button>
          </h2>
        </>
      }
      footer={isEndpoint && <Button block variant="primary" onClick={() => onEdit(personA.id === claimedPersonId ? personB.id : personA.id)}>{canConfirm ? "Respond to request" : "Manage your connection"}</Button>}
    >
      <div>
        <div className={`rounded-xl px-3 py-2 text-sm ${relationship.confirmed ? "bg-sunken text-ink" : "bg-pending-soft text-pending"}`}>
          {relationship.confirmed
            ? "Both people say they know each other"
            : canConfirm
              ? "They say they know you. Only the two of you can see this until you confirm."
              : "Waiting for them to confirm. Only the two of you can see this."}
        </div>
      </div>
    </PanelSheet>
  );
}
