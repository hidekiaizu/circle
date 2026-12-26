"use client";

import { useEffect, useId, useRef, useState, type TouchEvent } from "react";
import { IconButton } from "@/components/ui/Button";
import { CloseIcon } from "@/components/ui/icons";
import { useEscapeToClose } from "@/lib/escape-stack";
import { useKeyboardVisibleArea } from "@/lib/keyboard-viewport";

/** Below Tailwind's `md`, a panel is a sheet at the bottom of the screen. */
const SHEET = "(max-width: 47.98rem)";
export const isSheet = () => window.matchMedia(SHEET).matches;

/** How far a sheet has to be pulled down to close it, in px. */
const CLOSE_AT = 80;
/** What stays free above a sheet when the keyboard leaves it little room, in px. */
const GAP = 8;

/**
 * The one panel beside the map. On phones it is a sheet: one that shares the
 * screen with the map, or with `cover`, one that takes over.
 */
export default function Panel({ title, detail, avatar, subject, cover, onClose, children }: {
  title: string;
  detail?: string;
  avatar?: React.ReactNode;
  /** Who or what it is about. When that changes, it starts from the top again. */
  subject: string;
  /** Tailwind height class of a sheet that covers the map. */
  cover?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  const panel = useRef<HTMLElement>(null);
  useEscapeToClose(onClose);

  // A sheet takes over, so go there. Beside the map, leave the focus where it
  // was (in the search field, say), unless whatever had it is gone.
  useEffect(() => {
    const el = panel.current, focused = document.activeElement;
    if (!el || (el !== focused && el.contains(focused))) return;
    if (isSheet() || focused === document.body) el.focus({ preventScroll: true });
  }, [subject]);

  // Afterwards, go back to what opened it. Not to a field on a phone, though:
  // that would bring its keyboard up.
  const [opener] = useState(() => document.activeElement);
  useEffect(() => () => {
    if (document.activeElement !== document.body || !(opener instanceof HTMLElement)) return;
    if (!(isSheet() && opener instanceof HTMLInputElement)) opener.focus({ preventScroll: true });
  }, [opener]);

  // A keyboard on the screen covers the bottom of the page. The sheet goes on
  // behind it, with everything in it above.
  const visible = useKeyboardVisibleArea(SHEET);

  // A sheet follows the finger that pulls it down by its title.
  const pull = useRef({ from: 0, by: 0 });
  const pullTo = (by: number) => {
    pull.current.by = by;
    if (panel.current) panel.current.style.translate = by ? `0 ${by}px` : "";
  };
  const handle = {
    onTouchStart(event: TouchEvent) {
      pull.current = { from: event.touches[0].clientY, by: 0 };
    },
    onTouchMove(event: TouchEvent) {
      if (isSheet()) pullTo(Math.max(0, event.touches[0].clientY - pull.current.from));
    },
    onTouchEnd() {
      const { by } = pull.current;
      if (by > CLOSE_AT) return onClose();
      pullTo(0);
      if (by) panel.current?.animate([{ translate: `0 ${by}px` }, { translate: "0" }], { duration: 180, easing: "ease-out" });
    },
    onTouchCancel() { pullTo(0); },
  };

  return (
    <>
      {cover && <div aria-hidden onClick={onClose} className="pointer-events-auto absolute inset-0 z-40 animate-fade-in bg-scrim md:hidden" />}
      <section
        ref={panel}
        role="dialog"
        aria-labelledby={id}
        tabIndex={-1}
        style={visible ? { position: "fixed", inset: `${visible.top + GAP}px 0 0`, margin: 0, height: "auto", maxHeight: "none", paddingBottom: visible.bottom } : undefined}
        // Safari colors its toolbar like whatever is fixed or stuck to the bottom
        // of the page, so both kinds of sheet are, and nothing behind them is.
        className={`floating pointer-events-auto z-40 flex flex-col outline-none max-md:animate-sheet-in max-md:rounded-t-3xl md:z-auto md:max-h-full md:w-88 md:shrink-0 md:animate-panel-in md:self-start md:rounded-3xl ${
          cover ? `max-md:fixed max-md:inset-x-0 max-md:bottom-0 ${cover}` : "max-md:sticky max-md:bottom-0 max-md:-mx-(--edge-x) max-md:-mb-(--edge-b) max-md:max-h-[68dvh]"}`}
      >
        <header {...handle} className="shrink-0 max-md:touch-none">
          <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-line md:hidden" />
          <div className="flex items-start gap-3 py-3 pr-2.5 pl-5">
            {avatar}
            <div className="min-w-0 flex-1 self-center">
              <h2 id={id} className="text-lg leading-tight font-semibold">{title}</h2>
              {detail && <p className="mt-0.5 text-sm text-muted">{detail}</p>}
            </div>
            <IconButton aria-label="Close" onClick={onClose}><CloseIcon /></IconButton>
          </div>
        </header>
        <div key={subject} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </section>
    </>
  );
}
