"use client";

import Button from "@/components/ui/Button";
import ErrorText from "@/components/ui/ErrorText";
import { answerRequest } from "@/lib/contribution";
import { useContribution } from "@/lib/useContribution";

/** Confirm or decline someone who says they know me. */
export default function AnswerRequest({ id, name, onDone }: {
  id: string;
  name: string;
  /** Called with what happened, to show as a message. */
  onDone: (message: string) => void;
}) {
  const { send, busy, error } = useContribution();
  const answer = async (accept: boolean) => {
    if (await send(answerRequest(id, accept))) onDone(accept ? `You and ${name} are connected` : "Request declined");
  };
  return (
    <div>
      <div className="flex gap-2">
        <Button variant="primary" disabled={busy} onClick={() => void answer(true)}>Confirm</Button>
        <Button disabled={busy} onClick={() => void answer(false)}>Decline</Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
