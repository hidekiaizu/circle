import type { Person, Relationship } from "@/lib/types";
import Avatar, { toneFor } from "./Avatar";

/** Someone in a list: their dot, their name, and at most one more thing about them. */
export default function PersonLabel({ person, me, tie, detail }: {
  person: Person;
  me: string | null;
  /** My connection with them, if there is one. */
  tie?: Relationship;
  detail?: string | null;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <Avatar name={person.name} tone={toneFor(person, me, tie)} />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-medium text-ink">{person.id === me ? "You" : person.name}</span>
        {detail && <span className="block truncate text-[13px] text-muted">{detail}</span>}
      </span>
    </span>
  );
}
