export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

const SIZES = {
  sm: "h-8 w-8 text-[11px]",
  md: "h-11 w-11 text-sm",
  lg: "h-14 w-14 text-base",
} as const;

/**
 * A person as they appear on the map: a filled dot with their initials once
 * they have joined, a dashed outline while they are only someone's
 * placeholder, and an accent ring when it is the viewer.
 */
export default function Avatar({
  name,
  claimed = true,
  me = false,
  size = "md",
  className = "",
}: {
  name: string;
  claimed?: boolean;
  me?: boolean;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-wide ${SIZES[size]} ${
        claimed
          ? "bg-ink text-paper"
          : "border border-dashed border-line-strong bg-surface text-ink-3"
      } ${me ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""} ${className}`}
    >
      {initials(name)}
    </span>
  );
}
