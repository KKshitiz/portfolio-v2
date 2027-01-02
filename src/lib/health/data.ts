import fs from "fs";
import path from "path";
import YAML from "yaml";
import { z } from "zod";
import {
  bodyScanSchema,
  daySchema,
  eventSchema,
  labReportSchema,
  metaSchema,
  profileSchema,
  workoutSchema,
  type BodyScan,
  type Day,
  type HealthMeta,
  type LabReport,
  type Profile,
  type RaceEvent,
  type Workout,
} from "./schema";

/**
 * Where the daily data comes from.
 *
 * - The site repo's content/health/data: days/workouts/meta JSON that the
 *   "Update health data" GitHub Action copies in from the private
 *   KKshitiz/health-data repo twice a day (the homelab health-sync worker
 *   pushes there at 4 am and 4 pm). The commit triggers the normal Vercel deploy.
 * - HEALTH_DATA_DIR: a local folder instead, e.g. health-sync's data/out.
 * - Fixtures: the SAMPLE files in fixtures/health (scripts/gen-health-fixtures.mjs),
 *   used in `pnpm dev` only when the repo has no data yet, or when
 *   HEALTH_DATA_SOURCE=fixtures.
 *
 * Fixtures are never used in production unless explicitly asked for, so the
 * live page can't show sample numbers as if they were real.
 */

// File reads below carry /*turbopackIgnore*/ so the build doesn't trace the
// whole project into the server bundle. content/health is shipped explicitly
// via outputFileTracingIncludes in next.config.ts; fixtures are dev-only.
const FIXTURES_DIR = path.join(process.cwd(), "fixtures", "health");
const CONTENT_DIR = path.join(process.cwd(), "content", "health");
const REPO_DATA_DIR = path.join(CONTENT_DIR, "data");
/** Optional local folder holding real days/workouts/meta JSON. Takes precedence over everything else. */
const LOCAL_DATA_DIR = process.env.HEALTH_DATA_DIR || null;

const hasRepoData = () => fs.existsSync(/*turbopackIgnore: true*/ path.join(REPO_DATA_DIR, "days.json"));

export function usingFixtures(): boolean {
  const source = process.env.HEALTH_DATA_SOURCE;
  if (source === "fixtures") return true;
  if (source === "repo") return false;
  return process.env.NODE_ENV === "development" && !hasRepoData();
}

export function usingLocalData(): boolean {
  return LOCAL_DATA_DIR !== null;
}

export interface HealthData {
  days: Day[];
  workouts: Workout[];
  meta: HealthMeta;
}

async function loadJson<T>(file: string, schema: z.ZodType<T>): Promise<T | null> {
  try {
    const dir = LOCAL_DATA_DIR ?? (usingFixtures() ? FIXTURES_DIR : REPO_DATA_DIR);
    const raw: unknown = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, file), "utf-8"));

    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      console.warn(`[health] ${file} failed validation:`, parsed.error.issues.slice(0, 3));
      return null;
    }
    return parsed.data;
  } catch (error) {
    console.warn(`[health] failed to load ${file}:`, error);
    return null;
  }
}

/**
 * Daily metrics and workouts. Returns null when the data can't be loaded or
 * doesn't match the contract; the page then renders its empty state instead
 * of failing the build, the same way src/lib/github.ts degrades.
 */
export async function getHealthData(): Promise<HealthData | null> {
  const [days, workouts, meta] = await Promise.all([
    loadJson("days.json", z.array(daySchema)),
    loadJson("workouts.json", z.array(workoutSchema)),
    loadJson("meta.json", metaSchema),
  ]);

  if (!days || !meta) return null;

  return {
    days: [...days].sort((a, b) => a.date.localeCompare(b.date)),
    workouts: [...(workouts ?? [])].sort((a, b) => a.start.localeCompare(b.start)),
    meta,
  };
}

// --- Hand-entered data: content/health (falls back to sample data in dev) ---

function manualDir(sub: string): string | null {
  const real = path.join(CONTENT_DIR, sub);
  if (fs.existsSync(/*turbopackIgnore: true*/ real) && fs.readdirSync(/*turbopackIgnore: true*/ real).some(isYaml)) return real;
  if (usingFixtures()) return path.join(FIXTURES_DIR, "manual", sub);
  return null;
}

const isYaml = (file: string) => file.endsWith(".yaml") || file.endsWith(".yml");

function readYamlCollection<T>(sub: string, schema: z.ZodType<T>): T[] {
  const dir = manualDir(sub);
  if (!dir || !fs.existsSync(/*turbopackIgnore: true*/ dir)) return [];

  return fs
    .readdirSync(/*turbopackIgnore: true*/ dir)
    .filter(isYaml)
    .flatMap((file) => {
      const filePath = path.join(/*turbopackIgnore: true*/ dir, file);
      const parsed = schema.safeParse(
        YAML.parse(fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf-8"))
      );
      if (!parsed.success) {
        console.warn(`[health] skipping ${sub}/${file}:`, parsed.error.issues.slice(0, 3));
        return [];
      }
      return [parsed.data];
    });
}

export function getProfile(): Profile | null {
  const candidates = [path.join(CONTENT_DIR, "profile.yaml")];
  if (usingFixtures()) candidates.push(path.join(FIXTURES_DIR, "manual", "profile.yaml"));

  for (const file of candidates) {
    if (!fs.existsSync(/*turbopackIgnore: true*/ file)) continue;
    const parsed = profileSchema.safeParse(
      YAML.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf-8"))
    );
    if (parsed.success) return parsed.data;
    console.warn(`[health] invalid ${file}:`, parsed.error.issues.slice(0, 3));
  }
  return null;
}

/** Finished races and events, newest first. */
export function getEvents(): RaceEvent[] {
  return readYamlCollection("events", eventSchema).sort((a, b) => b.date.localeCompare(a.date));
}

/** InBody scans, oldest first. */
export function getBodyScans(): BodyScan[] {
  return readYamlCollection("body-scans", bodyScanSchema).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}

/** Blood tests, oldest first. */
export function getLabReports(): LabReport[] {
  return readYamlCollection("labs", labReportSchema).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}
