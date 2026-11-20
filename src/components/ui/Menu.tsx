"use client";

import { useEffect, useRef, useState } from "react";
import { MoreIcon } from "./icons";

/**
 * A button that opens a small dropdown of secondary actions. Closes on
 * outside click/tap or Escape. Pass `trigger` to replace the default "more"
 * glyph (for example with the account avatar).
 */
export default function Menu({
  children,
  label = "More options",
  trigger,
  triggerClassName = "inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-sunken hover:text-ink lg:h-9 lg:w-9",
}: {
  children: (close: () => void) => React.ReactNode;
  /** Accessible name of the trigger button. */
  label?: string;
  trigger?: React.ReactNode;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Claim Escape so a panel hosting this menu stays open.
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("touchstart", onDown, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className={triggerClassName}
      >
        {trigger ?? <MoreIcon />}
      </button>
      {open && (
        <div
          role="menu"
          className="floating absolute top-full right-0 z-30 mt-2 w-60 animate-fade-in overflow-hidden rounded-2xl p-1.5"
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/** One row in a Menu. */
export function MenuItem({
  className = "",
  ...rest
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-ink transition-colors hover:bg-sunken lg:min-h-9 ${className}`}
      {...rest}
    />
  );
}
