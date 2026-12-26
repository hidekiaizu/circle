"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import ErrorText from "@/components/ui/ErrorText";
import { LinkIcon } from "@/components/ui/icons";
import { useGraphStore } from "@/lib/GraphStore";
import { useSaving } from "@/lib/useSaving";

/** The link that lets someone take their place on the map. */
export default function InviteLink({ personId, onDone }: { personId: string; onDone: (message: string) => void }) {
  const { createInvite } = useGraphStore();
  const { save, busy, error } = useSaving();
  const [url, setUrl] = useState("");
  const [blocked, setBlocked] = useState(false);

  async function copy() {
    let link = url;
    if (!link && !await save(async () => { link = await createInvite(personId); })) return;
    setUrl(link);
    // A browser may refuse the clipboard when a request came between the tap
    // and the copy. The link stays on the screen, so a second tap works.
    try {
      await navigator.clipboard.writeText(link);
      setBlocked(false);
      onDone("Invite link copied");
    } catch {
      setBlocked(true);
    }
  }

  return (
    <div>
      <Button variant="primary" className="w-full" disabled={busy} onClick={() => void copy()}>
        <LinkIcon size={18} />Copy invite link
      </Button>
      {url && <input readOnly aria-label="Invite link" value={url} onFocus={(event) => event.currentTarget.select()} className="field mt-2" />}
      <p className="mt-2 text-[13px] leading-5 text-muted">
        {blocked
          ? "The link is ready, but your browser didn’t let it be copied. Tap the button again."
          : "Send it to them. It works once, for 7 days, and replaces any link you made before."}
      </p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
