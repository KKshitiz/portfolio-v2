/**
 * Plain-language explanations for every number on /health, with typical
 * values for the same sex and age group where a published reference exists.
 *
 * Shown in the (i) tooltips next to each metric. The ranges are rough guides
 * from population tables, not medical advice; each one names its source.
 */

export type Sex = "male" | "female";

export interface Person {
  age?: number;
  sex?: Sex;
}

export type MetricKey =
  | "sleepScore"
  | "readiness"
  | "load"
  | "hrv"
  | "rhr"
  | "weight"
  | "bedtime"
  | "stages"
  | "hoursAsleep"
  | "steps"
  | "strength"
  | "vo2max"
  | "bmi"
  | "bodyFat"
  | "skeletalMuscle"
  | "ffmi"
  | "visceralFat"
  | "bmr"
  | "scanScore";

/** Lowest age of each band, and its label. Bands are [min, next min). */
type Band<T> = [minAge: number, label: string, value: T];

function pick<T>(bands: Band<T>[], age: number): { label: string; value: T } {
  let hit = bands[0];
  for (const band of bands) if (age >= band[0]) hit = band;
  return { label: hit[1], value: hit[2] };
}

const who = (p: Person, label: string) =>
  `${p.sex === "female" ? "Women" : "Men"} ${label}`;

// Resting heart rate chart (YMCA / American Heart Association norms), bpm:
// [excellent from, excellent to, average from, average to]
const RHR: Record<Sex, Band<[number, number, number, number]>[]> = {
  male: [
    [18, "18–25", [56, 61, 70, 73]],
    [26, "26–35", [55, 61, 71, 74]],
    [36, "36–45", [57, 62, 71, 75]],
    [46, "46–55", [58, 63, 72, 76]],
    [56, "56–65", [57, 61, 72, 75]],
    [66, "over 65", [56, 61, 70, 73]],
  ],
  female: [
    [18, "18–25", [61, 65, 74, 78]],
    [26, "26–35", [60, 64, 73, 76]],
    [36, "36–45", [60, 64, 74, 78]],
    [46, "46–55", [61, 65, 74, 77]],
    [56, "56–65", [60, 64, 74, 77]],
    [66, "over 65", [60, 64, 73, 76]],
  ],
};

// Overnight HRV (RMSSD) falls with age. Rough population medians from
// wearable datasets; spread between people is wide (±20 ms is normal).
const HRV: Band<number>[] = [
  [18, "18–29", 60],
  [30, "30–39", 48],
  [40, "40–49", 38],
  [50, "50–59", 32],
  [60, "60 and over", 27],
];

// VO2 max, ml/kg/min: [50th percentile, 75th percentile].
// Approximate ACSM / Cooper Institute fitness tables.
const VO2: Record<Sex, Band<[number, number]>[]> = {
  male: [
    [20, "20–29", [42, 48]],
    [30, "30–39", [41, 47]],
    [40, "40–49", [38, 44]],
    [50, "50–59", [35, 41]],
    [60, "60 and over", [31, 37]],
  ],
  female: [
    [20, "20–29", [36, 41]],
    [30, "30–39", [34, 39]],
    [40, "40–49", [32, 37]],
    [50, "50–59", [29, 33]],
    [60, "60 and over", [26, 30]],
  ],
};

// Healthy body fat %, Gallagher et al. 2000 (Am J Clin Nutr).
const BODY_FAT: Record<Sex, Band<[number, number]>[]> = {
  male: [
    [20, "20–39", [8, 19]],
    [40, "40–59", [11, 21]],
    [60, "60–79", [13, 24]],
  ],
  female: [
    [20, "20–39", [21, 32]],
    [40, "40–59", [23, 33]],
    [60, "60–79", [24, 35]],
  ],
};

type Info = { what: string; norm: (p: Person) => string | null };

