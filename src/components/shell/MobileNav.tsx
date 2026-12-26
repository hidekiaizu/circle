"use client";

import { MapIcon, PlusIcon, SearchIcon, UserIcon } from "@/components/ui/icons";

/**
 * Phone bottom bar: the four things you do on the map. It is the last flex
 * child of the shell, so it never covers the canvas, and it steps aside
 * whenever a sheet is open.
 */
export default function MobileNav({
  hidden,
  canAdd,
  searchOpen,
  onHome,
  onToggleSearch,
  onAdd,
  onMe,
}: {
  hidden: boolean;
  /** False until we know who is signed in. */
  canAdd: boolean;
  searchOpen: boolean;
  onHome: () => void;
  onToggleSearch: () => void;
  onAdd: () => void;
  onMe: () => void;
}) {
  return (
    <nav
      aria-label="Map actions"
      className={`${hidden ? "hidden" : "grid"} shrink-0 grid-cols-4 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden`}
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
      <Tab label="You" onClick={onMe} disabled={!canAdd} icon={<UserIcon />} />
    </nav>
  );
}

function Tab({
  label,
  icon,
  onClick,
  pressed,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  /** For toggles (Search). */
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
        pressed ? "text-ink" : "text-ink-3 hover:text-ink"
      }`}
    >
      <span aria-hidden className="flex h-6 items-center">
        {icon}
      </span>
      {label}
    </button>
  );
}
