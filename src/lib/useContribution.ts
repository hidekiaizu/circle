"use client";

import { useState } from "react";
import { useGraphStore } from "./GraphStore";
import type { Contribution } from "./contribution";
import { makeId } from "./store-core";
import { useSaving } from "./useSaving";

/** Add, answer, or remove a connection. */
export function useContribution() {
  const { contribute } = useGraphStore();
  const { busy, error, save } = useSaving();
  return { busy, error, send: (change: Contribution) => save(() => contribute(change)) };
}

/** Say that I know someone. They see it as a request until they confirm. */
export function useAddConnection(otherId: string) {
  const { claimedPersonId } = useGraphStore();
  const { busy, error, send } = useContribution();
  // The same on a retry, so one request can't be sent twice.
  const [id] = useState(() => makeId("r"));
  return {
    busy,
    error,
    add: async () => !!claimedPersonId && send({
      action: "insertRelationship",
      relationship: { id, personAId: claimedPersonId, personBId: otherId, closeness: null, kinds: [] },
    }),
  };
}
