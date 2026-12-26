"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { answerRequest } from "@/lib/contribution";
import { useGraphStore } from "@/lib/GraphStore";
import type { Person, Relationship } from "@/lib/types";

/** The first thing a new member is asked: whether they know whoever invited them. */
export default function FirstRequestCard({ request, other, invitedMe, onAnswered }: {
  request: Relationship;
  other: Person;
  /** Whether `other` added me to Circle, rather than finding me here. */
  invitedMe: boolean;
  onAnswered: (message: string) => void;
}) {
  const { contribute } = useGraphStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function answer(accept: boolean) {
    setBusy(true);
    setError("");
    try {
      await contribute(answerRequest(request.id, accept));
      onAnswered(accept ? `You and ${other.name} are connected` : "Request declined");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your answer. Try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <p className="font-display text-2xl leading-tight text-ink [overflow-wrap:anywhere]">
        {invitedMe ? `${other.name} invited you` : `${other.name} says they know you`}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
        Do you know them? If you confirm, everyone on Circle can see that you
        two are connected.
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <div className="mt-4 flex justify-center gap-2">
        <Button variant="primary" disabled={busy} onClick={() => void answer(true)}>{busy ? "Saving…" : "Confirm"}</Button>
        <Button disabled={busy} onClick={() => void answer(false)}>Decline</Button>
      </div>
    </>
  );
}
