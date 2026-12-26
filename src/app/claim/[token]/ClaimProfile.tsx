"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AuthFrame from "@/components/auth/AuthFrame";
import { useAuthForm } from "@/components/auth/useAuthForm";
import Button from "@/components/ui/Button";
import ErrorText from "@/components/ui/ErrorText";
import { PasswordField, TextField } from "@/components/ui/Field";

interface Invitation {
  name: string;
  invitedBy: string | null;
}

export default function ClaimProfile({ token }: { token: string }) {
  /** Undefined while it is being looked up, null if the link no longer works. */
  const [invitation, setInvitation] = useState<Invitation | null | undefined>();

  useEffect(() => {
    let current = true;
    fetch(`/api/auth/invitation?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() as Promise<Invitation> : null))
      .catch(() => null)
      .then((found) => { if (current) setInvitation(found); });
    return () => { current = false; };
  }, [token]);

  if (invitation === undefined) return <AuthFrame title="Opening your invitation…" />;
  return (
    <AuthFrame title={invitation ? "Create your account" : "This invitation isn’t available"} invitedBy={invitation?.invitedBy ?? undefined}>
      {invitation ? <ClaimForm token={token} {...invitation} /> : (
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          The link may have expired or already been used. Ask the person who invited you for a new one.
        </p>
      )}
      <p className="mt-5 text-sm text-muted">
        Already a member?{" "}
        <Link href="/" className="-my-3 inline-block py-3 font-semibold text-accent-strong underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </AuthFrame>
  );
}

function ClaimForm({ token, name: invitedAs, invitedBy }: Invitation & { token: string }) {
  const { submit, busy, error } = useAuthForm("/api/auth/claim");
  const [name, setName] = useState(invitedAs);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  return (
    <>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        {invitedBy ? <><span className="font-semibold text-ink">{invitedBy}</span> invited you to Circle.</> : "You’ve been invited to Circle."}{" "}
        Check your name, then choose a username and password.
      </p>
      <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); void submit({ token, name, username, password }); }}>
        <TextField label="Your name" required maxLength={120} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        <TextField
          label="Username"
          hint="3 to 24 letters, numbers, or underscores."
          title="3 to 24 letters, numbers, or underscores"
          required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+"
          autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          value={username} onChange={(event) => setUsername(event.target.value)}
        />
        <PasswordField
          label="Password"
          hint="At least 12 characters. Save it somewhere safe: a lost password can’t be reset yet."
          required minLength={12} autoComplete="new-password"
          value={password} onChange={(event) => setPassword(event.target.value)}
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>
    </>
  );
}
