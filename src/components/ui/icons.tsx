/**
 * Circle's icon set: 20px, 1.6px round strokes, drawn to sit beside 14px text.
 * One file so every glyph shares the same weight and optical size.
 */
type IconProps = { className?: string; size?: number };

function Svg({ className, size = 20, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

/** You in the middle, with the people you know around you. */
export const CircleMark = ({ className = "", size = 24 }: IconProps) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
    <circle cx="12" cy="12" r="8.5" fill="none" stroke="var(--color-ink)" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="3.75" fill="var(--color-accent)" />
    <g fill="var(--color-ink)" stroke="var(--color-surface)" strokeWidth="1.5">
      <circle cx="18" cy="6" r="3.25" />
      <circle cx="3.8" cy="9.8" r="3.25" />
      <circle cx="14.2" cy="20.2" r="3.25" />
    </g>
  </svg>
);

export const SearchIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></Svg>
);
export const PlusIcon = (p: IconProps) => (
  <Svg {...p}><path d="M12 5.5v13M5.5 12h13" /></Svg>
);
export const MinusIcon = (p: IconProps) => (
  <Svg {...p}><path d="M5.5 12h13" /></Svg>
);
export const CloseIcon = (p: IconProps) => (
  <Svg {...p}><path d="m6.5 6.5 11 11M17.5 6.5l-11 11" /></Svg>
);
/** Frame the whole map. */
export const FitIcon = (p: IconProps) => (
  <Svg {...p}><path d="M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4" /></Svg>
);
/** Find me: a pin-style target. */
export const LocateIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /></Svg>
);
export const MapIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="7" cy="8" r="2.2" /><circle cx="17" cy="7" r="2.2" /><circle cx="13" cy="17" r="2.2" /><path d="m9 8.4 5.9-.9M8.2 9.9l3.6 5.3M16 9l-2 6" /></Svg>
);
export const UserIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 19.5c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8" /></Svg>
);
export const BackIcon = (p: IconProps) => (
  <Svg {...p}><path d="M19 12H5.5M11 6l-6 6 6 6" /></Svg>
);
export const ChevronDownIcon = (p: IconProps) => (
  <Svg {...p}><path d="m7 10 5 5 5-5" /></Svg>
);
export const LinkIcon = (p: IconProps) => (
  <Svg {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Svg>
);
export const MoreIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="6" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="18" cy="12" r="1" fill="currentColor" /></Svg>
);
