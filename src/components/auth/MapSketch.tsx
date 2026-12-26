/** Where everyone stands, in percent of the picture. You come first. */
const PEOPLE: [x: number, y: number, name?: string][] = [
  [48, 52], [30, 36, "Leo"], [62, 30, "Inés"], [70, 62, "Sam"], [40, 73, "Noor"],
  [14, 56], [12, 22], [44, 12], [82, 14], [90, 42], [88, 80], [56, 88], [14, 90],
];
const YOURS: [to: number, width: number][] = [[1, 5], [2, 3], [3, 2], [4, 1]];
const OTHERS = [
  [1, 2], [1, 5], [1, 6], [5, 6], [6, 7], [2, 7], [2, 8], [8, 9], [3, 9], [3, 10], [9, 10], [3, 11], [10, 11], [4, 11], [4, 12], [5, 12], [5, 4],
];

/**
 * A small piece of a map. For someone who has been invited, it shows what is
 * about to happen: one dashed line, from the person who invited them. Where
 * there is too little height for it, it isn't drawn at all.
 */
export default function MapSketch({ invitedBy }: { invitedBy?: string }) {
  const line = (a: number, b: number) => ({
    x1: PEOPLE[a][0], y1: PEOPLE[a][1], x2: PEOPLE[b][0], y2: PEOPLE[b][1], vectorEffect: "non-scaling-stroke",
  });
  return (
    // The height is all of the space there is, or nothing if that is under 7rem.
    <div aria-hidden className="absolute inset-x-0 top-0 h-[clamp(0px,(100%-7rem)*999,100%)] overflow-hidden">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <g stroke="var(--color-ink)" strokeOpacity="0.18">
          {OTHERS.map(([a, b]) => <line key={`${a}-${b}`} {...line(a, b)} />)}
        </g>
        <g stroke="var(--color-accent)">
          {invitedBy
            ? <line {...line(0, 1)} strokeWidth="1.5" strokeDasharray="5 4" />
            : YOURS.map(([to, width]) => <line key={to} {...line(0, to)} strokeWidth={width} />)}
        </g>
      </svg>
      {PEOPLE.map(([x, y, name], index) => {
        const you = index === 0;
        const label = you ? "You" : invitedBy ? index === 1 && invitedBy : name;
        const yours = you || (!invitedBy && !!name);
        return (
          <span key={index} className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>
            <span
              className={`absolute -translate-1/2 rounded-full border-2 border-map ${you ? "size-6 shadow-[0_0_0_4px_rgb(from_var(--color-accent)_r_g_b/0.2)]" : "size-4.5"} ${yours ? "bg-accent" : "bg-dot"}`}
            />
            {label && (
              <span className={`absolute top-3.5 max-w-24 lg:max-w-40 -translate-x-1/2 truncate text-[13px] font-semibold [text-shadow:0_0_3px_var(--color-map),0_0_3px_var(--color-map),0_0_3px_var(--color-map)] ${you ? "text-accent-strong" : ""}`}>
                {label}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
