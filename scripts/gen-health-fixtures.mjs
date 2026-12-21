#!/usr/bin/env node
/**
 * Generates realistic SAMPLE health data in the v1 contract shape
 * (src/lib/health/schema.ts) so the /health page can be built and checked
 * before the homelab sync produces real data.
 *
 *   node scripts/gen-health-fixtures.mjs [end-date]
 *
 * Writes fixtures/health/{days,workouts,meta}.json. Deterministic: the same
 * end date always produces the same files. None of this is real data.
 */
import fs from "node:fs";
import path from "node:path";

const END = process.argv[2] ?? "2026-12-20";
const DAYS = 400;
const OUT = path.join(process.cwd(), "fixtures", "health");

// Small seeded PRNG (mulberry32) so the output is stable between runs.
let seed = 20261220;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const noise = () => (rand() + rand() + rand() - 1.5) / 1.5; // ~[-1, 1], bell-ish
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sun

function clock(minutesAfter6pm) {
  const total = (18 * 60 + Math.round(minutesAfter6pm)) % (24 * 60);
  const h = String(Math.floor(total / 60)).padStart(2, "0");
  const m = String(total % 60).padStart(2, "0");
  return `${h}:${m}`;
}

const epley = (kg, reps) => Math.round(kg * (1 + reps / 30));

// Main lifts per session, with a start → end working weight over the year.
const SESSIONS = {
  1: { title: "Push", lifts: [["Bench Press", 75, 85], ["Overhead Press", 45, 52.5]] },
  3: { title: "Pull", lifts: [["Deadlift", 120, 140], ["Barbell Row", 65, 75]] },
  5: { title: "Legs", lifts: [["Squat", 95, 112.5], ["Romanian Deadlift", 80, 95]] },
};

const days = [];
const workouts = [];
let vo2 = 46.2;
let fatigue = 0;

