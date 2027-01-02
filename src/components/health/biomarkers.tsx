import { AlertTriangle } from "lucide-react";
import type { BodyScan, LabReport, LabResult, Profile } from "@/lib/health/schema";
import { getMarker, MARKER_GROUPS, type MarkerGroup } from "@/lib/health/markers";
import { bmi, ffmi } from "@/lib/health/stats";
import { formatDay, formatDelta } from "@/lib/health/format";
import { metricInfo, type MetricKey, type Person } from "@/lib/health/norms";
import { InfoTip, Sparkline } from "./blocks";

type Flag = "High" | "Low" | null;

function flagOf(r: { value: number; low?: number | null; high?: number | null }): Flag {
  if (r.high != null && r.value > r.high) return "High";
  if (r.low != null && r.value < r.low) return "Low";
  return null;
}

const fmtValue = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(v < 10 ? 2 : 1).replace(/\.?0+$/, ""));

/** Track = reference range, dot = your value. Out of range turns the dot red. */
function RangeBar({ value, low, high }: { value: number; low?: number | null; high?: number | null }) {
  const lo = low ?? 0;
  const hi = high ?? lo * 2;
  if (hi <= lo) return null;
  const pad = (hi - lo) * 0.5;
  const min = Math.max(0, lo - pad);
  const max = hi + pad;
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));
  const out = flagOf({ value, low, high }) !== null;
  return (
    <div className="relative h-1.5 w-full rounded-full bg-[var(--heat-0)]" aria-hidden="true">
      <div
        className="absolute h-1.5 rounded-full bg-[var(--chart-axis)]"
        style={{ left: `${low == null ? 0 : pos(lo)}%`, right: `${high == null ? 0 : 100 - pos(hi)}%` }}
      />
      <span
        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background"
        style={{ left: `${pos(value)}%`, background: out ? "var(--status-critical)" : "var(--series-1)" }}
      />
    </div>
  );
}

function rangeText(low?: number | null, high?: number | null) {
  if (low != null && high != null) return `${fmtValue(low)}–${fmtValue(high)}`;
  if (high != null) return `< ${fmtValue(high)}`;
  if (low != null) return `> ${fmtValue(low)}`;
  return "";
}

/** The lab's own reference range, or our default for the marker, and whether the value is outside it. */
function rangeOf(result: LabResult) {
  const ref = getMarker(result.marker)?.ref;
  const low = result.refLow ?? ref?.low;
  const high = result.refHigh ?? ref?.high;
  return { low, high, flag: flagOf({ value: result.value, low, high }) };
}

/** One line per marker: name, range, value. On phones the range drops below. */
function MarkerRow({ result, previous }: { result: LabResult; previous?: { value: number; date: string } }) {
  const def = getMarker(result.marker);
  const { low, high, flag } = rangeOf(result);
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 border-t border-border py-2 text-sm sm:grid-cols-[1fr_5.5rem_8rem]">
      <div className="min-w-0">
        <div className="flex items-center">
          <span className="truncate">{def?.name ?? result.name ?? result.marker}</span>
          {def?.about && <InfoTip title={def.name} text={def.about} />}
        </div>
        {previous && (
          <div className="text-[11px] leading-tight text-subtle">
            {`${formatDelta(result.value - previous.value, result.value < 10 ? 1 : 0)} since ${formatDay(previous.date).split(" ")[0]} ${previous.date.slice(0, 4)}`}
          </div>
        )}
      </div>
      <div className="col-span-2 row-start-2 flex items-center gap-3 sm:col-span-1 sm:row-start-auto sm:block">
        <RangeBar value={result.value} low={low} high={high} />
        <div className="w-14 shrink-0 text-right text-[11px] leading-none tabular-nums text-subtle sm:mt-1.5 sm:w-auto sm:text-center">
          {rangeText(low, high)}
        </div>
      </div>
      <div className="col-start-2 row-start-1 whitespace-nowrap text-right sm:col-start-auto sm:row-start-auto">
        <span className={`font-semibold tabular-nums ${flag ? "text-[#f08a8a]" : ""}`}>
          {result.qualifier && `${result.qualifier} `}
          {fmtValue(result.value)}
        </span>
        <span className="ml-1 text-[11px] text-muted">{result.unit}</span>
        {flag && (
          <div className="flex items-center justify-end gap-1 text-[11px] leading-tight text-[#f08a8a]">
            <AlertTriangle size={10} aria-hidden="true" />
            {flag}
          </div>
        )}
      </div>
    </li>
  );
}

