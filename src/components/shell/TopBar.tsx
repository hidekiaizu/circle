"use client";

import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Menu, { MenuItem } from "@/components/ui/Menu";
import { PlusIcon } from "@/components/ui/icons";
import type { Person } from "@/lib/types";
import SearchBox from "./SearchBox";

export interface TopBarProps {
  people: Person[];
  me: Person | null;
  /** Shown beside the wordmark, e.g. "24 people · 31 connections". */
  summary: string;
  /** Connections other people reported that are waiting on me. */
  requestCount: number;
  addOpen: boolean;
  connectMode: boolean;
  /** Phone search row, toggled from the bottom bar. */
  searchOpen: boolean;
  /** Below lg, the bar steps aside while a sheet covers the screen. */
  hiddenOnMobile: boolean;
  onPickPerson: (id: string) => void;
  onCloseSearch: () => void;
  onAdd: () => void;
  onOpenMe: () => void;
  onToggleConnectMode: () => void;
  onShowKey: () => void;
  onShowWelcome: () => void;
  onSignOut: () => void;
}

/**
 * The top of the map. On desktop it is three separate floating pieces
 * (identity, search, actions) so the map shows through between them; on
 * phones it is a slim bar with the wordmark and the account menu.
 */
export default function TopBar({
  people,
  me,
  summary,
  requestCount,
  addOpen,
  connectMode,
  searchOpen,
  hiddenOnMobile,
  onPickPerson,
  onCloseSearch,
  onAdd,
  onOpenMe,
  onToggleConnectMode,
  onShowKey,
  onShowWelcome,
  onSignOut,
}: TopBarProps) {
  const requests = requestCount > 0 && (
    <button
      type="button"
      onClick={onOpenMe}
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-pending-soft px-3.5 text-sm font-medium text-pending transition-colors hover:bg-pending-soft/70 lg:min-h-9"
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-pending" />
      {requestCount} {requestCount === 1 ? "request" : "requests"}
    </button>
  );

  const account = me && (
    <Menu
      label={requestCount ? `Your account, ${requestCount} pending ${requestCount === 1 ? "request" : "requests"}` : "Your account"}
      trigger={
        <span className="relative">
          <Avatar name={me.name} me size="sm" />
          {requestCount > 0 && <span aria-label={`${requestCount} pending requests`} className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-paper bg-pending lg:hidden" />}
        </span>
      }
      triggerClassName="inline-flex h-11 w-11 items-center justify-center rounded-full transition-opacity hover:opacity-80"
    >
      {(close) => (
        <>
          <div className="px-3 pt-2 pb-2">
            <p className="truncate font-display text-xl leading-tight text-ink">{me.name}</p>
            <p className="text-xs text-ink-3">Signed in</p>
          </div>
          <div className="my-1 h-px bg-line" />
          <MenuItem onClick={() => { close(); onOpenMe(); }}>
            {requestCount ? `Your connections · ${requestCount} pending` : "Your profile and connections"}
          </MenuItem>
          <MenuItem onClick={() => { close(); onToggleConnectMode(); }}>
            {connectMode ? "Stop connecting on the map" : "Connect by tapping the map"}
          </MenuItem>
          <MenuItem onClick={() => { close(); onShowKey(); }}>How to read the map</MenuItem>
          <MenuItem onClick={() => { close(); onShowWelcome(); }}>Show the introduction</MenuItem>
          <div className="my-1 h-px bg-line" />
          <MenuItem onClick={() => { close(); onSignOut(); }}>Sign out</MenuItem>
        </>
      )}
    </Menu>
  );

  return (
    <header
      className={`${hiddenOnMobile ? "hidden lg:block" : "block"} relative z-30 shrink-0 border-b border-line bg-paper pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] lg:pointer-events-none lg:absolute lg:inset-x-0 lg:top-0 lg:border-0 lg:bg-transparent lg:p-3`}
    >
      <div className="flex h-14 items-center justify-between gap-3 pr-1.5 pl-4 lg:h-11 lg:p-0">
        {/* Identity */}
        <div className="flex min-w-0 items-baseline gap-3 lg:floating lg:pointer-events-auto lg:h-11 lg:items-center lg:rounded-full lg:pr-5 lg:pl-5">
          <h1 className="font-display text-[1.7rem] leading-none text-ink">Circle</h1>
          <span aria-hidden className="hidden h-4 w-px bg-line lg:block" />
          <span className="truncate text-[13px] text-ink-3" suppressHydrationWarning>
            {summary}
          </span>
        </div>

        {/* Search (desktop) */}
        <div className="pointer-events-auto hidden w-80 lg:block xl:w-96">
          <SearchBox people={people} onPick={onPickPerson} hideLabel />
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5 lg:pointer-events-auto lg:gap-2">
          <div className="hidden items-center gap-2 lg:flex">
            {requests}
            {me && (
              <Button
                variant="primary"
                onClick={onAdd}
                aria-haspopup="dialog"
                aria-expanded={addOpen}
                className="shadow-lift lg:min-h-11 lg:pr-5 lg:pl-4"
              >
                <PlusIcon size={18} />
                Add someone
              </Button>
            )}
          </div>
          <div className="lg:floating lg:rounded-full">{account}</div>
        </div>
      </div>

      {searchOpen && (
        <div className="px-3 pb-3 lg:hidden">
          <SearchBox people={people} onPick={onPickPerson} onDismiss={onCloseSearch} autoFocus hideLabel />
        </div>
      )}
    </header>
  );
}
