"use client";

import { FilterIcon, MapIcon, PlusIcon, SearchIcon, UserIcon } from "@/components/ui/icons";

/**
 * Phone bottom bar: the five things you do on the map. It is the last flex
 * child of the shell, so it never covers the canvas, and it steps aside
 * whenever a sheet is open.
 */
export default function MobileNav({
  hidden,
  canAdd,
  searchOpen,
  filtersOpen,
  filterCount,
  onHome,
  onToggleSearch,
  onAdd,
  onFilters,
  onMe,
}: {
  hidden: boolean;
  /** False until we know who is signed in. */
  canAdd: boolean;
  searchOpen: boolean;
  filtersOpen: boolean;
  filterCount: number;
  onHome: () => void;
  onToggleSearch: () => void;
  onAdd: () => void;
  onFilters: () => void;
  onMe: () => void;
}) {
  return (
    <nav
      aria-label="Map actions"
      className={`${hidden ? "hidden" : "grid"} shrink-0 grid-cols-5 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden`}
    >
      <Tab label="Map" onClick={onHome} icon={<MapIcon />} />
      <Tab label="Search" onClick={onToggleSearch} pressed={searchOpen} icon={<SearchIcon />} />
      <button
        type="button"
        onClick={onAdd}
        disabled={!canAdd}
        aria-label="Add someone you know"
        className="flex min-h-14 items-center justify-center disabled:opacity-40"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-white shadow-lift">
          <PlusIcon size={22} />
        </span>
      </button>
      <Tab
        label="Filters"
        onClick={onFilters}
        expanded={filtersOpen}
        icon={
          <span className="relative">
            <FilterIcon />
            {filterCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-semibold text-paper">
                {filterCount}
              </span>
            )}
          </span>
        }
      />
      <Tab label="You" onClick={onMe} disabled={!canAdd} icon={<UserIcon />} />
    </nav>
  );
}

function Tab({
  label,
  icon,
  onClick,
  pressed,
  expanded,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  /** For toggles (Search). */
  pressed?: boolean;
  /** For buttons that open a sheet (Filters). */
  expanded?: boolean;
  disabled?: boolean;
}) {
  const active = pressed || expanded;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-haspopup={expanded === undefined ? undefined : "dialog"}
      className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
        active ? "text-ink" : "text-ink-3 hover:text-ink"
      }`}
    >
      <span aria-hidden className="flex h-6 items-center">
        {icon}
      </span>
      {label}
    </button>
  );
}
