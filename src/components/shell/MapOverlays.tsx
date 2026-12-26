"use client";

import Button from "@/components/ui/Button";

/**
 * Everything that reports on the map's current state, stacked in the top
 * left corner under the top bar: sync problems, and the person the map is
 * narrowed to.
 */
export default function MapOverlays({
  hiddenOnMobile,
  error,
  loading,
  focus,
  onShowAll,
  onRetry,
}: {
  hiddenOnMobile: boolean;
  error: string | null;
  loading: boolean;
  /** The person whose neighborhood is showing, with how many connections. */
  focus: { name: string; connections: number } | null;
  onShowAll: () => void;
  onRetry: () => void;
}) {
  return (
    <div
      className={`${hiddenOnMobile ? "hidden lg:flex" : "flex"} pointer-events-none absolute inset-x-[max(0.75rem,env(safe-area-inset-left))] top-3 z-10 flex-col items-start gap-2 lg:right-auto lg:left-3 lg:top-[4.5rem] lg:max-w-md`}
    >
      {error && (
        <div role="alert" className="floating pointer-events-auto flex items-center gap-1 rounded-full py-1 pr-1 pl-5 text-[15px]">
          {error}
          <Button variant="ghost" onClick={onRetry}>Try again</Button>
        </div>
      )}
      {loading && (
        <p className="floating rounded-full px-4 py-2 text-sm text-ink-2">Loading the map…</p>
      )}

      {focus && (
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
