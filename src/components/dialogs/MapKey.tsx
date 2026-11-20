"use client";

import Modal from "@/components/ui/Modal";
import { CATEGORY_OPTIONS } from "@/lib/types";

/**
 * The map key: what dots and lines mean, and what the closeness levels are.
 * The samples are drawn with the same shapes the canvas uses.
 */
export default function MapKey({ onClose }: { onClose: () => void }) {
  return (
    <Modal eyebrow="Map key" title="How to read the map" onClose={onClose} width="sm:max-w-lg">
      <dl className="mt-1 divide-y divide-line">
        <KeyRow
          sample={<span className="h-5 w-5 rounded-full bg-ink" />}
          term="A filled dot is someone who has joined"
          detail="Dots are all the same size. Their color follows the attribute chosen under Filters."
        />
        <KeyRow
          sample={<span className="h-5 w-5 rounded-full bg-ink ring-2 ring-accent ring-offset-2 ring-offset-surface" />}
          term="The red ring is you"
          detail="The same red marks whoever you have selected."
        />
        <KeyRow
          sample={<span className="h-5 w-5 rounded-full border border-dashed border-pending bg-surface" />}
          term="A dashed dot has not joined yet"
          detail="Someone added them. Only the people connected to them can see them, until they claim their profile from an invite link."
        />
        <KeyRow
          sample={<span className="h-px w-7 bg-ink/50" />}
          term="A solid line: both people say they know each other"
          detail="Lines between other people all look the same. How close two people are is never shown."
        />
        <KeyRow
          sample={<span className="h-px w-7 border-t border-dashed border-pending" />}
          term="A dashed line is waiting for the other person"
          detail="One person has said they know the other. Only those two can see it until it is confirmed."
        />
        <KeyRow
          sample={<span className="h-[3px] w-7 rounded-full bg-ink/60" />}
          term="Thicker lines are your own, closer connections"
          detail="On your own connections, thickness follows the closeness you chose. Only you see this."
        />
      </dl>

      <h3 className="eyebrow mt-6">Closeness levels</h3>
      <p className="mt-1 text-sm leading-relaxed text-ink-2">
        Your own, private answer for each of your connections. The other
        person answers separately and neither of you sees the other&rsquo;s.
      </p>
      <ol className="mt-3 space-y-2.5">
        {CATEGORY_OPTIONS.map((option) => (
          <li key={option.value} className="flex gap-3">
            <span aria-hidden className="w-4 shrink-0 font-display text-lg leading-5 text-ink-3">
              {option.value}
            </span>
            <div>
              <p className="text-sm font-medium text-ink">{option.label}</p>
              <p className="text-sm leading-snug text-ink-2">{option.definition}</p>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

function KeyRow({
  sample,
  term,
  detail,
}: {
  sample: React.ReactNode;
  term: string;
  detail: string;
}) {
  return (
    <div className="flex gap-4 py-3">
      <span aria-hidden className="flex h-6 w-8 shrink-0 items-center justify-center">
        {sample}
      </span>
      <div>
        <dt className="text-sm font-medium text-ink">{term}</dt>
        <dd className="mt-0.5 text-sm leading-snug text-ink-2">{detail}</dd>
      </div>
    </div>
  );
}
