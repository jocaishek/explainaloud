import { cn } from "~/lib/utils";

/**
 * This month, one square per day.
 *
 * GitHub's contribution squares, laid out as a calendar: a column per weekday,
 * Sunday first (the same week `streak_week` uses), a row per week. Built from
 * `recording_days`, the table the streak is counted from, so the two can never
 * disagree.
 *
 * Shades of the ink, not green. Green means "correct" in this product and
 * nothing else (see design.md), and a day you recorded is not a verdict.
 * Today's square carries a ring, the way today's bar is the ink one in the
 * week chart.
 */

export type ActivityDay = { day: string; sessions: number };

/** `yyyy-mm-dd` for today in `zone`. */
export function todayIn(zone: string): string {
  // en-CA formats as yyyy-mm-dd.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** The first of the month `today` falls in: what the query reads from. */
export function monthStart(today: string): string {
  return `${today.slice(0, 7)}-01`;
}

/** 0 for nothing, then 1–4 by how many explanations that day held. */
function level(sessions: number): 0 | 1 | 2 | 3 | 4 {
  if (sessions <= 0) return 0;
  if (sessions === 1) return 1;
  if (sessions === 2) return 2;
  if (sessions <= 4) return 3;
  return 4;
}

const SHADE = [
  "bg-muted text-subtle",
  "bg-accent-solid/25 text-strong",
  "bg-accent-solid/50 text-accent-contrast",
  "bg-accent-solid/75 text-accent-contrast",
  "bg-accent-solid text-accent-contrast",
] as const;

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function describe(day: string, sessions: number) {
  const when = new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  if (sessions === 0) return `No explanations on ${when}`;
  return `${sessions} ${sessions === 1 ? "explanation" : "explanations"} on ${when}`;
}

export function ActivityGrid({
  days,
  today,
}: {
  days: ActivityDay[];
  today: string;
}) {
  const counts = new Map(days.map((d) => [d.day, d.sessions]));
  const [year, month] = today.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysIn = new Date(Date.UTC(year, month, 0)).getUTCDate();

  type Cell = { day: string; date: number; sessions: number; future: boolean };
  // Blanks before the 1st so it lands under its own weekday.
  const cells: Array<Cell | null> = Array.from(
    { length: first.getUTCDay() },
    () => null,
  );
  for (let date = 1; date <= daysIn; date++) {
    const day = `${today.slice(0, 7)}-${String(date).padStart(2, "0")}`;
    cells.push({
      day,
      date,
      sessions: counts.get(day) ?? 0,
      future: day > today,
    });
  }

  /* The line under the title, counted over the days that have happened.
     Every number is a count of rows that exist; nothing is estimated. */
  const past = cells.filter((c): c is Cell => c !== null && !c.future);
  const active = past.filter((c) => c.sessions > 0);
  const total = active.reduce((sum, c) => sum + c.sessions, 0);
  let longest = 0;
  let run = 0;
  for (const cell of past) {
    run = cell.sessions > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  const name = first.toLocaleDateString("en-GB", {
    month: "long",
    timeZone: "UTC",
  });

  return (
    <section
      aria-labelledby="month-heading"
      className="rounded-card border border-border bg-card p-6 shadow-rest"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="month-heading" className="font-medium text-lg text-strong">
          {name}
        </h2>
        <span className="text-sm text-subtle tabular-nums">
          {active.length} of {past.length} days
        </span>
      </div>
      <p className="mt-1 text-sm text-subtle">
        {active.length === 0
          ? "Every day you explain something fills in a square"
          : `${total} ${total === 1 ? "explanation" : "explanations"} · longest run ${longest} ${longest === 1 ? "day" : "days"}`}
      </p>

      <div className="mt-5 grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((label, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed weekday columns, two share a letter
            key={i}
            aria-hidden
            className="pb-1 text-center font-mono text-[0.65rem] text-subtle"
          >
            {label}
          </span>
        ))}
        {cells.map((cell, i) =>
          cell ? (
            <span
              key={cell.day}
              title={
                cell.future ? undefined : describe(cell.day, cell.sessions)
              }
              className={cn(
                "flex aspect-square items-center justify-center rounded-[6px] font-mono text-[0.65rem] tabular-nums",
                // Days still to come are outlined rather than filled: an empty
                // square says "nothing happened", and nothing has had the
                // chance to.
                cell.future
                  ? "border border-border text-subtle/60"
                  : SHADE[level(cell.sessions)],
                cell.day === today &&
                  "ring-2 ring-accent-solid ring-offset-2 ring-offset-card",
              )}
            >
              <span aria-hidden>{cell.date}</span>
              {!cell.future && (
                <span className="sr-only">
                  {describe(cell.day, cell.sessions)}
                </span>
              )}
            </span>
          ) : (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: padding has no date to key on
              key={`blank-${i}`}
              aria-hidden
            />
          ),
        )}
      </div>

      <div
        aria-hidden
        className="mt-4 flex items-center justify-end gap-1 text-subtle text-xs"
      >
        Less
        {SHADE.map((shade) => (
          <span
            key={shade}
            className={cn("size-3 rounded-[3px]", shade.split(" ")[0])}
          />
        ))}
        More
      </div>
    </section>
  );
}
