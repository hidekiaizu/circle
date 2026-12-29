"use client";

import AnswerRequest from "@/components/panels/AnswerRequest";
import Button from "@/components/ui/Button";
import { PlusIcon } from "@/components/ui/icons";
import type { Person, Relationship } from "@/lib/types";

/**
 * What to do first, over a map that has no connections of mine: answer
 * whoever says they know me, or else add someone.
 */
export default function StartCard({ request, from, invitedMe, onAdd, onDone }: {
  request?: Relationship | null;
  /** Who the request is from. */
  from?: Person;
  /** Whether they added me to Circle, rather than finding me here. */
  invitedMe: boolean;
  onAdd: () => void;
  onDone: (message: string) => void;
}) {
  return (
    <section className="floating pointer-events-auto mx-auto w-full max-w-sm shrink-0 animate-fade-in rounded-3xl p-5">
      {request && from ? (
        <>
          <h2 className="text-lg leading-tight font-semibold">{invitedMe ? `${from.name} invited you` : `${from.name} says they know you`}</h2>
          <p className="mt-1.5 mb-4 text-[15px] leading-relaxed text-muted">
            Do you know each other? Once you confirm, everyone on Circle can see that you’re connected.
          </p>
          <AnswerRequest key={request.id} id={request.id} name={from.name} onDone={onDone} />
        </>
      ) : (
        <>
          <h2 className="text-lg leading-tight font-semibold">Your map starts with you</h2>
          <p className="mt-1.5 mb-4 text-[15px] leading-relaxed text-muted">
            Add the people you know. Once they confirm, you’re connected.
          </p>
          <Button variant="primary" onClick={onAdd}><PlusIcon />Add someone</Button>
        </>
      )}
    </section>
  );
}
