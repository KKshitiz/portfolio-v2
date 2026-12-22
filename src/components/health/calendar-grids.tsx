import type { Day } from "@/lib/health/schema";
import { readinessBand, type HeatCell, type ReadinessBand } from "@/lib/health/stats";
import { formatDay, formatMonth } from "@/lib/health/format";

const HEAT_COLORS = ["var(--heat-0)", "var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"];
const HEAT_LABELS = ["Rest", "Light", "Moderate", "Hard", "All out"];

/** Training load per day for the past year, contributions-graph style. */
export function TrainingHeatmap({ weeks }: { weeks: HeatCell[][] }) {
  // Month label above the first week that starts in that month. A label needs
  // about three columns; when two land closer than that (a partial first
  // month), the earlier one is dropped.
  const monthLabels: string[] = [];
  let lastLabel = -Infinity;
  weeks.forEach((week, i) => {
    const month = week[0].date.slice(0, 7);
    const prev = i > 0 ? weeks[i - 1][0].date.slice(0, 7) : null;
    monthLabels.push("");
    if (month === prev) return;
    if (i - lastLabel < 3) monthLabels[lastLabel] = "";
    monthLabels[i] = formatMonth(month);
    lastLabel = i;
  });

  return (
    <figure className="m-0">
      {/* Scrolls sideways on phones; rtl makes it open on the latest months. */}
      <div className="overflow-x-auto pb-1 [direction:rtl]">
      <div className="flex min-w-[540px] gap-1.5 [direction:ltr]">
        <div className="grid shrink-0 grid-rows-[auto_repeat(7,1fr)] gap-[2px] pr-1 text-[10px] leading-none text-subtle">
          <span className="h-3" />
          {["Mon", "", "Wed", "", "Fri", "", ""].map((d, i) => (
            <span key={i} className="flex items-center">{d}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-[2px] grid h-3 gap-[2px] overflow-hidden text-[10px] leading-none text-subtle" style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}>
            {monthLabels.map((label, i) => (
              <span key={i} className="overflow-visible whitespace-nowrap">{label}</span>
            ))}
          </div>
          <div
            className="grid grid-flow-col gap-[2px]"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)`, gridTemplateRows: "repeat(7, auto)" }}
            role="img"
            aria-label="Training load per day over the past year"
          >
            {weeks.flat().map((cell) =>
              cell.future ? (
                <span key={cell.date} className="aspect-square" />
              ) : (
                <span
                  key={cell.date}
                  className="chart-mark aspect-square rounded-[2px]"
                  data-date={cell.date}
                  style={{ background: HEAT_COLORS[cell.level] }}
                  data-tip={
                    cell.level === 0
                      ? `Rest\n${formatDay(cell.date, true)}`
                      : `Load ${Math.round(cell.load)}\n${HEAT_LABELS[cell.level]}\n${formatDay(cell.date, true)}`
                  }
                />
              )
            )}
          </div>
        </div>
      </div>
      </div>
      <figcaption className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-subtle">
        <span>Rest</span>
        {HEAT_COLORS.map((c, i) => (
          <span key={i} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: c }} title={HEAT_LABELS[i]} />
        ))}
        <span>All out</span>
      </figcaption>
    </figure>
  );
}

export const BAND_COLOR: Record<ReadinessBand, string> = {
  high: "var(--status-good)",
  mid: "var(--status-warning)",
  low: "var(--status-critical)",
};

export const BAND_LABEL: Record<ReadinessBand, string> = {
  high: "High",
  mid: "Medium",
  low: "Low",
};

/** Daily readiness as slim columns (height = score), coloured by band. */
export function ReadinessBars({ days }: { days: Day[] }) {
  const height = 96;
  return (
    <figure className="m-0">
      <div className="relative" style={{ height }}>
        {[33, 67].map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-[var(--chart-grid)]" style={{ bottom: `${t}%` }}>
            <span className="absolute right-0 -top-[1.15rem] text-[11px] tabular-nums text-subtle">{t}</span>
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-0 border-t border-[var(--chart-axis)]" />
        <div className="absolute inset-0 flex items-end gap-px" role="img" aria-label="Daily readiness over the last six months">
          {days.map((day) => {
            const band = day.readiness === null ? null : readinessBand(day.readiness);
            return (
              <div
                key={day.date}
                className="chart-col flex h-full flex-1 items-end"
                data-date={day.date}
                data-value={day.readiness === null ? undefined : `${day.readiness}%`}
                data-tip={band ? `${day.readiness}% readiness\n${BAND_LABEL[band]}\n${formatDay(day.date, true)}` : `No data\n${formatDay(day.date, true)}`}
              >
                {band && (
                  <div
                    className="chart-mark w-full rounded-t-[2px]"
                    style={{ height: `${day.readiness}%`, background: BAND_COLOR[band] }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between text-[11px] text-subtle">
        <span>{formatDay(days[0].date)}</span>
        <span>{formatDay(days[days.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}

export function BandLegend({ counts }: { counts: Record<ReadinessBand, number> }) {
  return (
    <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {(["high", "mid", "low"] as const).map((band) => (
        <div key={band} className="flex items-baseline gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 translate-y-[1px] rounded-sm" style={{ background: BAND_COLOR[band] }} />
          <dd className="tabular-nums text-foreground">{counts[band]}</dd>
          <dt className="text-muted">{BAND_LABEL[band].toLowerCase()} days</dt>
        </div>
      ))}
    </dl>
  );
}
