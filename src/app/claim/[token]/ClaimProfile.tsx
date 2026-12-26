"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import AuthFrame from "@/components/auth/AuthFrame";
import Button from "@/components/ui/Button";

export default function ClaimProfile({ token }: { token: string }) {
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState("");
  const [invitedBy, setInvitedBy] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "invalid">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/auth/invitation?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async response => {
        if (!active) return;
        if (!response.ok) { setStatus("invalid"); return; }
        const invitation = await response.json() as { name: string; invitedBy: string | null };
        setName(invitation.name);
        setInvitedBy(invitation.invitedBy);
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
    <AuthFrame eyebrow="Invitation" title="Create your account">
      <p className="mt-2 text-sm leading-relaxed text-ink-2 [overflow-wrap:anywhere]">
        {invitedBy ? <><strong className="font-medium text-ink">{invitedBy}</strong> invited you to Circle.</> : "You’ve been invited to Circle."}{" "}
        Check your name, then choose a username and password.
      </p>
      <form className="mt-6 space-y-4" onSubmit={async event => {
        event.preventDefault(); setBusy(true); setError("");
        try {
          const response = await fetch("/api/auth/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, name, username, password }) });
          const result = await response.json().catch(() => null);
          if (!response.ok) throw new Error(result?.error ?? "Could not create your account.");
          router.push("/graph");
          router.refresh();
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create your account."); setBusy(false); }
      }}>
        <label className="block text-sm text-ink-2">Your name<input required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className="field mt-1" /></label>
        <div>
          <label htmlFor={`${id}-username`} className="block text-sm text-ink-2">Username</label>
          <input id={`${id}-username`} aria-describedby={`${id}-username-rules`} title="3 to 24 letters, numbers, or underscores" required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={username} onChange={e => setUsername(e.target.value)} className="field mt-1" />
          <p id={`${id}-username-rules`} className="mt-1 text-xs text-ink-3">3 to 24 letters, numbers, or underscores.</p>
        </div>
        <div>
          <label htmlFor={`${id}-password`} className="block text-sm text-ink-2">Password</label>
          <div className="relative mt-1">
            <input id={`${id}-password`} aria-describedby={`${id}-password-rules`} required minLength={12} maxLength={128} type={showPassword ? "text" : "password"} autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={password} onChange={e => setPassword(e.target.value)} className="field pr-16" />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(shown => !shown)} className="absolute inset-y-0 right-0 min-w-14 px-3 text-sm font-medium text-ink-2 hover:text-ink">
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <p id={`${id}-password-rules`} className="mt-1 text-xs leading-relaxed text-ink-3">At least 12 characters. Save it somewhere safe: a lost password can’t be reset yet.</p>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" variant="primary" block disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>
      {signInLink}
    </AuthFrame>
  );
}
