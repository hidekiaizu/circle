"use client";

import Button from "@/components/ui/Button";

/** What the map has to say about itself, in the top left corner under the top bar. */
export default function MapOverlays({
  hiddenOnMobile,
  error,
  loading,
  onRetry,
}: {
  hiddenOnMobile: boolean;
  error: string | null;
  loading: boolean;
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
    </div>
  );
}
