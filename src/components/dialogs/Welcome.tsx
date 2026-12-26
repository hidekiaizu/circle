"use client";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";

/**
 * First-run introduction, shown once (the caller persists dismissal).
 */
export default function Welcome({
  onStart,
  onClose,
}: {
  /** Primary action: add a first connection. */
  onStart: () => void;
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
        map once you both acknowledge it. Until then its line is dashed. The closeness you choose stays private.
      </p>
    </Modal>
  );
}
