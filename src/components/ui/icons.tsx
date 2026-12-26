/** Circle's icons: one stroke weight, drawn to sit beside 15px text. */
type IconProps = { className?: string; size?: number };

function Icon({ className = "", size = 20, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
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

export const SearchIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></Icon>
);
export const PlusIcon = (props: IconProps) => (
  <Icon {...props}><path d="M12 5.5v13M5.5 12h13" /></Icon>
);
export const MinusIcon = (props: IconProps) => (
  <Icon {...props}><path d="M5.5 12h13" /></Icon>
);
export const CloseIcon = (props: IconProps) => (
  <Icon {...props}><path d="m6.5 6.5 11 11M17.5 6.5l-11 11" /></Icon>
);
/** Bring everyone into view. */
export const EveryoneIcon = (props: IconProps) => (
  <Icon {...props}><path d="M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4" /></Icon>
);
/** Find me. */
export const LocateIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="1.75" fill="currentColor" stroke="none" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /></Icon>
);
export const LinkIcon = (props: IconProps) => (
  <Icon {...props}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Icon>
);
export const MoreIcon = (props: IconProps) => (
  <Icon {...props}><circle cx="6" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="18" cy="12" r="1" fill="currentColor" /></Icon>
);
