import { ImageResponse } from "next/og";
import { activityLevel, type MonthActivity } from "~/lib/month-activity";

/**
 * The month card, drawn as a 1080×1350 picture.
 *
 * The typeface is Geist because it is `next/og`'s built-in face; nothing to
 * load. Colours are written out because an image has no stylesheet; they are
 * the `:root` tokens in globals.css and must follow them if those change.
 */

const W = 1080;
const H = 1350;

const PAPER = "#f6f1e9";
const CARD = "#fdfbf7";
const INK = "#2b2018";
const MUTED = "#6e6255";
const HAIR = "rgba(43,32,24,0.10)";

/** The ink at the card's four shades, over the card: no alpha in an image. */
const SHADES = [
  "#ece4d7",
  "rgba(43,32,24,0.25)",
  "rgba(43,32,24,0.50)",
  "rgba(43,32,24,0.75)",
  INK,
];

const MARK = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#2b2018"/><g transform="translate(32 32) scale(0.82) translate(-30 -34.05)"><path d="M 19.1 13.9 L 33.9 20.6 Q 38 22.5 33.9 24.4 L 19.1 31.1 Q 15 33 15 28.5 L 15 16.5 Q 15 12 19.1 13.9 Z" fill="#f6f1e9"/><path d="M 17.5 39.5 A 18 18 0 0 0 42.5 50.5" fill="none" stroke="#f6f1e9" stroke-width="5" stroke-linecap="round"/></g></svg>',
)}`;

export function monthImage({
  month,
  today,
  username,
}: {
  month: MonthActivity;
  today: string;
  /** Shown as @handle when set. Never the person's name. */
  username: string | null;
}) {
  const rows: Array<typeof month.cells> = [];
  for (let i = 0; i < month.cells.length; i += 7) {
    const row = month.cells.slice(i, i + 7);
    while (row.length < 7) row.push(null);
    rows.push(row);
  }

  // Six rows of a month fit; five leave room, so the squares grow to fill it.
  const cell = rows.length > 5 ? 104 : 120;
  const gap = 14;

  return new ImageResponse(
    <div
      style={{
        width: W,
        height: H,
        display: "flex",
        flexDirection: "column",
        background: PAPER,
        color: INK,
        padding: "72px 80px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {/* biome-ignore lint/performance/noImgElement: next/og renders plain img */}
        <img src={MARK} width={48} height={48} alt="" />
        <span style={{ fontSize: 36, letterSpacing: "-0.03em" }}>
          explainaloud
        </span>
      </div>

      <div
        style={{
          marginTop: 56,
          display: "flex",
          flexDirection: "column",
          background: CARD,
          borderRadius: 40,
          border: `2px solid ${HAIR}`,
          padding: "48px 52px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontSize: 76, letterSpacing: "-0.035em" }}>
            {month.name}
          </span>
          <span style={{ fontSize: 32, color: MUTED }}>
            {month.activeDays} of {month.daysSoFar} days
          </span>
        </div>

        <div
          style={{
            marginTop: 36,
            display: "flex",
            flexDirection: "column",
            gap,
          }}
        >
          {rows.map((row, r) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: calendar rows are positional
              key={r}
              style={{ display: "flex", gap }}
            >
              {row.map((c, i) => (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: calendar cells are positional
                  key={i}
                  style={{
                    width: cell,
                    height: cell,
                    borderRadius: 20,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 26,
                    ...(c === null
                      ? {}
                      : c.future
                        ? { border: `2px solid ${HAIR}`, color: HAIR }
                        : {
                            background: SHADES[activityLevel(c.sessions)],
                            color:
                              activityLevel(c.sessions) >= 2 ? CARD : MUTED,
                          }),
                    ...(c?.day === today
                      ? { boxShadow: `0 0 0 4px ${CARD}, 0 0 0 8px ${INK}` }
                      : {}),
                  }}
                >
                  {c ? String(c.date) : ""}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          marginTop: "auto",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 44, letterSpacing: "-0.03em" }}>
            {month.total} {month.total === 1 ? "explanation" : "explanations"}
          </span>
          <span style={{ fontSize: 30, color: MUTED }}>
            Longest run {month.longest} {month.longest === 1 ? "day" : "days"}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 6,
            fontSize: 28,
            color: MUTED,
          }}
        >
          {username && <span>@{username}</span>}
          <span>explainaloud.com</span>
        </div>
      </div>
    </div>,
    { width: W, height: H },
  );
}
