"use client";

import { useId } from "react";
import { useGraphStore } from "@/lib/GraphStore";
import PanelSheet from "./PanelSheet";
import {
  CATEGORY_DEFINITIONS,
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  isCategory,
  myCloseness,
  type Person,
  type Relationship,
} from "@/lib/types";

interface EdgeInspectorProps {
  relationship: Relationship;
  personA: Person;
  personB: Person;
  onSelectPerson: (id: string) => void;
  /** Called after the connection is removed. */
  onRemoved: (aName: string, bName: string) => void;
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
  onRemoved,
  onClose,
}: EdgeInspectorProps) {
  const {
    claimedPersonId,
    confirmRelationship,
    setMyCloseness,
    removeRelationship,
  } = useGraphStore();
  const titleId = useId();
  const mine = myCloseness(relationship);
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
      desktop="right"
      title={
        <>
          <p className="text-xs uppercase tracking-widest text-indigo-400">
            Connection
          </p>
          <h2 id={titleId} className="mt-1 text-lg font-semibold leading-snug">
            <button
              onClick={() => onSelectPerson(personA.id)}
              className="min-h-11 hover:text-indigo-300 lg:min-h-0"
            >
              {personA.name}
            </button>{" "}
            <span className="text-slate-500">&amp;</span>{" "}
            <button
              onClick={() => onSelectPerson(personB.id)}
              className="min-h-11 hover:text-indigo-300 lg:min-h-0"
            >
              {personB.name}
            </button>
          </h2>
        </>
      }
      footer={
        isEndpoint ? (
          <button
            onClick={() => {
              removeRelationship(relationship.id);
              onRemoved(personA.name, personB.name);
              onClose();
            }}
            className="min-h-11 w-full rounded-lg border border-rose-500/40 px-3 py-2 text-sm font-medium text-rose-300 transition hover:bg-rose-500/10 lg:min-h-0"
          >
            Remove connection
          </button>
        ) : undefined
      }
    >
      <div>
        <div className={`rounded-lg px-3 py-2 text-sm ${relationship.confirmed ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-300"}`}>
          {relationship.confirmed
            ? "Both people say they know each other"
            : canConfirm
              ? "They say they know you. Only the two of you can see this until you confirm."
              : "Waiting for them to confirm. Only the two of you can see this."}
        </div>
        {canConfirm && (
          <button onClick={() => confirmRelationship(relationship.id)} className="mt-3 min-h-11 w-full rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-400">
            Confirm connection
          </button>
        )}

        {relationship.mine && (
        <>
        <label htmlFor={`${titleId}-category`} className="mt-5 block text-xs text-slate-400">
          How well you know them (only you can see this)
        </label>
        <select
          id={`${titleId}-category`}
          value={mine ?? ""}
          onChange={(e) => {
            const v = Number(e.target.value);
            setMyCloseness(relationship.id, e.target.value !== "" && isCategory(v) ? v : null);
          }}
          className="mt-1 min-h-11 w-full rounded-lg bg-white/10 px-3 py-2 text-base text-slate-100 outline-none focus:ring-1 focus:ring-indigo-500/60 sm:text-sm lg:min-h-0"
        >
          <option value="">Not set</option>
          {CATEGORY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {mine !== null && (
          <p className="mt-2 text-xs leading-snug text-slate-400">
            {CATEGORY_DEFINITIONS[mine]}
          </p>
        )}
        {mine === null && relationship.legacyCloseness && (
          <p className="mt-2 text-xs leading-snug text-slate-400">
            This connection was recorded as &ldquo;{CATEGORY_LABELS[relationship.legacyCloseness]}&rdquo;
            before closeness became private. Choose your own answer above.
          </p>
        )}
        </>
        )}
      </div>
    </PanelSheet>
  );
}
