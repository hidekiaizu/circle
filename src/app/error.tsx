"use client";

import { useEffect } from "react";
import AuthFrame from "@/components/auth/AuthFrame";
import Button from "@/components/ui/Button";

/** Shown in place of a page that crashed. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <AuthFrame title="Something went wrong">
      <p className="mt-3 mb-5 text-[15px] leading-relaxed text-muted">Circle ran into a problem. Nothing you saved is lost.</p>
      <Button variant="primary" onClick={() => retry()}>Try again</Button>
    </AuthFrame>
  );
}
