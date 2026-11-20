"use client";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";

/**
 * First-run introduction, shown once (the caller persists dismissal).
 */
export default function Welcome({
  onStart,
  onShowKey,
  onClose,
}: {
  /** Primary action: add a first connection. */
  onStart: () => void;
  onShowKey: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      eyebrow="Welcome to Circle"
      title="A map of who knows whom"
      onClose={onClose}
      dismissOnBackdrop={false}
      footer={
        <>
          <Button variant="primary" className="flex-1" onClick={onStart}>
            Add someone you know
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Look around first
          </Button>
        </>
      }
    >
      <p className="mt-2 text-sm leading-relaxed text-ink-2">
        Find yourself by the red ring. Tap a person to explore their connections,
        or add someone you know directly. A connection appears on the shared
        map once you both acknowledge it. Your closeness and relationship kinds stay private.
      </p>
      <button
        type="button"
        onClick={onShowKey}
        className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
      >
        See the full map key
      </button>
    </Modal>
  );
}
