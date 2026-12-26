/** A small, fixed piece of map: Circle's signature image outside the app. */
function AtlasMark({ className = "" }: { className?: string }) {
  const people: [number, number, boolean?][] = [
    [60, 150], [128, 96], [150, 190], [214, 138, true], [236, 60], [300, 104],
    [296, 198], [372, 150], [386, 232], [226, 248], [98, 250], [436, 84],
  ];
  const ties: [number, number, boolean?][] = [
    [0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [3, 5], [4, 5], [3, 6], [5, 7],
    [6, 7], [6, 8], [3, 9], [2, 10], [9, 10, true], [7, 11, true], [5, 11],
  ];
  return (
    <svg viewBox="0 0 500 310" fill="none" aria-hidden="true" className={className}>
      {ties.map(([a, b, pending], index) => (
        <line
          key={index}
          x1={people[a][0]} y1={people[a][1]} x2={people[b][0]} y2={people[b][1]}
          stroke="var(--color-ink)" strokeOpacity={pending ? 0.4 : 0.28} strokeWidth={1.25}
          strokeDasharray={pending ? "4 4" : undefined}
        />
      ))}
      {people.map(([x, y, me], index) => (
        <g key={index}>
          {me && <circle cx={x} cy={y} r={14} stroke="var(--color-accent)" strokeWidth={1.75} />}
          <circle cx={x} cy={y} r={me ? 9 : 7} fill="var(--color-ink)" fillOpacity={me ? 1 : 0.82} />
        </g>
      ))}
    </svg>
  );
}

/**
 * The frame around sign-in and invitation: the wordmark and a line about what
 * Circle is on one side, the form on the other. On phones the first side
 * shrinks to one line so the form is what people see.
 */
export default function AuthFrame({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col bg-paper pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:flex-row">
      <section className="flex flex-col justify-between px-6 pt-6 lg:w-[54%] lg:px-14 lg:py-12">
        <p className="font-display text-3xl leading-none text-ink">Circle</p>
        <p className="mt-1.5 text-sm text-ink-2 lg:hidden">A shared map of who knows whom.</p>
        <div className="hidden lg:block">
          <AtlasMark className="w-full max-w-xl" />
          <p className="mt-8 max-w-md font-display text-[2.75rem] leading-[1.1] text-ink">
            A shared map of who knows whom.
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-2">
            Built together by the people on it. Private to invited members.
          </p>
        </div>
        <p className="hidden text-xs text-ink-3 lg:block">Carnegie Mellon</p>
      </section>

      <section className="flex flex-1 items-start justify-center px-6 py-6 lg:items-center lg:border-l lg:border-line lg:bg-surface lg:px-14 lg:py-8">
        <div className="w-full max-w-sm">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-1 font-display text-[2rem] leading-tight text-ink">{title}</h1>
          {children}
        </div>
      </section>
    </main>
  );
}
