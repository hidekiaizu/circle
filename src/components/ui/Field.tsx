"use client";

import { useId, useState, type ComponentProps } from "react";

interface FieldProps extends Omit<ComponentProps<"input">, "id" | "className"> {
  label: string;
  /** What is allowed, shown before anything goes wrong. */
  hint?: string;
}

/** A labelled text field. `children` sit inside its right edge. */
export function TextField({ label, hint, children, ...rest }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">{label}</label>
      <div className="relative">
        <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={`field ${children ? "pr-16" : ""}`} {...rest} />
        {children}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[13px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

/** A password field that can be read back before sending it. */
export function PasswordField(props: FieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <TextField type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={128} {...props}>
      <button
        type="button"
        aria-label={shown ? "Hide password" : "Show password"}
        onClick={() => setShown(!shown)}
        className="absolute inset-y-0 right-0 min-w-14 rounded-xl px-3 text-sm font-medium text-muted hover:text-ink"
      >
        {shown ? "Hide" : "Show"}
      </button>
    </TextField>
  );
}
