import type { ComponentProps } from "react";

const VARIANT = {
  /** The one main action on a surface. */
  primary: "bg-accent text-on-accent hover:bg-accent-strong",
  quiet: "bg-sunken text-ink hover:bg-line",
  /** Permanent actions, and only where they are confirmed. */
  danger: "bg-danger text-surface hover:brightness-90",
  /** Text only, for what should be findable but not inviting. */
  plain: "text-muted hover:bg-sunken hover:text-ink",
} as const;

interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof VARIANT;
}

/** 44px tall under a finger, a little smaller under a mouse. */
export default function Button({ variant = "quiet", className = "", type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold whitespace-nowrap transition-colors disabled:opacity-50 pointer-fine:min-h-10 ${VARIANT[variant]} ${className}`}
      {...rest}
    />
  );
}

/** A round button with only an icon in it. Always give it an aria-label. */
export function IconButton({ className = "", type = "button", ...rest }: ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink pointer-fine:size-10 ${className}`}
      {...rest}
    />
  );
}
