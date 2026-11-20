"use client";

import { useState } from "react";
import {
  CATEGORY_DEFINITIONS,
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  type Category,
} from "@/lib/types";

/** Short labels for the compact pips. */
const SHORT: Record<Category, string> = {
  1: "Fam",
  2: "Acq",
  3: "Fr",
  4: "Close",
  5: "V.Close",
};

interface StrengthPickerProps {
  value: Category | null;
  /** Called with a category to set, or null to disconnect. */
  onChange: (category: Category | null) => void;
  /** When true, show the definition of the hovered/active category below. */
  showHint?: boolean;
}

/**
 * Segmented strength control: the whole scale is visible as pips, so setting
 * a connection is a single click (no dropdown hunting). The value is the
 * signed-in member's own private closeness. Clicking the active pip again
 * disconnects. Hovering/focusing a pip reveals its definition.
 */
export default function StrengthPicker({
  value,
  onChange,
  showHint = false,
}: StrengthPickerProps) {
  const [hint, setHint] = useState<Category | null>(null);
  const shown = hint ?? value;

  return (
    <div className="flex flex-col items-end gap-1">
      <div
        className="inline-flex overflow-hidden rounded-full ring-1 ring-line"
        role="group"
        onMouseLeave={() => setHint(null)}
      >
        {CATEGORY_OPTIONS.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              title={`${o.label} — ${o.definition}`}
              aria-label={`${o.label}: ${o.definition}`}
              aria-pressed={active}
              onMouseEnter={() => setHint(o.value)}
              onFocus={() => setHint(o.value)}
              onBlur={() => setHint(null)}
              onClick={() => onChange(active ? null : o.value)}
              className={`min-h-11 min-w-11 px-2 py-2 text-[11px] font-medium transition lg:min-h-0 lg:min-w-0 lg:px-2 lg:py-1 ${
                active
                  ? "bg-ink text-paper"
                  : "bg-sunken text-ink-2 hover:bg-sunken hover:text-ink"
              }`}
            >
              {SHORT[o.value]}
            </button>
          );
        })}
      </div>
      {showHint && shown != null && (
        <p className="max-w-[16rem] text-right text-[11px] leading-snug text-ink-3">
          <span className="font-medium text-ink-2">
            {CATEGORY_LABELS[shown]}:
          </span>{" "}
          {CATEGORY_DEFINITIONS[shown]}
        </p>
      )}
    </div>
  );
}
