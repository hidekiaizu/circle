"use client";

import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** When true, the confirm button is styled as destructive. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** An in-app confirmation (replaces window.confirm). Escape cancels. */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      alert
      title={title}
      onClose={onCancel}
      width="sm:max-w-sm"
      footer={
        <>
          <Button className="flex-1" onClick={onCancel}>{cancelLabel}</Button>
          <Button className="flex-1" variant={destructive ? "danger" : "solid"} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-ink-2">{message}</p>
    </Modal>
  );
}
