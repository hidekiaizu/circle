"use client";

import { useState } from "react";

/** Something that is saved to the server from a button: whether it is under way, and what went wrong. */
export function useSaving() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return {
    busy,
    error,
    /** Resolves to whether it worked. */
    async save(work: () => Promise<unknown>): Promise<boolean> {
      setBusy(true);
      setError("");
      try {
        await work();
        return true;
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Something went wrong. Try again.");
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}
