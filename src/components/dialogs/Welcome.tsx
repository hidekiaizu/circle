"use client";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";

const POINTS: { title: string; body: string }[] = [
  {
    title: "Everyone here is a dot.",
    body: "You are the one ringed in red. Tap anyone to see who they know.",
  },
  {
    title: "A line means two people know each other.",
    body: "It turns solid once both of them have said so.",
  },
  {
    title: "How close you are stays with you.",
    body: "Your rating of a connection is never shown to the other person or to anyone else.",
  },
];

/**
 * First-run introduction, shown once (the caller persists dismissal). Three
 * things to know about the map, then straight into adding a connection.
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
      <ol className="mt-2 space-y-4">
        {POINTS.map((point, index) => (
          <li key={point.title} className="flex gap-4">
            <span
              aria-hidden
              className="font-display text-2xl leading-none text-ink-3"
            >
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-medium text-ink">{point.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-2">{point.body}</p>
            </div>
          </li>
        ))}
      </ol>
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
