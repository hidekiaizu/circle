"use client";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { CATEGORY_OPTIONS, type Category } from "@/lib/types";

/**
 * Connect mode's question after tapping someone: how well do I know them?
 * The answer is the signed-in member's own private closeness.
 */
export default function ClosenessDialog({
  name,
  connected,
  current,
  onPick,
  onCancel,
}: {
  /** The other person; the connection is always the signed-in member's own. */
  name: string;
  /** Whether a connection with them already exists. */
  connected: boolean;
  current: Category | null;
  /** A closeness to save, or null to remove the connection. */
  onPick: (category: Category | null) => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      eyebrow={connected ? "Your connection with" : "You know"}
      title={name}
      onClose={onCancel}
      width="sm:max-w-sm"
      footer={
        <>
          {connected && (
            <Button variant="danger" className="flex-1" onClick={() => onPick(null)}>
              Remove
            </Button>
          )}
          <Button className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-2">How well do you know them? Only you can see your answer.</p>
      <div className="mt-3 space-y-1.5">
        {CATEGORY_OPTIONS.map((option) => {
          const selected = current === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onPick(option.value)}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                selected ? "border-ink bg-ink text-paper" : "border-line hover:border-line-strong hover:bg-sunken"
              }`}
            >
              <span className="block text-sm font-medium">{option.label}</span>
              <span className={`block text-xs leading-snug ${selected ? "text-paper/75" : "text-ink-2"}`}>
                {option.definition}
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
