import { z } from "zod";

/**
 * Public health data contract, version 1.
 *
 * The homelab `health-sync` worker writes these three files to the public
 * `KKshitiz/health-data` repo. Field names here are the contract: change them
 * only together with the worker, and bump `version` when you do.
 *
 * Dates are Asia/Kolkata calendar days ("YYYY-MM-DD"). A night's sleep belongs
 * to the date you woke up. Every metric is nullable because sources miss days.
 */

const nullableNumber = z.number().nullable();

export const sleepSchema = z.object({
  /** Local clock time you fell asleep, "HH:MM" (24h). */
  start: z.string().regex(/^\d{2}:\d{2}$/),
  /** Local clock time you woke up, "HH:MM" (24h). */
  end: z.string().regex(/^\d{2}:\d{2}$/),
  totalMin: z.number(),
  deep: z.number(),
  rem: z.number(),
  light: z.number(),
  awake: z.number(),
  score: nullableNumber,
});

export const daySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sleep: sleepSchema.nullable(),
  readiness: nullableNumber,
  hrv: nullableNumber,
  rhr: nullableNumber,
  weightKg: nullableNumber,
  steps: nullableNumber,
  load: nullableNumber,
  vo2max: nullableNumber,
});

export const liftSchema = z.object({
  name: z.string(),
  topSet: z.string(),
  e1rmKg: z.number(),
});

export const workoutSchema = z.object({
  id: z.string(),
  source: z.enum(["zepp", "hevy"]),
  /** ISO timestamp with offset, e.g. "2026-12-20T07:05:00+05:30". */
  start: z.string(),
  sport: z.string(),
  title: z.string().optional(),
  durationMin: z.number(),
  distanceKm: z.number().optional(),
  avgHr: z.number().optional(),
  maxHr: z.number().optional(),
  load: z.number().optional(),
  strength: z
    .object({
      volumeKg: z.number(),
      sets: z.number(),
      lifts: z.array(liftSchema),
    })
    .optional(),
});

const sourceStatus = z.enum(["ok", "error", "stale"]);

export const metaSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  sources: z.object({
    zepp: sourceStatus,
    hevy: sourceStatus,
    intervals: sourceStatus.optional(),
  }),
  lastSync: z
    .object({ zepp: z.string().optional(), hevy: z.string().optional() })
    .optional(),
  heightM: z.number().optional(),
});

export type Sleep = z.infer<typeof sleepSchema>;
export type Day = z.infer<typeof daySchema>;
export type Lift = z.infer<typeof liftSchema>;
export type Workout = z.infer<typeof workoutSchema>;
export type HealthMeta = z.infer<typeof metaSchema>;

// --- Hand-entered data (content/health/*.yaml, editable in Keystatic) -------

export const profileSchema = z.object({
  heightM: z.number(),
  /** Used only to pick the age group for the "typical range" tooltips. */
  birthYear: z.number().int().optional(),
  sex: z.enum(["male", "female"]).optional(),
  /** One-line description of your routine, shown under the summary cards. */
  routine: z.string().optional(),
  stravaUrl: z.string().url().optional(),
  /** The watch and apps named in the footer. */
  sources: z.array(z.string()).default([]),
});

const segmentSchema = z.object({ leanKg: z.number(), fatKg: z.number() });

export const bodyScanSchema = z.object({
  date: z.string(),
  device: z.string().default("InBody"),
  weightKg: z.number(),
  skeletalMuscleKg: z.number().optional(),
  bodyFatKg: z.number().optional(),
  bodyFatPct: z.number().optional(),
  leanMassKg: z.number().optional(),
  visceralFatLevel: z.number().optional(),
  bmrKcal: z.number().optional(),
  score: z.number().optional(),
  waistHipRatio: z.number().optional(),
  bodyWaterL: z.number().optional(),
  proteinKg: z.number().optional(),
  mineralKg: z.number().optional(),
  /** Segmental analysis: lean and fat mass per body part. */
  segments: z
    .object({
      rightArm: segmentSchema,
      leftArm: segmentSchema,
      trunk: segmentSchema,
      rightLeg: segmentSchema,
      leftLeg: segmentSchema,
    })
    .optional(),
});

export const labResultSchema = z.object({
  /** Canonical id from src/lib/health/markers.ts, or a free-form id. */
  marker: z.string(),
  /** Display name, needed only when `marker` isn't in the catalogue. */
  name: z.string().optional(),
  value: z.number(),
  /** "<" or ">" when the lab reports a value past its test's limit, e.g. CRP "< 5.0". */
  qualifier: z.enum(["<", ">"]).optional(),
  unit: z.string(),
  refLow: z.number().nullable().optional(),
  refHigh: z.number().nullable().optional(),
  hidden: z.boolean().optional(),
});

export const labReportSchema = z.object({
  date: z.string(),
  lab: z.string().optional(),
  fasting: z.boolean().optional(),
  results: z.array(labResultSchema),
});

/** A finished race or event, e.g. Devils Circuit, a Yoddha race, a marathon. */
export const eventSchema = z.object({
  name: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["ocr", "run", "half-marathon", "marathon", "ultra", "triathlon", "cycling", "other"]).default("other"),
  location: z.string().optional(),
  distanceKm: z.number().positive().optional(),
  /** Finish time as H:MM:SS or MM:SS; leave out if there's no official time. */
  finishTime: z
    .string()
    .regex(/^(\d{1,2}:)?\d{1,2}:\d{2}$/)
    .optional(),
  /** For obstacle races: how many obstacles were cleared out of the total. */
  obstacles: z.object({ done: z.number().int(), total: z.number().int() }).optional(),
  category: z.string().optional(),
  /** Free text, e.g. "12 / 340" or "3rd in age group". */
  rank: z.string().optional(),
  url: z.string().url().optional(),
  notes: z.string().optional(),
  splits: z.array(z.object({ label: z.string(), time: z.string() })).optional(),
  /** Paths under public/, e.g. /health/events/2026-11-devils-circuit/1.jpg. Three to five works best. */
  photos: z
    .array(z.object({ src: z.string(), alt: z.string().optional(), caption: z.string().optional() }))
    .max(8)
    .default([]),
});

export type Profile = z.infer<typeof profileSchema>;
export type RaceEvent = z.infer<typeof eventSchema>;
export type BodyScan = z.infer<typeof bodyScanSchema>;
export type LabResult = z.infer<typeof labResultSchema>;
export type LabReport = z.infer<typeof labReportSchema>;
