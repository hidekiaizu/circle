"use client";

import { useEffect, useId, useRef } from "react";
import { useEscapeToClose } from "@/lib/escape-stack";
import { IconButton } from "./Button";
import { CloseIcon } from "./icons";

/**
 * The one modal shell: a centered card from sm up and a bottom sheet on
 * phones, over a light scrim. Owns the title row, close button, a single
 * scrolling body, an optional sticky footer, Escape, and initial focus.
 */
export default function Modal({
  title,
  eyebrow,
  onClose,
  footer,
  children,
  width = "sm:max-w-md",
  alert = false,
  dismissOnBackdrop = true,
  focusCloseOnOpen = true,
}: {
  title: React.ReactNode;
  /** Small label above the title. */
  eyebrow?: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
  /** Max width class from sm up. */
  width?: string;
  /** Announce as an alert dialog (confirmations of destructive actions). */
  alert?: boolean;
  dismissOnBackdrop?: boolean;
  /** Disable when a field inside uses autoFocus. */
  focusCloseOnOpen?: boolean;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    if (focusCloseOnOpen) closeRef.current?.focus({ preventScroll: true });
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true }); };
  }, [focusCloseOnOpen]);
  useEscapeToClose(onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-ink/25 pt-[max(1rem,env(safe-area-inset-top))] sm:items-center sm:px-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))]"
      onClick={dismissOnBackdrop ? onClose : undefined}
    >
      <div
        role={alert ? "alertdialog" : "dialog"}
        onKeyDown={event => {
          if (event.key !== "Tab") return;
          const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), summary, input:not(:disabled), select:not(:disabled), a[href], textarea:not(:disabled)")].filter(el => el.checkVisibility() && el.tabIndex >= 0);
          const first = focusable[0], last = focusable.at(-1);
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }}
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[88dvh] w-full animate-sheet-in flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-float sm:rounded-3xl ${width}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-2 py-3 pr-2 pl-6">
          <div className="min-w-0 pt-2">
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id={titleId} className="font-display text-[1.75rem] leading-tight text-ink">
              {title}
            </h2>
          </div>
          <IconButton ref={closeRef} onClick={onClose} aria-label="Close">
            <CloseIcon />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-5">
          {children}
        </div>
        {footer && (
          <div className="flex shrink-0 gap-2 border-t border-line px-6 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
