"use client";

import { FilterIcon, FitIcon, KeyIcon, LocateIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";

function Control({
  label,
  onClick,
  children,
  className = "",
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex h-11 w-11 items-center justify-center text-ink-2 transition-colors hover:bg-sunken hover:text-ink lg:h-10 lg:w-10 ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * Controls that act on the map itself, anchored to its bottom edge. Desktop
 * gets a vertical control strip. Phone zoom buttons also work with one finger.
 */
export default function MapControls({
  hiddenOnMobile,
  canLocate,
  filtersOpen,
  filterCount,
  onZoom,
  onFit,
  onLocate,
  onFilters,
  onKey,
}: {
  hiddenOnMobile: boolean;
  /** Whether "find me" has someone to find. */
  canLocate: boolean;
  filtersOpen: boolean;
  filterCount: number;
  onZoom: (direction: 1 | -1) => void;
  onFit: () => void;
  onLocate: () => void;
  onFilters: () => void;
  onKey: () => void;
}) {
  return (
    <div
      className={`${hiddenOnMobile ? "hidden lg:flex" : "flex"} pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] bottom-3 z-10 items-end gap-2 lg:right-auto lg:left-3`}
    >
      <div className="floating pointer-events-auto grid grid-cols-2 overflow-hidden rounded-2xl lg:flex lg:flex-col">
        <Control label="Zoom in" onClick={() => onZoom(1)}>
          <PlusIcon size={18} />
        </Control>
        <Control label="Zoom out" onClick={() => onZoom(-1)} className="lg:border-b lg:border-line">
          <MinusIcon size={18} />
        </Control>
        <Control label="Reset view" onClick={onFit}>
          <FitIcon size={18} />
        </Control>
        {canLocate && (
          <Control label="Find me on the map" onClick={onLocate} className="text-accent hover:text-accent-strong">
            <LocateIcon size={18} />
          </Control>
        )}
      </div>

      <div className="floating pointer-events-auto hidden h-10 items-center overflow-hidden rounded-full lg:flex">
        <button
          type="button"
          onClick={onFilters}
          aria-haspopup="dialog"
          aria-expanded={filtersOpen}
          className={`flex h-full items-center gap-2 pr-3.5 pl-4 text-[13px] font-medium transition-colors hover:bg-sunken ${
            filtersOpen || filterCount > 0 ? "text-ink" : "text-ink-2"
          }`}
        >
          <FilterIcon size={16} />
          Filters
          {filterCount > 0 && (
            <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[11px] font-semibold text-paper">
              {filterCount}
            </span>
          )}
        </button>
        <span aria-hidden className="h-4 w-px bg-line" />
        <button
          type="button"
          onClick={onKey}
          aria-haspopup="dialog"
          className="flex h-full items-center gap-2 pr-4 pl-3.5 text-[13px] font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
        >
          <KeyIcon size={16} />
          Map key
        </button>
      </div>
    </div>
  );
}