/** The latest blood test: a heading, then one card per group of markers. */
export function BloodPanel({ reports }: { reports: LabReport[] }) {
  const latest = reports[reports.length - 1];
  const prior = reports.length > 1 ? reports[reports.length - 2] : undefined;
  const priorByMarker = new Map(prior?.results.map((r) => [r.marker, { value: r.value, date: prior.date }]));
  const visible = latest.results.filter((r) => !r.hidden);

  const groups = new Map<MarkerGroup | "Other", LabResult[]>();
  for (const r of visible) {
    const group = getMarker(r.marker)?.group ?? "Other";
    groups.set(group, [...(groups.get(group) ?? []), r]);
  }
  const order = [...MARKER_GROUPS, "Other" as const].filter((g) => groups.has(g));
  const countFlagged = (results: LabResult[]) => results.filter((r) => rangeOf(r).flag).length;

  return (
    <section className="min-w-0 md:col-span-6" data-section="Blood test">
      <div className="mb-4 mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="kicker">
          <b>●</b>&nbsp;&nbsp;Blood test
        </h2>
        <p className="text-sm text-muted">
          {formatDay(latest.date, true)}
          {latest.lab ? ` · ${latest.lab}` : ""} · {visible.length} markers, {countFlagged(visible)} out of range
        </p>
      </div>
      {/* CSS columns, not a grid: cards differ in height and should pack tightly. */}
      <div className="-mb-3 gap-4 md:-mb-4 lg:columns-2">
        {order.map((group) => {
          const results = groups.get(group)!;
          const flagged = countFlagged(results);
          return (
            <div key={group} className="tile mb-3 break-inside-avoid !px-6 !pb-3 !pt-5 md:mb-4">
              <div className="mb-3 flex items-baseline justify-between gap-4">
                {/* "Blood" alone would repeat the section heading. */}
                <h3 className="font-serif text-xl tracking-tight">{group === "Blood" ? "Blood cells" : group}</h3>
                <span className="kicker">
                  {flagged ? `${flagged} of ${results.length} out of range` : `${results.length} ${results.length === 1 ? "marker" : "markers"}`}
                </span>
              </div>
              <ul>
                {results.map((r) => (
                  <MarkerRow key={r.marker} result={r} previous={priorByMarker.get(r.marker)} />
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function BodyPanel({
  scans,
  profile,
  weightKg,
  person = {},
}: {
  scans: BodyScan[];
  profile: Profile | null;
  weightKg: number | null;
  person?: Person;
}) {
  const latest = scans[scans.length - 1];
  const first = scans[0];
  const height = profile?.heightM;
  const weight = weightKg ?? latest?.weightKg ?? null;

  type Row = {
    label: string;
    value: string;
    delta?: string;
    info?: MetricKey;
    /** One reading per scan, for the sparkline. */
    series?: { date: string; value: number }[];
    format?: (v: number) => string;
  };
  const rows: Row[] = [];
  const history = (pick: (s: BodyScan) => number | null | undefined) =>
    scans.flatMap((s) => {
      const v = pick(s);
      return v == null ? [] : [{ date: s.date, value: v }];
    });
  const trend = (pick: (s: BodyScan) => number | null | undefined, format: (v: number) => string) => {
    const series = history(pick);
    return series.length > 1 ? { series, format } : {};
  };
  if (height) rows.push({ label: "Height", value: `${+(height * 100).toFixed(1)} cm` });
  if (weight) rows.push({ label: "Weight", value: `${weight.toFixed(1)} kg`, info: "weight", ...trend((s) => s.weightKg, (v) => `${v} kg`) });
  if (weight && height) rows.push({ label: "BMI", value: bmi(weight, height).toFixed(1), info: "bmi", ...trend((s) => +bmi(s.weightKg, height).toFixed(1), (v) => `BMI ${v}`) });
  if (latest) {
    const d = (a?: number, b?: number, digits = 1) =>
      scans.length > 1 && a != null && b != null ? `${formatDelta(a - b, digits)} since\u00a0${formatDay(first.date).replace(" ", "\u00a0")}` : undefined;
    if (latest.bodyFatPct != null) rows.push({ label: "Body fat", value: `${latest.bodyFatPct}%`, delta: d(latest.bodyFatPct, first.bodyFatPct), info: "bodyFat", ...trend((s) => s.bodyFatPct, (v) => `${v}% body fat`) });
    if (latest.skeletalMuscleKg != null) rows.push({ label: "Skeletal muscle", value: `${latest.skeletalMuscleKg} kg`, delta: d(latest.skeletalMuscleKg, first.skeletalMuscleKg), info: "skeletalMuscle", ...trend((s) => s.skeletalMuscleKg, (v) => `${v} kg muscle`) });
    if (latest.leanMassKg != null && height) rows.push({ label: "FFMI", value: ffmi(latest.leanMassKg, height).toFixed(1), info: "ffmi", ...trend((s) => (s.leanMassKg == null ? null : +ffmi(s.leanMassKg, height).toFixed(1)), (v) => `FFMI ${v}`) });
    if (latest.visceralFatLevel != null) rows.push({ label: "Visceral fat level", value: String(latest.visceralFatLevel), delta: d(latest.visceralFatLevel, first.visceralFatLevel, 0), info: "visceralFat", ...trend((s) => s.visceralFatLevel, (v) => `Level ${v}`) });
    if (latest.bmrKcal != null) rows.push({ label: "BMR", value: `${latest.bmrKcal} kcal`, info: "bmr", ...trend((s) => s.bmrKcal, (v) => `${v} kcal`) });
    if (latest.score != null) rows.push({ label: `${latest.device.split(" ")[0]} score`, value: String(latest.score), delta: d(latest.score, first.score, 0), info: "scanScore", ...trend((s) => s.score, (v) => `Score ${v}`) });
  }
  if (rows.length === 0) return <p className="text-sm text-subtle">No body data yet.</p>;

  return (
    <div>
      {latest && (
        <p className="mb-4 text-sm text-muted">
          {latest.device} scan, {formatDay(latest.date, true)}
          {scans.length > 1 ? ` · ${scans.length} scans since ${formatDay(first.date, true)}` : ""}
        </p>
      )}
      <dl className="grid gap-x-8 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 items-center justify-between gap-3 border-t border-border py-3 text-sm">
            <dt className="flex min-w-0 items-center whitespace-nowrap text-muted">
              {row.label}
              {row.info && <InfoTip title={row.label} text={metricInfo(row.info, person)} />}
            </dt>
            {row.series && row.format && (
              <Sparkline points={row.series} format={row.format} className="ml-auto h-6 w-14 shrink-0 sm:w-20" />
            )}
            <dd className="min-w-0 text-right">
              <span className="whitespace-nowrap font-semibold tabular-nums">{row.value}</span>
              {row.delta && <div className="text-xs text-subtle">{row.delta}</div>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
