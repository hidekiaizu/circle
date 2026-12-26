"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import ErrorText from "@/components/ui/ErrorText";
import { PasswordField, TextField } from "@/components/ui/Field";
import AuthFrame from "./AuthFrame";
import { useAuthForm } from "./useAuthForm";

export default function SignIn() {
  const { submit, busy, error } = useAuthForm("/api/auth/login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  return (
    <AuthFrame title="Sign in">
      <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); void submit({ username, password }); }}>
        <TextField label="Username" required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} />
        <PasswordField label="Password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      <p className="mt-6 text-sm leading-relaxed text-muted">
        New here? Circle is invite-only. Open the link a friend sent you to create your account.
      </p>
    </AuthFrame>
  );
}
