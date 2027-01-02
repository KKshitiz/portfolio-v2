import type { Workout } from "@/lib/health/schema";
import { sportLabel, workoutDate, type LiftProgress, type SportRow } from "@/lib/health/stats";
import { formatDay, formatDelta, formatDuration, formatMonth, formatNumber } from "@/lib/health/format";

/**
 * A small (i) after a metric name. Hover, tap or focus it to read what the
 * metric means and its typical range (text from src/lib/health/norms.ts).
 */
export function InfoTip({ title, text }: { title: string; text?: string }) {
  if (!text) return null;
  return (
    <button
      type="button"
      className="info-tip ml-1.5 inline-flex h-4 w-4 shrink-0 translate-y-[-1px] items-center justify-center rounded-full border border-border align-middle font-sans text-[10px] font-semibold not-italic leading-none text-subtle hover:border-muted hover:text-foreground focus-visible:text-foreground"
      aria-label={`About ${title}: ${text.replace(/\n/g, " ")}`}
      data-tip={`${title}\n${text}`}
    >
      i
    </button>
  );
}

export function StatCard({ label, value, sub, info }: { label: string; value: string; sub?: string; info?: string }) {
  return (
    <div className="tile !p-5">
      <div className="kicker flex items-center">
        {label}
        <InfoTip title={label} text={info} />
      </div>
      <div className="mt-4 font-serif text-4xl leading-none tracking-tight">{value}</div>
      {sub && <div className="mt-2 text-xs text-subtle">{sub}</div>}
    </div>
  );
}

/** A metric headline: big latest value, with a comparison line under it. */
export function MetricHeader({
  title,
  value,
  unit,
  note,
  info,
}: {
  title: string;
  value: string;
  unit?: string;
  note?: string;
  info?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 className="font-serif text-xl tracking-tight">
        {title}
        <InfoTip title={title} text={info} />
      </h3>
      <div className="text-right">
        <span className="font-serif text-2xl tabular-nums">{value}</span>
        {unit && <span className="ml-1 text-sm text-muted">{unit}</span>}
        {note && <div className="text-xs text-subtle">{note}</div>}
      </div>
    </div>
  );
}

function SportItem({ row, maxHours }: { row: SportRow; maxHours: number }) {
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span>{sportLabel(row.sport)}</span>
        <span className="tabular-nums text-muted">
          {row.km > 0 ? `${formatNumber(row.km)} km · ` : `${row.sessions} sessions · `}
          {formatNumber(row.hours)} h
        </span>
      </div>
      <div className="mt-1.5 h-1 rounded-full bg-[var(--heat-0)]">
        <div className="h-1 rounded-full bg-[var(--series-1)]" style={{ width: `${(row.hours / maxHours) * 100}%` }} />
      </div>
    </li>
  );
}

export function SportList({ rows, initial = 5 }: { rows: SportRow[]; initial?: number }) {
  const maxHours = rows[0]?.hours ?? 1;
  const head = rows.slice(0, initial);
  const rest = rows.slice(initial);
  return (
    <div>
      <ul>{head.map((row) => <SportItem key={row.sport} row={row} maxHours={maxHours} />)}</ul>
      {rest.length > 0 && (
        <details className="health-details group">
          <ul>{rest.map((row) => <SportItem key={row.sport} row={row} maxHours={maxHours} />)}</ul>
          <summary className="mt-2 text-xs text-subtle hover:text-foreground">
            <span className="group-open:hidden">Show all {rows.length}</span>
            <span className="hidden group-open:inline">Show fewer</span>
          </summary>
        </details>
      )}
    </div>
  );
}

export function ActivityFeed({ workouts }: { workouts: Workout[] }) {
  if (workouts.length === 0) return <p className="text-sm text-subtle">No workouts in these 7 days.</p>;
  return (
    <ul>
      {[...workouts].reverse().map((w) => (
        <li
          key={w.id}
          className="flex flex-col gap-1 border-t border-border py-3 text-sm first:border-t-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
        >
          <div className="min-w-0">
            <div className="truncate">
              {w.title ? `${w.title} · ` : ""}
              {sportLabel(w.sport)}
            </div>
            <div className="text-xs text-subtle">{formatDay(workoutDate(w))}</div>
          </div>
          {/* Stats go on their own line on phones, so the workout name keeps the row. */}
          <div className="text-xs tabular-nums text-muted sm:shrink-0 sm:text-right">
            {[
              formatDuration(w.durationMin),
              w.distanceKm ? `${w.distanceKm.toFixed(1)} km` : null,
              w.strength ? `${formatNumber(w.strength.volumeKg)} kg lifted` : null,
              w.avgHr ? `${w.avgHr} bpm` : null,
              w.load ? `load ${Math.round(w.load)}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Main lifts: best estimated 1RM, change over the period, tiny monthly trend. */
/**
 * A small trend line with a dot on every reading. Each dot has its own
 * tooltip (value and date). Dots are HTML so they stay round at any width.
 */
export function Sparkline({
  points,
  format,
  dateLabel = (date) => formatDay(date, true),
  className = "h-6 w-20",
}: {
  points: { date: string; value: number }[];
  format: (v: number) => string;
  dateLabel?: (date: string) => string;
  className?: string;
}) {
  if (points.length === 0) return <span className={className} />;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (i: number) => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100);
  const y = (v: number) => (hi === lo ? 50 : 90 - ((v - lo) / (hi - lo)) * 80);
  return (
    <span className={`relative block shrink-0 ${className}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <polyline
          points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
          fill="none"
          stroke="var(--series-1)"
          strokeOpacity={0.6}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
      {points.map((p, i) => (
        <span
          key={p.date}
          className="chart-mark absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--series-1)] before:absolute before:-inset-1.5 before:content-['']"
          style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }}
          data-tip={`${format(p.value)}\n${dateLabel(p.date)}`}
        />
      ))}
    </span>
  );
}

/** "Seated Cable Row - V Grip (Cable)" → "Seated Cable Row - V Grip": Hevy's equipment tag adds little. */
const shortLiftName = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;

export function LiftList({ lifts }: { lifts: LiftProgress[] }) {
  return (
    <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {lifts.map((lift) => {
        return (
          <li
            key={lift.name}
            className="flex min-w-0 items-center justify-between gap-3 border-t border-border py-3 text-sm"
            data-tip={`${lift.name}\n${lift.best.e1rmKg} kg estimated 1RM\nBest set ${lift.best.topSet} kg, ${formatDay(lift.best.date, true)}`}
          >
            <div className="min-w-0">
              <div className="truncate">{shortLiftName(lift.name)}</div>
              <div className="truncate text-xs text-subtle">
                {formatDelta(lift.best.e1rmKg - lift.first.e1rmKg)} kg since {formatDay(lift.first.date)}
              </div>
            </div>
            <Sparkline
              points={lift.monthly.map((m) => ({ date: `${m.month}-01`, value: m.e1rmKg }))}
              format={(v) => `${v} kg estimated 1RM`}
              dateLabel={(date) => `Best set in ${formatMonth(date.slice(0, 7))}`}
              className="ml-auto h-5 w-14 shrink-0"
            />
            <div className="w-14 shrink-0 text-right">
              <span className="font-semibold tabular-nums">{lift.best.e1rmKg}</span>
              <span className="ml-0.5 text-xs text-muted">kg</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
