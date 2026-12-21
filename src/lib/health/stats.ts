import type { BodyScan, Day, Workout } from "./schema";

// --- Dates (all plain "YYYY-MM-DD" strings, already in Asia/Kolkata) -------

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
}

/** Local calendar date of a workout ("2026-12-20T07:05:00+05:30" → "2026-12-20"). */
export const workoutDate = (workout: Workout) => workout.start.slice(0, 10);

/** Days with dates in (end - n, end]. */
export function lastNDays(days: Day[], n: number, end: string): Day[] {
  const from = addDays(end, -n + 1);
  return days.filter((day) => day.date >= from && day.date <= end);
}

export function workoutsSince(workouts: Workout[], from: string): Workout[] {
  return workouts.filter((workout) => workoutDate(workout) >= from);
}

// --- Numbers ---------------------------------------------------------------

export function mean(values: (number | null | undefined)[]): number | null {
  const present = values.filter((v): v is number => typeof v === "number");
  if (present.length === 0) return null;
  return present.reduce((sum, v) => sum + v, 0) / present.length;
}

/** Trailing rolling mean; null where fewer than half the window has data. */
export function rolling(values: (number | null)[], window = 7): (number | null)[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    const present = slice.filter((v): v is number => v !== null);
    return present.length >= Math.ceil(window / 2) ? mean(present) : null;
  });
}

/** Most recent non-null value of a metric, with its date. */
export function latest<K extends keyof Day>(
  days: Day[],
  key: K
): { date: string; value: NonNullable<Day[K]> } | null {
  for (let i = days.length - 1; i >= 0; i--) {
    const value = days[i][key];
    if (value !== null && value !== undefined) {
      return { date: days[i].date, value: value as NonNullable<Day[K]> };
    }
  }
  return null;
}

// --- Recovery ----------------------------------------------------------------

export type ReadinessBand = "high" | "mid" | "low";

/** Same cut-offs Whoop uses for green / yellow / red recovery. */
export function readinessBand(score: number): ReadinessBand {
  if (score >= 67) return "high";
  if (score >= 34) return "mid";
  return "low";
}

export function readinessCounts(days: Day[]): Record<ReadinessBand, number> {
  const counts = { high: 0, mid: 0, low: 0 };
  for (const day of days) {
    if (day.readiness !== null) counts[readinessBand(day.readiness)]++;
  }
  return counts;
}

// --- Sleep -------------------------------------------------------------------

/** "22:40" → minutes after 6 PM, so a night reads as one continuous span. */
export function minutesAfter6pm(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return (h * 60 + m - 18 * 60 + 24 * 60) % (24 * 60);
}

export interface SleepSummary {
  nights: number;
  avgTotalMin: number;
  avgBed: number; // minutes after 6 PM
  avgWake: number; // minutes after 6 PM
  stages: { deep: number; rem: number; light: number; awake: number };
}

export function sleepSummary(days: Day[]): SleepSummary | null {
  const nights = days.flatMap((day) => (day.sleep ? [day.sleep] : []));
  if (nights.length === 0) return null;
  const avg = (pick: (s: (typeof nights)[number]) => number) =>
    nights.reduce((sum, s) => sum + pick(s), 0) / nights.length;

  return {
    nights: nights.length,
    avgTotalMin: avg((s) => s.totalMin),
    avgBed: avg((s) => minutesAfter6pm(s.start)),
    avgWake: avg((s) => minutesAfter6pm(s.end)),
    stages: {
      deep: avg((s) => s.deep),
      rem: avg((s) => s.rem),
      light: avg((s) => s.light),
      awake: avg((s) => s.awake),
    },
  };
}

// --- Training ----------------------------------------------------------------

export const SPORT_LABELS: Record<string, string> = {
  strength: "Weightlifting",
  running: "Running",
  trail_running: "Trail running",
  walking: "Walking",
  hiking: "Hiking",
  cycling: "Cycling",
  swimming: "Swimming",
  yoga: "Yoga",
  hiit: "HIIT",
  football: "Football",
  badminton: "Badminton",
  cricket: "Cricket",
};

export const sportLabel = (sport: string) =>
  SPORT_LABELS[sport] ?? sport.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function trainingTotals(workouts: Workout[]) {
  return {
    count: workouts.length,
    hours: workouts.reduce((sum, w) => sum + w.durationMin, 0) / 60,
  };
}

export interface SportRow {
  sport: string;
  sessions: number;
  hours: number;
  km: number;
}

export function bySport(workouts: Workout[]): SportRow[] {
  const rows = new Map<string, SportRow>();
  for (const w of workouts) {
    const row = rows.get(w.sport) ?? { sport: w.sport, sessions: 0, hours: 0, km: 0 };
    row.sessions++;
    row.hours += w.durationMin / 60;
    row.km += w.distanceKm ?? 0;
    rows.set(w.sport, row);
  }
  return [...rows.values()].sort((a, b) => b.hours - a.hours);
}

/** Total training load per calendar day. */
export function dailyLoad(workouts: Workout[]): Map<string, number> {
  const loads = new Map<string, number>();
  for (const w of workouts) {
    const date = workoutDate(w);
    // Sessions with no load still count as a training day.
    loads.set(date, (loads.get(date) ?? 0) + (w.load ?? w.durationMin * 0.5));
  }
  return loads;
}

