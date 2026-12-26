"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AuthFrame from "@/components/auth/AuthFrame";
import Button from "@/components/ui/Button";

export default function ClaimProfile({ token }: { token: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "invalid">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/auth/invitation?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async response => {
        if (!active) return;
        if (!response.ok) { setStatus("invalid"); return; }
        const invitation = await response.json() as { name: string };
        setName(invitation.name);
        setStatus("ready");
      }).catch(() => { if (active) setStatus("invalid"); });
    return () => { active = false; };
  }, [token]);

  const signInLink = (
    <Link href="/" className="mt-6 block min-h-11 border-t border-line pt-4 text-sm text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink">
      Already a member? Sign in
    </Link>
  );

  if (status === "loading") {
    return <AuthFrame eyebrow="Invitation" title="Opening your invitation…">{null}</AuthFrame>;
  }
  if (status === "invalid") {
    return (
      <AuthFrame eyebrow="Invitation" title="This invitation isn’t available">
        <p className="mt-3 text-sm leading-relaxed text-ink-2">
          The link may have expired or already been used. Ask the person who
          invited you for a new one.
        </p>
        {signInLink}
      </AuthFrame>
    );
  }

  return (
    <AuthFrame eyebrow="Invitation" title="Claim your place on the map">
      <p className="mt-2 text-sm leading-relaxed text-ink-2">
        Someone who knows you added you to Circle. Check your name, then choose
        a username and password.
      </p>
      <form className="mt-6 space-y-4" onSubmit={async event => {
        event.preventDefault(); setBusy(true); setError("");
        try {
          const response = await fetch("/api/auth/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, name, username, password }) });
          const result = await response.json().catch(() => null);
          if (!response.ok) throw new Error(result?.error ?? "Could not claim this profile.");
          router.push("/graph");
          router.refresh();
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not claim this profile."); setBusy(false); }
      }}>
        <label className="block text-sm text-ink-2">Your name<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} className="field mt-1" /></label>
        <label className="block text-sm text-ink-2">Username<input required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" autoComplete="username" autoCapitalize="none" value={username} onChange={e => setUsername(e.target.value)} className="field mt-1" /></label>
        <label className="block text-sm text-ink-2">Password<input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="field mt-1" /></label>
        <p className="text-xs leading-relaxed text-ink-3">At least 12 characters. Keep it safe: without an email or phone on file, a lost password can’t be reset automatically.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" variant="primary" block disabled={busy}>{busy ? "Claiming…" : "Claim my profile"}</Button>
      </form>
      {signInLink}
    </AuthFrame>
  );
}
