import { rolling } from "@/lib/health/stats";
import { formatDay } from "@/lib/health/format";

export interface LinePoint {
  date: string;
  value: number | null;
}

interface LineChartProps {
  points: LinePoint[];
  /** Y-axis domain. Defaults to the data range padded to clean ticks. */
  domain?: [number, number];
  ticks?: number[];
  unit: string;
  label: string;
  digits?: number;
  height?: number;
  /**
   * For readings days or weeks apart (body scans): one line through every
   * reading with a dot on each, and no 7-day average.
   */
  sparse?: boolean;
}

const VIEW_W = 1000;

/**
 * Daily values as a faint line with a 2px 7-day average on top.
 *
 * The SVG stretches to the container (preserveAspectRatio="none") with
 * non-scaling strokes, while gridline labels, the end dot and the hover
 * columns are HTML positioned in percent, so text stays crisp at any width.
 */
export function LineChart({
  points,
  domain,
  ticks,
  unit,
  label,
  digits = 0,
  height = 140,
  sparse = false,
}: LineChartProps) {
  const values = points.map((p) => p.value);
  const avg = sparse ? values : rolling(values, 7);
  const present = values.filter((v): v is number => v !== null);
  if (present.length === 0) return <EmptyChart height={height} />;

  const [lo, hi] = domain ?? niceDomain(Math.min(...present), Math.max(...present));
  const tickValues = ticks ?? [lo, (lo + hi) / 2, hi];
  const x = (i: number) => (points.length === 1 ? VIEW_W / 2 : (i / (points.length - 1)) * VIEW_W);
  const yPct = (v: number) => ((hi - v) / (hi - lo)) * 100;
  const y = (v: number) => (yPct(v) / 100) * height;

  const presentIdx = values.flatMap((v, i) => (v === null ? [] : [i]));
  const raw = (sparse ? [] : segments(values)).map((seg) => seg.map((i) => `${x(i)},${y(values[i]!)}`).join(" "));
  const smooth = (sparse ? [presentIdx].filter((r) => r.length > 1) : segments(avg)).map((seg) => seg.map((i) => `${x(i)},${y(avg[i]!)}`).join(" "));

  const lastIdx = avg.findLastIndex((v) => v !== null);
  const fmt = (v: number) => v.toFixed(digits);

  return (
    <figure className="m-0">
      <div className="relative ml-8" style={{ height }}>
        {tickValues.map((t) => (
          <div
            key={t}
            className="absolute inset-x-0 border-t border-[var(--chart-grid)]"
            style={{ top: `${yPct(t)}%` }}
          >
            <span className="absolute -left-8 -top-2 w-6 text-right text-[11px] leading-none tabular-nums text-subtle">
              {fmt(t)}
            </span>
          </div>
        ))}

        <svg
          viewBox={`0 0 ${VIEW_W} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label={`${label}: daily values and 7-day average from ${formatDay(points[0].date)} to ${formatDay(points[points.length - 1].date)}`}
        >
          {raw.map((pts, i) => (
            <polyline
              key={`r${i}`}
              points={pts}
              fill="none"
              stroke="var(--series-1)"
              strokeOpacity={0.3}
              strokeWidth={1.25}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {smooth.map((pts, i) => (
            <polyline
              key={`s${i}`}
              points={pts}
              fill="none"
              stroke="var(--series-1)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        {sparse &&
          presentIdx.slice(0, -1).map((i) => (
            <span
              key={i}
              aria-hidden="true"
              className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--series-1)]"
              style={{ left: `${(x(i) / VIEW_W) * 100}%`, top: `${yPct(values[i]!)}%` }}
            />
          ))}

        {lastIdx >= 0 && (
          <span
            aria-hidden="true"
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--series-1)] ring-2 ring-background"
            style={{ left: `${(x(lastIdx) / VIEW_W) * 100}%`, top: `${yPct(avg[lastIdx]!)}%` }}
          />
        )}

        <div className="absolute inset-0 flex">
          {points.map((p, i) => (
            <div
              key={p.date}
              className="chart-hit"
              data-date={p.date}
              data-value={p.value === null ? undefined : `${fmt(p.value)} ${unit}`}
              data-tip={[
                p.value === null ? "No data" : `${fmt(p.value)} ${unit}`,
                !sparse && avg[i] !== null ? `7-day avg ${fmt(avg[i]!)} ${unit}` : "",
                formatDay(p.date, true),
              ]
                .filter(Boolean)
                .join("\n")}
            />
          ))}
        </div>
      </div>
      <figcaption className="mt-2 ml-8 flex justify-between text-[11px] text-subtle">
        <span>{formatDay(points[0].date)}</span>
        <span>{formatDay(points[points.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}

/** Index runs of consecutive non-null values, so gaps break the line. */
function segments(values: (number | null)[]): number[][] {
  const runs: number[][] = [];
  let run: number[] = [];
  values.forEach((v, i) => {
    if (v === null) {
      if (run.length) runs.push(run);
      run = [];
    } else run.push(i);
  });
  if (run.length) runs.push(run);
  return runs.filter((r) => r.length > 1);
}

function niceDomain(min: number, max: number): [number, number] {
  const span = Math.max(max - min, 1);
  const step = span > 40 ? 10 : span > 10 ? 5 : span > 4 ? 2 : 1;
  return [Math.floor((min - span * 0.1) / step) * step, Math.ceil((max + span * 0.1) / step) * step];
}

export function EmptyChart({ height = 120 }: { height?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-md border border-dashed border-border text-sm text-subtle"
      style={{ height }}
    >
      No data yet
    </div>
  );
}
