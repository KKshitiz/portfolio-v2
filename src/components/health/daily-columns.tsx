import { formatDay } from "@/lib/health/format";
import { EmptyChart } from "./line-chart";

export interface ColumnPoint {
  date: string;
  value: number | null;
}

/**
 * One column per day from zero, with an optional dashed goal line and a
 * dashed average. Columns carry data-date, so hovering links them to the
 * other daily charts on the page.
 */
export function DailyColumns({
  points,
  format,
  label,
  goal,
  goalLabel,
  ticks,
  height = 140,
  /** Leave the last day out of the average (a running total, like today's steps). */
  partialLast = false,
}: {
  points: ColumnPoint[];
  format: (v: number) => string;
  label: string;
  goal?: number;
  goalLabel?: string;
  ticks: number[];
  height?: number;
  partialLast?: boolean;
}) {
  const present = points.filter((p): p is { date: string; value: number } => p.value !== null);
  if (present.length === 0) return <EmptyChart height={height} />;

  const full = partialLast ? present.slice(0, -1) : present;
  const avg = full.length ? full.reduce((s, p) => s + p.value, 0) / full.length : null;
  const max = Math.max(...ticks, goal ?? 0, ...present.map((p) => p.value)) * 1.05;
  const pct = (v: number) => (Math.min(v, max) / max) * 100;
  const last = points.at(-1)?.date;

  return (
    <figure className="m-0">
      <div className="relative" style={{ height }}>
        {[0, ...ticks].map((t) => (
          <div
            key={t}
            className={`absolute inset-x-0 border-t ${t === 0 ? "border-[var(--chart-axis)]" : "border-[var(--chart-grid)]"}`}
            style={{ bottom: `${pct(t)}%` }}
          >
            {t > 0 && <span className="absolute left-0 -top-[1.15rem] text-[11px] text-subtle">{format(t)}</span>}
          </div>
        ))}
        {goal !== undefined && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-muted/70"
            style={{ bottom: `${pct(goal)}%` }}
          >
            {goalLabel && <span className="absolute right-0 -top-[1.2rem] text-[11px] text-muted">{goalLabel}</span>}
          </div>
        )}
        {avg !== null && (
          <div
            className="pointer-events-none absolute left-10 right-0 z-10 border-t-[1.5px] border-dotted border-[var(--series-1)]"
            style={{ bottom: `${pct(avg)}%` }}
          />
        )}
        <div className="absolute inset-0 flex items-end gap-[2px] pl-10" role="img" aria-label={label}>
          {points.map((p) => {
            const partial = partialLast && p.date === last;
            return (
              <div
                key={p.date}
                className="chart-col flex h-full flex-1 items-end justify-center"
                data-date={p.date}
                data-value={p.value === null ? undefined : format(p.value)}
                data-tip={
                  p.value === null
                    ? `No data\n${formatDay(p.date, true)}`
                    : `${format(p.value)}${partial ? " so far" : ""}\n${formatDay(p.date, true)}`
                }
              >
                {p.value !== null && (
                  <div
                    className="chart-mark w-full max-w-[14px] rounded-t bg-[var(--series-1)]"
                    style={{ height: `${pct(p.value)}%`, opacity: partial ? 0.45 : 1 }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between pl-10 text-[11px] text-subtle">
        <span>{formatDay(points[0].date)}</span>
        <span>{formatDay(points[points.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}
