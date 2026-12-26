"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { useEscapeToClose } from "@/lib/escape-stack";
import { useKeyboardVisibleArea } from "@/lib/keyboard-viewport";
import Button from "./Button";

/**
 * A question that has to be answered before going on. The browser's own modal
 * dialog keeps focus inside, blocks the page behind, and gives focus back.
 */
export default function Dialog({ title, action, busy = false, onAction, onClose, children }: {
  title: string;
  /** What the destructive button says, for example "Remove connection". */
  action: string;
  busy?: boolean;
  onAction: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = () => { if (!busy) onClose(); };

  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  useEscapeToClose(cancel);
  // In the middle of what a keyboard on the screen leaves free.
  const visible = useKeyboardVisibleArea();

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={id}
      style={visible ?? undefined}
      // Android's back gesture arrives here, without a key press.
      onCancel={(event) => { event.preventDefault(); cancel(); }}
      onClick={(event) => { if (event.target === event.currentTarget) cancel(); }}
      className="floating pointer-events-auto m-auto w-[calc(100%-2rem)] max-w-sm animate-fade-in rounded-3xl text-ink backdrop:animate-fade-in backdrop:bg-scrim"
    >
      <form className="p-6" onSubmit={(event) => { event.preventDefault(); if (!busy) onAction(); }}>
        <h2 id={id} className="text-xl leading-tight font-semibold">{title}</h2>
        <div className="mt-2 space-y-4 text-[15px] leading-relaxed text-muted">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={cancel} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="danger" disabled={busy}>{action}</Button>
        </div>
      </form>
    </dialog>
  );
}