export interface HeatCell {
  date: string;
  load: number;
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

/**
 * 53 weeks × 7 days ending on `end`, weeks starting on Monday, like a
 * contributions graph. Level 0 is a rest day; 1–4 are load quartiles.
 */
export function heatmap(workouts: Workout[], end: string): HeatCell[][] {
  const loads = dailyLoad(workouts);
  const nonZero = [...loads.values()].filter((v) => v > 0).sort((a, b) => a - b);
  const q = (p: number) => nonZero[Math.floor((nonZero.length - 1) * p)] ?? 0;
  const cuts = [q(0.25), q(0.5), q(0.75)];

  const endMondayOffset = (weekday(end) + 6) % 7; // days since Monday
  const start = addDays(end, -endMondayOffset - 52 * 7);

  const weeks: HeatCell[][] = [];
  for (let w = 0; w < 53; w++) {
    const week: HeatCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const load = loads.get(date) ?? 0;
      const level: HeatCell["level"] =
        load <= 0 ? 0 : load <= cuts[0] ? 1 : load <= cuts[1] ? 2 : load <= cuts[2] ? 3 : 4;
      week.push({ date, load, level, future: date > end });
    }
    weeks.push(week);
  }
  return weeks;
}

/** Monthly running distance, oldest first, for the `months` months ending at `end`. */
export function monthlyKm(workouts: Workout[], end: string, months = 12) {
  const result: { month: string; km: number }[] = [];
  const [y, m] = end.split("-").map(Number);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const month = d.toISOString().slice(0, 7);
    const km = workouts
      .filter((w) => (w.sport === "running" || w.sport === "trail_running") && w.start.startsWith(month))
      .reduce((sum, w) => sum + (w.distanceKm ?? 0), 0);
    result.push({ month, km });
  }
  return result;
}

/** Weekly lifted volume (kg) for the last `weeks` weeks ending at `end`. */
export function weeklyVolume(workouts: Workout[], end: string, weeks = 12) {
  const endMonday = addDays(end, -((weekday(end) + 6) % 7));
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(endMonday, -(weeks - 1 - i) * 7);
    const to = addDays(from, 6);
    const volumeKg = workouts
      .filter((w) => w.strength && workoutDate(w) >= from && workoutDate(w) <= to)
      .reduce((sum, w) => sum + (w.strength?.volumeKg ?? 0), 0);
    return { week: from, volumeKg };
  });
}

export interface LiftProgress {
  name: string;
  best: { e1rmKg: number; topSet: string; date: string };
  first: { e1rmKg: number; date: string };
  /** Best estimated 1RM per month, oldest first. */
  monthly: { month: string; e1rmKg: number }[];
}

/** Estimated 1RM progress for each lift, most-trained first. */
export function liftProgress(workouts: Workout[]): LiftProgress[] {
  const lifts = new Map<string, { sessions: number; entries: { date: string; e1rmKg: number; topSet: string }[] }>();
  for (const w of workouts) {
    for (const lift of w.strength?.lifts ?? []) {
      const entry = lifts.get(lift.name) ?? { sessions: 0, entries: [] };
      entry.sessions++;
      entry.entries.push({ date: workoutDate(w), e1rmKg: lift.e1rmKg, topSet: lift.topSet });
      lifts.set(lift.name, entry);
    }
  }

  return [...lifts.entries()]
    .sort((a, b) => b[1].sessions - a[1].sessions)
    .map(([name, { entries }]) => {
      const best = entries.reduce((a, b) => (b.e1rmKg >= a.e1rmKg ? b : a));
      const monthly = new Map<string, number>();
      for (const e of entries) {
        const month = e.date.slice(0, 7);
        monthly.set(month, Math.max(monthly.get(month) ?? 0, e.e1rmKg));
      }
      return {
        name,
        best,
        first: { e1rmKg: entries[0].e1rmKg, date: entries[0].date },
        monthly: [...monthly.entries()].map(([month, e1rmKg]) => ({ month, e1rmKg })),
      };
    });
}

// --- Body --------------------------------------------------------------------

export const bmi = (weightKg: number, heightM: number) => weightKg / (heightM * heightM);

/** Fat-free mass index, normalised to 1.8 m (Kouri et al.). */
export const ffmi = (leanMassKg: number, heightM: number) =>
  leanMassKg / (heightM * heightM) + 6.1 * (1.8 - heightM);

/**
 * Daily body weight for the `n` days ending at `end`: the synced value where
 * there is one, else a body scan from that day. Scans are often weeks apart,
 * so most days are null.
 */
export function weightSeries(days: Day[], scans: BodyScan[], n: number, end: string) {
  const synced = new Map(days.flatMap((d) => (d.weightKg !== null ? [[d.date, d.weightKg] as const] : [])));
  const scanned = new Map(scans.map((s) => [s.date, s.weightKg] as const));
  const from = addDays(end, -n + 1);
  const dated = [...synced.keys(), ...scanned.keys()].filter((d) => d >= from && d <= end).sort();
  if (dated.length === 0) return [];
  const points: { date: string; value: number | null }[] = [];
  for (let date = dated[0]; date <= end; date = addDays(date, 1)) {
    points.push({ date, value: synced.get(date) ?? scanned.get(date) ?? null });
  }
  return points;
}
