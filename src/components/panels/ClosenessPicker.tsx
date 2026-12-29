"use client";

import { useId, useRef, useState } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { lineWidth } from "@/lib/graph";
import { useGraphStore } from "@/lib/GraphStore";
import { strengthFromCategory } from "@/lib/strength";
import { CATEGORY, CATEGORY_DEFINITIONS, CATEGORY_LABELS, type Category, type Relationship } from "@/lib/types";

/** How close I am to someone, picked as the line that joins us when one of us is pointed at or selected. */
export default function ClosenessPicker({ tie }: { tie: Relationship }) {
  const { contribute } = useGraphStore();
  const id = useId();
  const [error, setError] = useState("");
  const [hovered, setHovered] = useState<Category | null>(null);
  /** What I picked, until it has been saved. */
  const [picked, setPicked] = useState<Category | null | undefined>();
  const level = picked === undefined ? tie.mine?.closeness ?? null : picked;
  const described = hovered ?? level;

  // A pick is saved right away. Of those made while one is being saved, only
  // the last one matters.
  const next = useRef<{ closeness: Category | null } | null>(null);
  const saving = useRef(false);
  async function pick(closeness: Category | null) {
    setPicked(closeness);
    setError("");
    next.current = { closeness };
    if (saving.current) return;
    saving.current = true;
    try {
      while (next.current) {
        // Kinds aren't shown any more, but saving must not erase earlier ones.
        const patch = { ...next.current, kinds: tie.mine?.kinds ?? [] };
        next.current = null;
        await contribute({ action: "updateRelationship", id: tie.id, patch });
      }
    } catch (cause) {
      next.current = null;
      setError(cause instanceof Error ? cause.message : "Couldn’t save that. Try again.");
    }
    saving.current = false;
    setPicked(undefined);
  }

  return (
    <section role="radiogroup" aria-labelledby={`${id}-title`} aria-describedby={`${id}-private`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id={`${id}-title`} className="text-[15px] font-semibold">How close are you?</h3>
          <p id={`${id}-private`} className="text-[13px] text-muted">Only you can see this.</p>
        </div>
        {level && (
          <button type="button" onClick={() => void pick(null)} className="-my-2 -mr-3 min-h-11 rounded-full px-3 text-[13px] font-medium text-muted hover:text-ink">
            Clear
          </button>
        )}
      </div>
      <div className="mt-2.5 flex rounded-2xl bg-sunken p-1" onPointerLeave={() => setHovered(null)}>
        {Object.values(CATEGORY).map((value) => (
          <label
            key={value}
            onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(value); }}
            className="group flex h-11 flex-1 cursor-pointer items-center rounded-xl px-2.5 has-checked:bg-surface has-checked:shadow-[0_1px_3px_rgb(15_36_48/0.18)] has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={id}
              aria-label={CATEGORY_LABELS[value]}
              checked={level === value}
              onChange={() => void pick(value)}
              className="sr-only"
            />
            <span
              aria-hidden
              className={`w-full rounded-full transition-colors ${level === value ? "bg-accent" : "bg-dot group-hover:bg-accent"}`}
              style={{ height: lineWidth(strengthFromCategory(value)) }}
            />
          </label>
        ))}
      </div>
      {/* Tall enough for the longest description, so picking a line moves nothing. */}
      <p className="mt-2 min-h-10 text-[13px] leading-5 text-muted md:min-h-15">
        {described
          ? <><span className="font-semibold text-ink">{CATEGORY_LABELS[described]}.</span> {CATEGORY_DEFINITIONS[described]}</>
          : "Pick the line that fits. The closer you are, the bigger they are on your map."}
      </p>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
