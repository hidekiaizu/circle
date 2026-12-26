"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSaving } from "@/lib/useSaving";

/** Sends a sign-in or sign-up form, then opens the map. */
export function useAuthForm(url: string) {
  const router = useRouter();
  const { save, busy, error } = useSaving();
  const [leaving, setLeaving] = useState(false);
  return {
    busy: busy || leaving,
    error,
    async submit(fields: Record<string, string>) {
      const accepted = await save(async () => {
        const response = await fetch(url, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields),
        }).catch(() => { throw new Error("Can’t reach Circle. Check your connection."); });
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error ?? "Something went wrong. Try again in a moment.");
      });
      if (!accepted) return;
      setLeaving(true);
      router.push("/graph");
      router.refresh();
    },
  };
}
