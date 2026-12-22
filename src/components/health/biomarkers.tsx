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

function MarkerRow({ result, previous }: { result: LabResult; previous?: { value: number; date: string } }) {
  const def = getMarker(result.marker);
  const low = result.refLow ?? def?.ref?.low;
  const high = result.refHigh ?? def?.ref?.high;
  const flag = flagOf({ value: result.value, low, high });
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 border-t border-border py-3 text-sm sm:grid-cols-[1fr_7rem_auto]">
      <div className="min-w-0">
        <div className="flex items-center">
          <span className="truncate">{def?.name ?? result.name ?? result.marker}</span>
          {def?.about && <InfoTip title={def.name} text={def.about} />}
        </div>
        <div className="text-xs text-subtle">
          {rangeText(low, high)} {result.unit}
          {previous && ` · ${formatDelta(result.value - previous.value, result.value < 10 ? 1 : 0)} since ${formatDay(previous.date).split(" ")[0]} ${previous.date.slice(0, 4)}`}
        </div>
      </div>
      <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
        <RangeBar value={result.value} low={low} high={high} />
      </div>
      <div className="col-start-2 row-start-1 text-right sm:col-start-auto sm:row-start-auto">
        <span className="font-semibold tabular-nums">
          {result.qualifier && `${result.qualifier} `}
          {fmtValue(result.value)}
        </span>
        <span className="ml-1 text-xs text-muted">{result.unit}</span>
        {flag && (
          <span className="ml-2 inline-flex items-center gap-1 rounded bg-[var(--status-critical)]/15 px-1.5 py-0.5 text-[11px] text-[#f08a8a]">
            <AlertTriangle size={11} aria-hidden="true" />
            {flag}
          </span>
        )}
      </div>
    </li>
  );
}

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
  const flagged = visible.filter((r) => {
    const def = getMarker(r.marker);
    return flagOf({ value: r.value, low: r.refLow ?? def?.ref?.low, high: r.refHigh ?? def?.ref?.high });
  }).length;

  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        Blood test, {formatDay(latest.date, true)}
        {latest.lab ? ` · ${latest.lab}` : ""} · {visible.length} markers, {flagged} out of range
      </p>
      <div className="flex flex-col gap-6">
        {order.map((group) => (
          <div key={group}>
            <h4 className="text-xs uppercase tracking-[0.14em] text-subtle">{group}</h4>
            <ul className="mt-1">
              {groups.get(group)!.map((r) => (
                <MarkerRow key={r.marker} result={r} previous={priorByMarker.get(r.marker)} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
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