const INFO: Record<MetricKey, Info> = {
  sleepScore: {
    what: "Zepp's 0–100 rating of last night: how long, how deep and how restless the sleep was.",
    norm: () => "Zepp counts 80+ as good and under 60 as poor. There's no published population average.",
  },
  readiness: {
    what: "Zepp's 0–100 estimate of how recovered the body is this morning, from overnight HRV, resting heart rate, sleep and recent training. Higher means ready for a harder day.",
    norm: () => "The bands here are 67+ high, 34–66 medium and under 34 low. The score is personal, so there's no population average.",
  },
  load: {
    what: "How hard today's training was. Watch workouts use Zepp's exercise load. Gym sessions use heart rate from the watch during the session (Banister TRIMP), or effort × minutes when there's no heart rate.",
    norm: () => "Easy sessions score roughly 20–60, hard ones 100+. Week-to-week trends matter more than any single day.",
  },
  hrv: {
    what: "Heart rate variability: the variation in time between heartbeats, measured by the watch overnight. Higher usually means the nervous system is recovered. It drops after hard training, alcohol, illness or poor sleep.",
    norm: (p) => {
      if (p.age === undefined) return "Typical overnight HRV is around 40–60 ms for adults under 40 and falls with age. It varies a lot between people, so compare against your own baseline.";
      const { label, value } = pick(HRV, p.age);
      return `Typical for adults ${label}: about ${value} ms. It varies a lot between people, so compare against your own baseline.`;
    },
  },
  rhr: {
    what: "Resting heart rate: the lowest steady heart rate while asleep. A lower number usually means a fitter heart. A rise of a few bpm can signal fatigue, illness or stress.",
    norm: (p) => {
      if (p.age === undefined || !p.sex) return "Normal adult range is 60–100 bpm; fit adults are often 50–65.";
      const { label, value: [eLo, eHi, aLo, aHi] } = pick(RHR[p.sex], p.age);
      return `${who(p, label)}: average ${aLo}–${aHi} bpm, excellent ${eLo}–${eHi}, athletic under ${eLo}. (AHA / YMCA chart)`;
    },
  },
  weight: {
    what: "Body weight in kg. Taken from body scans until a scale is synced, so points can be weeks apart.",
    norm: () => "Weight alone says little; see BMI and body fat under Biomarkers.",
  },
  bedtime: {
    what: "Each bar is one night, from falling asleep (top) to waking up (bottom). Dashed lines are the 60-day averages.",
    norm: () => "Sleep researchers stress consistency: going to bed within about 30 minutes of the same time each night.",
  },
  stages: {
    what: "How an average night splits into deep sleep (physical recovery), REM (memory and mood), light sleep and time awake, as estimated by the watch.",
    norm: () => "Typical adult night: deep 13–23%, REM 20–25%, light about 50–60%, awake under 10%. Wrist trackers estimate stages roughly.",
  },
  hoursAsleep: {
    what: "Time actually asleep each night, not counting time awake in bed.",
    norm: (p) =>
      p.age !== undefined && p.age >= 65
        ? "Recommended for adults 65+: 7–8 hours (National Sleep Foundation)."
        : "Recommended for adults 18–64: 7–9 hours (National Sleep Foundation).",
  },
  steps: {
    what: "Steps counted by the watch each day, midnight to midnight. Today's number is a running total until the day ends.",
    norm: (p) =>
      p.age !== undefined && p.age >= 60
        ? "Adults average about 5,000 a day. For 60 and over, the health benefit levels off around 6,000–8,000 steps (Paluch et al. 2022, Lancet Public Health)."
        : "Adults average about 5,000 a day. For under 60s, the health benefit levels off around 8,000–10,000 steps (Paluch et al. 2022, Lancet Public Health); 10,000 is a popular round goal.",
  },
  strength: {
    what: "Estimated one-rep max: the heaviest weight that could be lifted once, worked out from the best set of the year with the Epley formula. Sets over 15 reps are left out because the estimate gets unreliable.",
    norm: () => "Strength norms depend on the lift and body weight, so none are shown here.",
  },
  vo2max: {
    what: "VO₂ max: the most oxygen the body can use during hard exercise, per kg of body weight. It's the standard measure of aerobic fitness. The watch estimates it from runs (heart rate vs pace).",
    norm: (p) => {
      if (p.age === undefined || !p.sex) return "Adult averages are roughly 35–45 for men and 30–38 for women, falling with age.";
      const { label, value: [mid, top] } = pick(VO2[p.sex], p.age);
      return `${who(p, label)}: average about ${mid}, top 25% above ${top}. (approx. ACSM tables)`;
    },
  },
  bmi: {
    what: "Body mass index: weight ÷ height². A quick screen that can't tell muscle from fat, so it reads high for muscular people.",
    norm: () => "WHO healthy range 18.5–24.9. For South Asians, WHO suggests 23 as the start of overweight.",
  },
  bodyFat: {
    what: "Share of body weight that is fat, measured by the body-composition scan.",
    norm: (p) => {
      if (!p.sex) return "Healthy ranges are roughly 8–20% for men and 21–33% for women.";
      const { label, value: [lo, hi] } = pick(BODY_FAT[p.sex], p.age ?? 30);
      return `Healthy for ${p.sex === "female" ? "women" : "men"} ${label}: ${lo}–${hi}%. (Gallagher et al. 2000)`;
    },
  },
  skeletalMuscle: {
    what: "Weight of the muscles attached to the skeleton (the ones training builds), from the body-composition scan.",
    norm: (p) =>
      p.sex === "female"
        ? "Usually about 30–35% of body weight for women."
        : "Usually about 40–45% of body weight for men.",
  },
  ffmi: {
    what: "Fat-free mass index: lean mass ÷ height², adjusted to 1.8 m. Like BMI, but counting only muscle, bone and water, so it shows how muscular someone is.",
    norm: (p) =>
      p.sex === "female"
        ? "Average women about 15; above 17 is well trained."
        : "Average men about 19; 22+ is well trained; around 25 is the usual natural ceiling.",
  },
  visceralFat: {
    what: "InBody's 1–20 rating of fat stored around the organs in the belly, the type most linked to heart and metabolic risk.",
    norm: () => "Under 10 is the healthy range on InBody's scale.",
  },
  bmr: {
    what: "Basal metabolic rate: calories the body burns in a day at complete rest, estimated from lean mass.",
    norm: () => "Most adults fall between 1,200 and 2,000 kcal; more muscle raises it.",
  },
  scanScore: {
    what: "The scan's own 0–100 body-composition score, based on muscle and fat relative to body weight.",
    norm: () => "InBody calls 80+ healthy and muscular; most people score 70–80.",
  },
};

/** Tooltip text: what the metric is, then the typical range. */
export function metricInfo(key: MetricKey, person: Person = {}): string {
  const { what, norm } = INFO[key];
  const typical = norm(person);
  return typical ? `${what}\n${typical}` : what;
}

/** Age from a birth year at a given date ("YYYY-MM-DD"). Off by up to a year, which is fine for bands. */
export function ageAt(birthYear: number | undefined, date: string): number | undefined {
  return birthYear ? Number(date.slice(0, 4)) - birthYear : undefined;
}
