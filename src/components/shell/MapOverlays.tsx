"use client";

import Button from "@/components/ui/Button";

/**
 * Everything that reports on the map's current state, stacked in the top
 * left corner under the top bar: a mode banner, sync problems, and the person
 * the map is narrowed to.
 */
export default function MapOverlays({
  hiddenOnMobile,
  connectMode,
  onStopConnecting,
  error,
  loading,
  focus,
  onShowAll,
}: {
  hiddenOnMobile: boolean;
  connectMode: boolean;
  onStopConnecting: () => void;
  error: string | null;
  loading: boolean;
  /** The person whose neighborhood is showing, with how many connections. */
  focus: { name: string; connections: number } | null;
  onShowAll: () => void;
}) {
  return (
    <div
      className={`${hiddenOnMobile ? "hidden lg:flex" : "flex"} pointer-events-none absolute inset-x-[max(0.75rem,env(safe-area-inset-left))] top-3 z-10 flex-col items-start gap-2 lg:right-auto lg:left-3 lg:top-[4.5rem] lg:max-w-md`}
    >
      {connectMode && (
        <div className="floating pointer-events-auto flex w-full items-center gap-3 rounded-2xl border-accent/40 py-1.5 pr-1.5 pl-4 lg:w-auto">
          <p className="min-w-0 flex-1 text-sm text-ink">
            Tap someone to review your connection.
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
    </div>
  );
}
