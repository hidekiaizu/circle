import type { Person, Relationship } from "@/lib/types";

/** How someone stands in relation to the viewer, as the map draws it. */
export type Tone = "me" | "known" | "other" | "invited";

export function toneFor(person: Person, me: string | null, tie?: Relationship): Tone {
  if (person.id === me) return "me";
  if (!person.claimed) return "invited";
  return tie?.confirmed ? "known" : "other";
}

const TONE: Record<Tone, string> = {
  me: "bg-accent text-on-accent shadow-[0_0_0_3px_var(--color-accent-soft)]",
  known: "bg-accent text-on-accent",
  other: "bg-sunken text-muted",
  invited: "border border-dashed border-accent text-accent-strong",
};

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map((word) => [...word][0]).join("").toUpperCase();
}

/** A person's dot, large enough for their initials. */
export default function Avatar({ name, tone, large = false }: { name: string; tone: Tone; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none ${large ? "size-12 text-base" : "size-9 text-[13px]"} ${TONE[tone]}`}
    >
      {initials(name)}
    </span>
  );
}
