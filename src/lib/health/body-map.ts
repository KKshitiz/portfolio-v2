/**
 * Data for the interactive body map on /health: one frame per body scan (with
 * the segmental analysis) and the organ hotspots that tie the rest of the
 * page's numbers to a place on the body.
 *
 * Everything here runs on the server; the client component only receives
 * plain, serialisable objects.
 */
import { formatClock, formatDay, formatDuration, formatNumber } from "./format";
import { getMarker } from "./markers";
import type { BodyScan, Day, LabReport, LabResult } from "./schema";
import { lastNDays, latest, mean, sleepSummary } from "./stats";

export type SegmentKey = "rightArm" | "leftArm" | "trunk" | "rightLeg" | "leftLeg";
export const SEGMENT_KEYS: SegmentKey[] = ["rightArm", "leftArm", "trunk", "rightLeg", "leftLeg"];

export interface ScanFrame {
  date: string;
  label: string;
  weightKg: number;
  bodyFatPct: number | null;
  skeletalMuscleKg: number | null;
  segments: Record<SegmentKey, { leanKg: number; fatKg: number }>;
}

export type Status = "good" | "warn" | "bad";

export interface HotspotLine {
  label: string;
  value: string;
  status?: Status;
}

export interface Hotspot {
  id: string;
  label: string;
  /** Position in the figure's coordinates (see src/components/health/body-map.tsx). */
  x: number;
  y: number;
  lines: HotspotLine[];
  note?: string;
}

/** Scans that carry a segmental analysis, oldest first. */
export function scanFrames(scans: BodyScan[]): ScanFrame[] {
  return scans
    .filter((scan): scan is BodyScan & { segments: NonNullable<BodyScan["segments"]> } => !!scan.segments)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((scan) => ({
      date: scan.date,
      label: formatDay(scan.date, true),
      weightKg: scan.weightKg,
      bodyFatPct: scan.bodyFatPct ?? null,
      skeletalMuscleKg: scan.skeletalMuscleKg ?? null,
      segments: scan.segments,
    }));
}

function labLine(results: Map<string, LabResult>, id: string): HotspotLine | null {
  const result = results.get(id);
  if (!result) return null;
  const def = getMarker(id);
  const low = result.refLow ?? def?.ref?.low;
  const high = result.refHigh ?? def?.ref?.high;
  // A "< 5" result under an upper limit of 10 is in range whatever its exact value.
  const outside =
    (low != null && result.value < low && result.qualifier !== ">") ||
    (high != null && result.value > high && result.qualifier !== "<");
  const digits = result.value < 10 && !Number.isInteger(result.value) ? 1 : 0;
  return {
    label: def?.name ?? result.name ?? id,
    value: `${result.qualifier ? `${result.qualifier} ` : ""}${formatNumber(result.value, digits)} ${result.unit}`,
    status: low == null && high == null ? undefined : outside ? "warn" : "good",
  };
}

const compact = <T,>(items: (T | null | undefined | false)[]) => items.filter(Boolean) as T[];

export function hotspots({
  days,
  labs,
  latestScan,
}: {
  days: Day[];
  labs: LabReport[];
  latestScan: BodyScan | undefined;
}): Hotspot[] {
  const end = days.at(-1)?.date;
  const recent = end ? lastNDays(days, 60, end) : [];
  const report = [...labs].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const results = new Map(report?.results.filter((r) => !r.hidden).map((r) => [r.marker, r]) ?? []);
  const labNote = report ? `Blood test, ${formatDay(report.date, true)}` : undefined;
  const lab = (...ids: string[]) => compact(ids.map((id) => labLine(results, id)));

  const rhr = mean(recent.map((d) => d.rhr));
  const hrv = mean(recent.map((d) => d.hrv));
  const vo2 = latest(days, "vo2max");
  const sleep = sleepSummary(recent);

  const spots: Hotspot[] = [
    {
      id: "brain",
      label: "Brain · sleep",
      x: 115,
      y: 56,
      lines: compact<HotspotLine>([
        sleep && { label: "Asleep a night", value: formatDuration(sleep.avgTotalMin) },
        sleep && { label: "Average bedtime", value: formatClock(sleep.avgBed) },
        sleep && { label: "Deep + REM", value: formatDuration(sleep.stages.deep + sleep.stages.rem) },
      ]),
      note: sleep ? `${sleep.nights} nights, last 60 days` : undefined,
    },
    {
      id: "thyroid",
      label: "Thyroid",
      x: 115,
      y: 94,
      lines: lab("tsh", "t3_total", "t4_total"),
      note: labNote,
    },
    {
      id: "heart",
      label: "Heart",
      x: 126,
      y: 126,
      lines: compact<HotspotLine>([
        rhr != null && { label: "Resting heart rate", value: `${Math.round(rhr)} bpm` },
        hrv != null && { label: "HRV", value: `${Math.round(hrv)} ms` },
        vo2 && { label: "VO₂ max", value: `${formatNumber(vo2.value, 0)} ml/kg/min` },
        ...lab("ldl", "hdl", "triglycerides"),
      ]),
      note: "Beats at my 60-day resting heart rate",
    },
    {
      id: "liver",
      label: "Liver",
      x: 101,
      y: 164,
      lines: lab("alt", "ast", "ggt", "bilirubin_total"),
      note: labNote,
    },
    {
      id: "kidneys",
      label: "Kidneys",
      x: 128,
      y: 178,
      lines: lab("creatinine", "urea", "egfr", "uric_acid"),
      note: labNote,
    },
    {
      id: "gut",
      label: "Belly · visceral fat",
      x: 115,
      y: 196,
      lines: compact<HotspotLine>([
        latestScan?.visceralFatLevel != null && {
          label: "Visceral fat level",
          value: String(latestScan.visceralFatLevel),
          status: latestScan.visceralFatLevel < 10 ? "good" : "warn",
        },
        latestScan?.waistHipRatio != null && {
          label: "Waist–hip ratio",
          value: latestScan.waistHipRatio.toFixed(2),
          // WHO: abdominal obesity in men from 0.90.
          status: latestScan.waistHipRatio < 0.9 ? "good" : "warn",
        },
        ...lab("glucose_fasting", "glucose_random", "hba1c"),
      ]),
      note: latestScan ? `InBody scan, ${formatDay(latestScan.date, true)}` : undefined,
    },
    {
      id: "blood",
      label: "Blood",
      x: 56,
      y: 229,
      lines: lab("hemoglobin", "ferritin", "iron", "vitamin_d", "vitamin_b12", "crp"),
      note: labNote,
    },
  ];
  return spots.filter((spot) => spot.lines.length > 0);
}
