"use client";

import { useEffect, useRef } from "react";
import { useEscapeToClose } from "@/lib/escape-stack";
import { useKeyboardVisibleArea } from "@/lib/keyboard-viewport";
import { IconButton } from "@/components/ui/Button";
import { CloseIcon } from "@/components/ui/icons";

interface PanelSheetProps {
  /** id of the element that names the surface (used for aria-labelledby). */
  labelledBy: string;
  /** Title row content; the close button is rendered beside it. */
  title: React.ReactNode;
  onClose: () => void;
  /** Sticky primary actions. Omit for surfaces without a footer. */
  footer?: React.ReactNode;
  children: React.ReactNode;
  /**
   * Below md: `sheet` is a bottom sheet with a drag handle and a light
   * scrim; `full` is a full-screen surface.
   */
  interactiveMap?: boolean;
  mobile?: "sheet" | "full";
  /** Mobile sheet height class, for example `h-[85dvh]` or `max-h-[85dvh]`. */
  mobileHeight?: string;
  /**
   * At md and above every panel is a card floating at the right edge of the
   * map, below the top bar. `card` runs the full height (AppShell reserves
   * room for it); `popover` is only as tall as
   * its content.
   */
  desktop?: "card" | "popover";
  /** Padding classes for the scrollable content region. */
  contentClassName?: string;
  /** Focus the close button on open. Disable when a field uses autoFocus. */
  focusCloseOnOpen?: boolean;
  /**
   * Escape handler when it should differ from closing (for example going
   * back one step). Escape only reaches the topmost open surface.
   */
  onEscape?: () => void;
}

const DESKTOP_PLACEMENT: Record<NonNullable<PanelSheetProps["desktop"]>, string> = {
  card: "md:bottom-3 md:h-auto md:max-h-none",
  popover: "md:bottom-auto md:h-auto md:max-h-[calc(100%-5.25rem)]",
};

/**
 * Shared shell for panels: a viewport-level bottom sheet or full-screen
 * surface on phones, and a floating card beside the map at md. Provides a
 * persistent title row with a close button, exactly one scrollable content
 * region, an optional sticky footer padded for the home indicator,
 * Escape-to-close, and initial focus on the close button.
 */
export default function PanelSheet({
  labelledBy,
  title,
  onClose,
  footer,
  children,
  interactiveMap = false,
  mobile = "sheet",
  mobileHeight = "h-[85dvh]",
  desktop = "card",
  contentClassName = "px-5 py-4",
  focusCloseOnOpen = true,
  onEscape,
}: PanelSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dragStartY = useRef<number | null>(null);

  useEffect(() => {
    // focusCloseOnOpen is fixed per surface, so this runs once on open and
    // later re-renders never steal focus. Only below md, where the surface
    // takes over the viewport; desktop side panels stay non-modal and leave
    // focus where it was (for example in the search box).
    if (!focusCloseOnOpen) return;
    if (window.matchMedia("(min-width: 48rem)").matches) return;
    closeRef.current?.focus({ preventScroll: true });
  }, [focusCloseOnOpen]);

  useEscapeToClose(onEscape ?? onClose);

  // While an on-screen keyboard is open below md, size the surface to the
  // visible area so the focused field and the sticky footer stay reachable.
  const keyboardArea = useKeyboardVisibleArea("(max-width: 47.98rem)");
  const keyboardStyle: React.CSSProperties | undefined = keyboardArea
    ? { top: keyboardArea.top, bottom: keyboardArea.bottom, height: "auto", maxHeight: "none" }
    : undefined;

  const isSheet = mobile === "sheet";
  const mobilePlacement = isSheet
    ? `inset-x-0 bottom-0 ${mobileHeight} rounded-t-3xl border-t border-line shadow-float`
    : "inset-0 pt-[env(safe-area-inset-top)] md:pt-0";

  // A downward swipe on the handle/title area dismisses a mobile sheet.
  const dragHandlers = isSheet
    ? {
        onTouchStart: (e: React.TouchEvent) => {
          dragStartY.current = e.touches[0]?.clientY ?? null;
        },
        onTouchEnd: (e: React.TouchEvent) => {
          const start = dragStartY.current;
          dragStartY.current = null;
          const end = e.changedTouches[0]?.clientY;
          if (start != null && end != null && end - start > 80) onClose();
        },
      }
    : {};

  return (
    <>
      {isSheet && !interactiveMap && (
        <div
          aria-hidden
          onClick={onClose}
          className="pointer-events-auto fixed inset-0 z-40 animate-fade-in bg-ink/25 md:hidden"
        />
      )}
      <div
        role="dialog"
        aria-labelledby={labelledBy}
        style={keyboardStyle}
        className={`pointer-events-auto fixed z-40 flex w-full animate-sheet-in flex-col bg-surface md:absolute md:inset-auto md:top-[4.5rem] md:right-3 md:z-20 md:w-[24rem] md:animate-panel-in md:rounded-2xl md:border md:border-line md:pt-0 md:shadow-float ${mobilePlacement} ${DESKTOP_PLACEMENT[desktop]}`}
      >
        <div className="shrink-0 border-b border-line" {...dragHandlers}>
          {isSheet && (
            <div className="flex justify-center pt-2 md:hidden" aria-hidden>
              <span className="h-1 w-9 rounded-full bg-line-strong" />
            </div>
          )}
          <div className="flex items-start justify-between gap-2 py-3 pr-2 pl-5">
            <div className="min-w-0 flex-1 pt-1">{title}</div>
            <IconButton ref={closeRef} onClick={onClose} aria-label="Close panel">
              <CloseIcon />
            </IconButton>
          </div>
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${contentClassName}`}
        >
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 border-t border-line px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
            {footer}
          </div>
        ) : (
          <div className="h-[env(safe-area-inset-bottom)] shrink-0 md:hidden" />
        )}
      </div>
    </>
  );
}
