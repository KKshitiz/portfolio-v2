import type { Day } from "@/lib/health/schema";
import { minutesAfter6pm, type SleepSummary } from "@/lib/health/stats";
import { formatClock, formatDay, formatDuration } from "@/lib/health/format";
import { EmptyChart } from "./line-chart";

const AXIS_START = 2 * 60; // 8 PM, in minutes after 6 PM
const AXIS_SPAN = 14 * 60; // 8 PM → 10 AM

/**
 * One bar per night from bedtime to wake-up, on a 6 PM (top) to 12 PM
 * (bottom) clock axis, with dashed reference lines at the averages.
 */
export function BedtimeChart({ days, summary }: { days: Day[]; summary: SleepSummary }) {
  const height = 200;
  const pct = (minutes: number) => ((minutes - AXIS_START) / AXIS_SPAN) * 100;
  const gridHours = [4, 6, 9, 12, 15]; // 10 PM, 12 AM, 3 AM, 6 AM, 9 AM

  return (
    <figure className="m-0">
      <div className="relative" style={{ height }}>
        {gridHours.map((h) => (
          <div
            key={h}
            className="absolute inset-x-0 border-t border-[var(--chart-grid)]"
            style={{ top: `${pct(h * 60)}%` }}
          >
            <span className="absolute left-0 -top-2 text-[11px] leading-none text-subtle">
              {formatClock(h * 60).replace(":00", "")}
            </span>
          </div>
        ))}

        <ReferenceLine top={pct(summary.avgBed)} />
        <ReferenceLine top={pct(summary.avgWake)} />

        <div className="absolute inset-0 flex pl-10">
          {days.map((day) => {
            const sleep = day.sleep;
            if (!sleep) {
              return <div key={day.date} className="chart-col flex-1" data-date={day.date} data-tip={`No sleep data\n${formatDay(day.date, true)}`} />;
            }
            const bed = minutesAfter6pm(sleep.start);
            let wake = minutesAfter6pm(sleep.end);
            if (wake < bed) wake = bed; // defensive: bad clock data
            return (
              <div
                key={day.date}
                className="chart-col relative flex-1"
                data-date={day.date}
                data-value={`${formatClock(bed)}–${formatClock(wake)}`}
                data-tip={`${formatDuration(sleep.totalMin)} asleep\n${formatClock(bed)} → ${formatClock(wake)}\n${formatDay(day.date, true)}`}
              >
                <div
                  className="chart-mark absolute left-1/2 w-[min(10px,70%)] -translate-x-1/2 rounded bg-[var(--series-1)]"
                  style={{ top: `${pct(bed)}%`, height: `${((wake - bed) / AXIS_SPAN) * 100}%` }}
                />
              </div>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between pl-10 text-[11px] text-subtle">
        <span>{formatDay(days[0].date)}</span>
        <span>{formatDay(days[days.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}

/** Dashed line at an average; its value is printed in the chart's header. */
function ReferenceLine({ top }: { top: number }) {
  return (
    <div
      className="pointer-events-none absolute left-10 right-0 z-10 border-t-[1.5px] border-dashed border-muted/60"
      style={{ top: `${top}%` }}
    />
  );
}

/** Hours asleep per night, columns from zero, with an 8-hour goal line. */
export function SleepColumns({ days, goalMin = 480 }: { days: Day[]; goalMin?: number }) {
  const height = 140;
  const max = 10 * 60;
  const pct = (minutes: number) => (minutes / max) * 100;

  if (!days.some((d) => d.sleep)) return <EmptyChart height={height} />;

  return (
    <figure className="m-0">
      <div className="relative" style={{ height }}>
        {[0, 4, 8].map((h) => (
          <div
            key={h}
            className={`absolute inset-x-0 border-t ${h === 0 ? "border-[var(--chart-axis)]" : "border-[var(--chart-grid)]"}`}
            style={{ bottom: `${pct(h * 60)}%` }}
          >
            {h > 0 && h !== 8 && (
              <span className="absolute left-0 -top-[1.15rem] text-[11px] text-subtle">{h}h</span>
            )}
          </div>
        ))}
        <div
          className="pointer-events-none absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-muted/70"
          style={{ bottom: `${pct(goalMin)}%` }}
        >
          <span className="absolute left-0 -top-[1.2rem] text-[11px] text-muted">Goal {formatDuration(goalMin)}</span>
        </div>

        <div className="absolute inset-0 flex items-end gap-[2px] pl-10">
          {days.map((day) => (
            <div
              key={day.date}
              className="chart-col flex h-full flex-1 items-end justify-center"
              data-date={day.date}
              data-value={day.sleep ? formatDuration(day.sleep.totalMin) : undefined}
              data-tip={
                day.sleep
                  ? `${formatDuration(day.sleep.totalMin)}\nSleep score ${day.sleep.score ?? "–"}\n${formatDay(day.date, true)}`
                  : `No sleep data\n${formatDay(day.date, true)}`
              }
            >
              {day.sleep && (
                <div
                  className="chart-mark w-full max-w-[14px] rounded-t bg-[var(--series-1)]"
                  style={{ height: `${pct(Math.min(day.sleep.totalMin, max))}%` }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between pl-10 text-[11px] text-subtle">
        <span>{formatDay(days[0].date)}</span>
        <span>{formatDay(days[days.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}

const STAGES = [
  { key: "deep", label: "Deep", color: "var(--stage-deep)" },
  { key: "rem", label: "REM", color: "var(--stage-rem)" },
  { key: "light", label: "Light", color: "var(--stage-light)" },
  { key: "awake", label: "Awake", color: "var(--stage-awake)" },
] as const;

/** Average night split into stages: a tall segmented bar plus a legend. */
export function StageBar({ stages }: { stages: SleepSummary["stages"] }) {
  const total = stages.deep + stages.rem + stages.light + stages.awake;
  const share = (v: number) => (v / total) * 100;

  return (
    <div>
      <div
        className="flex h-7 gap-[2px]"
        role="img"
        aria-label={STAGES.map((s) => `${s.label} ${formatDuration(stages[s.key])} (${Math.round(share(stages[s.key]))}%)`).join(", ")}
      >
        {STAGES.map((s) => (
          <div
            key={s.key}
            className="chart-mark flex items-center overflow-hidden rounded px-2 text-[11px] font-medium text-white"
            style={{ width: `${share(stages[s.key])}%`, background: s.color }}
            data-tip={`${formatDuration(stages[s.key])} · ${Math.round(share(stages[s.key]))}%\n${s.label} sleep, nightly average`}
          >
            {share(stages[s.key]) >= 9 && <span>{Math.round(share(stages[s.key]))}%</span>}
          </div>
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
        {STAGES.map((s) => (
          <div key={s.key} className="flex items-baseline gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 translate-y-[1px] rounded-sm" style={{ background: s.color }} />
            <dt className="text-muted">{s.label}</dt>
            <dd className="ml-auto tabular-nums sm:ml-0">{formatDuration(stages[s.key])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
