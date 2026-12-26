"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import AuthFrame from "./AuthFrame";

export default function SignIn() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <AuthFrame eyebrow="Members" title="Sign in">
      <form
        className="mt-6 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          try {
            const response = await fetch("/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ username, password }),
            });
            const result = await response.json().catch(() => null);
            if (!response.ok) throw new Error(result?.error ?? "Could not sign in.");
            router.push("/graph");
            router.refresh();
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Could not sign in.");
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm text-ink-2">
          Username
          <input required autoComplete="username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} className="field mt-1" />
        </label>
        <label className="block text-sm text-ink-2">
          Password
          <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field mt-1" />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" variant="solid" block disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 border-t border-line pt-4 text-sm leading-relaxed text-ink-2">
        New here? Circle is invite-only. Open the link a friend sent you to
        claim your place on the map.
      </p>
    </AuthFrame>
  );
}