for (let i = 0; i < DAYS; i++) {
  const date = addDays(END, i - DAYS + 1);
  const t = i / DAYS;
  const wd = weekday(date);
  const weekend = wd === 0 || wd === 6;
  const dayWorkouts = [];

  // --- Training -----------------------------------------------------------
  const skip = rand() < 0.12;
  if (SESSIONS[wd] && !skip) {
    const s = SESSIONS[wd];
    const startMin = 7 * 60 + Math.round(rand() * 40);
    const durationMin = Math.round(55 + rand() * 20);
    const lifts = s.lifts.map(([name, from, to]) => {
      const kg = Math.round((from + (to - from) * t + noise() * 2) / 2.5) * 2.5;
      const reps = 5 + Math.round(rand() * 3);
      return { name, topSet: `${kg}×${reps}`, e1rmKg: epley(kg, reps) };
    });
    dayWorkouts.push({
      id: `h_${date}`,
      source: "hevy",
      start: `${date}T${String(Math.floor(startMin / 60)).padStart(2, "0")}:${String(startMin % 60).padStart(2, "0")}:00+05:30`,
      sport: "strength",
      title: s.title,
      durationMin,
      avgHr: Math.round(112 + noise() * 8),
      maxHr: Math.round(158 + noise() * 10),
      load: Math.round(38 + rand() * 22),
      strength: {
        volumeKg: Math.round((7000 + t * 2500 + noise() * 900) / 10) * 10,
        sets: 16 + Math.round(rand() * 6),
        lifts,
      },
    });
  }

  const isRunDay = (wd === 2 || wd === 4 || wd === 6) && !skip;
  if (isRunDay) {
    const long = wd === 6;
    const km = round1(long ? 10 + rand() * 4.5 : 5 + rand() * 2.5);
    const pace = (long ? 6.2 : 5.8) - t * 0.35 + noise() * 0.15; // min/km
    dayWorkouts.push({
      id: `z_${date}_run`,
      source: "zepp",
      start: `${date}T${long ? "06:10" : "18:40"}:00+05:30`,
      sport: "running",
      durationMin: Math.round(km * pace),
      distanceKm: km,
      avgHr: Math.round((long ? 146 : 152) + noise() * 5),
      maxHr: Math.round(172 + noise() * 6),
      load: Math.round(long ? 105 + rand() * 35 : 55 + rand() * 25),
    });
  }

  if (rand() < 0.22) {
    dayWorkouts.push({
      id: `z_${date}_walk`,
      source: "zepp",
      start: `${date}T19:30:00+05:30`,
      sport: "walking",
      durationMin: Math.round(30 + rand() * 30),
      distanceKm: round1(2.5 + rand() * 2.5),
      avgHr: Math.round(102 + noise() * 6),
      load: Math.round(8 + rand() * 8),
    });
  }

  if (wd === 0 && rand() < 0.3) {
    dayWorkouts.push({
      id: `z_${date}_ride`,
      source: "zepp",
      start: `${date}T07:00:00+05:30`,
      sport: "cycling",
      durationMin: Math.round(50 + rand() * 40),
      distanceKm: round1(18 + rand() * 15),
      avgHr: Math.round(135 + noise() * 6),
      load: Math.round(60 + rand() * 30),
    });
  }

  const load = dayWorkouts.reduce((sum, w) => sum + (w.load ?? 0), 0);
  workouts.push(...dayWorkouts);

  // --- Sleep and recovery --------------------------------------------------
  const missingNight = rand() < 0.03;
  let sleep = null;
  if (!missingNight) {
    const bed = 285 + (weekend ? 30 : 0) + noise() * 35; // minutes after 18:00 (~22:45)
    const totalMin = Math.round(clamp(452 + (weekend ? 25 : 0) + noise() * 40, 330, 560));
    const awake = Math.round(totalMin * (0.04 + rand() * 0.04));
    const deep = Math.round(totalMin * (0.18 + rand() * 0.05));
    const rem = Math.round(totalMin * (0.2 + rand() * 0.06));
    const light = totalMin - deep - rem;
    const score = Math.round(clamp(55 + (totalMin - 400) / 4 + (deep / totalMin - 0.18) * 120 + noise() * 6, 40, 98));
    sleep = {
      start: clock(bed),
      end: clock(bed + totalMin + awake),
      totalMin,
      deep,
      rem,
      light,
      awake,
      score,
    };
  }

  const hrv = rand() < 0.03 ? null : Math.round(50 + 8 * t + Math.sin(i / 9) * 4 + noise() * 7 - fatigue * 0.06);
  const rhr = Math.round(55 - 3 * t + noise() * 2 + fatigue * 0.015);
  const sleepEffect = sleep ? (sleep.score - 75) * 0.35 : -8;
  const readiness =
    hrv === null ? null : Math.round(clamp(84 + (hrv - 54) * 1.8 - (rhr - 53) * 3 + sleepEffect + noise() * 16, 12, 99));

  fatigue = fatigue * 0.6 + load; // yesterday's training lowers today's recovery
  if (i % 9 === 0) vo2 = round1(clamp(vo2 + 0.1 + noise() * 0.25, 44, 52));

  days.push({
    date,
    sleep,
    readiness,
    hrv,
    rhr,
    weightKg: rand() < 0.15 ? null : round1(74 - 2.8 * t + noise() * 0.35),
    steps: Math.round(6500 + rand() * 6500 + (load > 0 ? 2500 : 0)),
    load: load || null,
    vo2max: vo2,
  });
}

const meta = {
  version: 1,
  generatedAt: `${END}T09:00:00+05:30`,
  sources: { zepp: "ok", hevy: "ok", intervals: "ok" },
  lastSync: { zepp: `${END}T08:55:00+05:30`, hevy: `${END}T08:55:00+05:30` },
  heightM: 1.78,
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "days.json"), JSON.stringify(days));
fs.writeFileSync(path.join(OUT, "workouts.json"), JSON.stringify(workouts));
fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify(meta, null, 2));
console.log(`Wrote ${days.length} days and ${workouts.length} workouts ending ${END} to ${OUT}`);
