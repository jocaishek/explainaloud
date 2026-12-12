import {
  type ActivityDay,
  activityLevel,
  buildMonth,
  describeDay,
} from "~/lib/month-activity";
import { cn } from "~/lib/utils";
import { ShareMonthButton } from "./share-month-button";

/**
 * This month, one square per day.
 *
 * GitHub's contribution squares, laid out as a calendar: a column per weekday,
 * Sunday first (the same week `streak_week` uses), a row per week. The counting
 * lives in `~/lib/month-activity`, shared with the image the Share button
 * makes, so the card and the picture of it can never disagree.
 *
 * Shades of the ink, not green. Green means "correct" in this product and
 * nothing else (see design.md), and a day you recorded is not a verdict.
 * Today's square carries a ring, the way today's bar is the ink one in the
 * week chart.
 */

const SHADE = [
  "bg-muted text-subtle",
  "bg-accent-solid/25 text-strong",
  "bg-accent-solid/50 text-accent-contrast",
  "bg-accent-solid/75 text-accent-contrast",
  "bg-accent-solid text-accent-contrast",
] as const;

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function ActivityGrid({
  days,
  today,
}: {
  days: ActivityDay[];
  today: string;
}) {
  const month = buildMonth(today, days);

  return (
    <section
      aria-labelledby="month-heading"
      className="rounded-card border border-border bg-card p-6 shadow-rest"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="month-heading" className="font-medium text-lg text-strong">
          {month.name}
        </h2>
        <span className="text-sm text-subtle tabular-nums">
          {month.activeDays} of {month.daysSoFar} days
        </span>
      </div>
      <p className="mt-1 text-sm text-subtle">
        {month.activeDays === 0
          ? "Every day you explain something fills in a square"
          : `${month.total} ${month.total === 1 ? "explanation" : "explanations"} · longest run ${month.longest} ${month.longest === 1 ? "day" : "days"}`}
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
        {month.cells.map((cell, i) =>
          cell ? (
            <span
              key={cell.day}
              title={
                cell.future ? undefined : describeDay(cell.day, cell.sessions)
              }
              className={cn(
                "flex aspect-square items-center justify-center rounded-[6px] font-mono text-[0.65rem] tabular-nums",
                // Days still to come are outlined rather than filled: an empty
                // square says "nothing happened", and nothing has had the
                // chance to.
                cell.future
                  ? "border border-border text-subtle/60"
                  : SHADE[activityLevel(cell.sessions)],
                cell.day === today &&
                  "ring-2 ring-accent-solid ring-offset-2 ring-offset-card",
              )}
            >
              <span aria-hidden>{cell.date}</span>
              {!cell.future && (
                <span className="sr-only">
                  {describeDay(cell.day, cell.sessions)}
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

      <div className="mt-4 flex items-center justify-between gap-3">
        {/* Only once there is something to show off: an empty month shared
            is an empty square of paper. */}
        {month.activeDays > 0 ? (
          <ShareMonthButton month={month.name} />
        ) : (
          <span />
        )}
        <div
          aria-hidden
          className="flex items-center gap-1 text-subtle text-xs"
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
      </div>
    </section>
  );
}
