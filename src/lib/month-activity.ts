/**
 * One month of recording days, as a calendar.
 *
 * Shared by the home dashboard's month card and the image it shares, so the
 * two can never count a month differently. Built from `recording_days`, the
 * table the streak is counted from.
 */

export type ActivityDay = { day: string; sessions: number };

export type MonthCell = {
  day: string;
  date: number;
  sessions: number;
  /** After today: not missed, just not here yet. */
  future: boolean;
};

export type MonthActivity = {
  /** "December". */
  name: string;
  /** Sunday-first calendar order, with `null` padding before the 1st. */
  cells: Array<MonthCell | null>;
  /** Days so far this month, today included. */
  daysSoFar: number;
  /** Days with at least one explanation. */
  activeDays: number;
  /** Explanations this month. */
  total: number;
  /** Longest run of consecutive recorded days this month. */
  longest: number;
};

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
export function activityLevel(sessions: number): 0 | 1 | 2 | 3 | 4 {
  if (sessions <= 0) return 0;
  if (sessions === 1) return 1;
  if (sessions === 2) return 2;
  if (sessions <= 4) return 3;
  return 4;
}

export function buildMonth(today: string, days: ActivityDay[]): MonthActivity {
  const counts = new Map(days.map((d) => [d.day, d.sessions]));
  const [year, month] = today.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysIn = new Date(Date.UTC(year, month, 0)).getUTCDate();

  // Blanks before the 1st so it lands under its own weekday.
  const cells: Array<MonthCell | null> = Array.from(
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

  // Every number is a count of rows that exist; nothing is estimated.
  const past = cells.filter((c): c is MonthCell => c !== null && !c.future);
  const active = past.filter((c) => c.sessions > 0);
  let longest = 0;
  let run = 0;
  for (const cell of past) {
    run = cell.sessions > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  return {
    name: first.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }),
    cells,
    daysSoFar: past.length,
    activeDays: active.length,
    total: active.reduce((sum, c) => sum + c.sessions, 0),
    longest,
  };
}

/** "3 explanations on Thursday 11 December". */
export function describeDay(day: string, sessions: number) {
  const when = new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  if (sessions === 0) return `No explanations on ${when}`;
  return `${sessions} ${sessions === 1 ? "explanation" : "explanations"} on ${when}`;
}
