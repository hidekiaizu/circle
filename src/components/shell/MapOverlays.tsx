"use client";

import Button from "@/components/ui/Button";
import { CloseIcon } from "@/components/ui/icons";

/**
 * Everything that reports on the map's current state, stacked in the top
 * left corner under the top bar: a mode banner, sync problems, the person the
 * map is narrowed to, and the active filters.
 */
export default function MapOverlays({
  hiddenOnMobile,
  connectMode,
  onStopConnecting,
  error,
  loading,
  focus,
  onShowAll,
  chips,
  onRemoveChip,
  onClearChips,
}: {
  hiddenOnMobile: boolean;
  connectMode: boolean;
  onStopConnecting: () => void;
  error: string | null;
  loading: boolean;
  /** The person whose neighborhood is showing, with how many connections. */
  focus: { name: string; connections: number } | null;
  onShowAll: () => void;
  chips: { key: string; label: string }[];
  onRemoveChip: (key: string) => void;
  onClearChips: () => void;
}) {
  return (
    <div
      className={`${hiddenOnMobile ? "hidden lg:flex" : "flex"} pointer-events-none absolute inset-x-[max(0.75rem,env(safe-area-inset-left))] top-3 z-10 flex-col items-start gap-2 lg:right-auto lg:left-3 lg:top-[4.5rem] lg:max-w-md`}
    >
      {connectMode && (
        <div className="floating pointer-events-auto flex w-full items-center gap-3 rounded-2xl border-accent/40 py-1.5 pr-1.5 pl-4 lg:w-auto">
          <p className="min-w-0 flex-1 text-sm text-ink">
            Tap someone to connect with them, or one of your lines to remove it.
          </p>
          <Button variant="solid" size="sm" onClick={onStopConnecting}>
            Done
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="floating pointer-events-auto rounded-2xl border-danger/35 px-4 py-2 text-sm text-danger">
          Couldn&rsquo;t sync: {error}
        </p>
      )}
      {loading && (
        <p className="floating rounded-full px-4 py-2 text-sm text-ink-2">Loading the map…</p>
      )}

      {!connectMode && focus && (
        <div className="floating pointer-events-auto flex max-w-full items-center rounded-full py-0.5 pr-0.5 pl-4">
          <span className="min-w-0 truncate text-sm text-ink">
            <span className="font-medium">{focus.name}</span>
            <span className="text-ink-3">
              {" · "}
              {focus.connections} {focus.connections === 1 ? "connection" : "connections"}
            </span>
          </span>
          <button
            type="button"
            onClick={onShowAll}
            className="ml-2 inline-flex h-11 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink lg:h-8"
          >
            Show everyone
          </button>
        </div>
      )}

      {chips.length > 0 && (
        <div aria-label="Active filters" className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => onRemoveChip(chip.key)}
              aria-label={`Remove filter: ${chip.label}`}
              className="floating inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full pr-2.5 pl-3.5 text-[13px] whitespace-nowrap text-ink transition-colors hover:bg-sunken lg:min-h-8"
            >
              {chip.label}
              <CloseIcon size={14} className="text-ink-3" />
            </button>
          ))}
          {chips.length > 1 && (
            <button
              type="button"
              onClick={onClearChips}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full px-2.5 text-[13px] font-medium whitespace-nowrap text-ink-2 hover:text-ink lg:min-h-8"
            >
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}
