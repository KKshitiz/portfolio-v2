"use client";

import posthog from "posthog-js";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Hotspot, ScanFrame, SegmentKey, Status } from "@/lib/health/body-map";

/**
 * Interactive body map: a segmented figure coloured from the InBody
 * segmental analysis, plus organ hotspots for the rest of the page's numbers.
 *
 * - The timeline slider is continuous: between two scans every number and
 *   colour is interpolated, so dragging morphs one scan into the next.
 * - "Muscle" colours each part by its lean mass against its own range across
 *   all scans; "Fat" colours it by that part's fat percentage.
 * - A scan line sweeps down the figure the first time it scrolls into view,
 *   and the heart beats at the 60-day resting heart rate.
 *
 * The figure faces the viewer, so the right arm is drawn on the left.
 */

type Mode = "lean" | "fat";
type Selection = { kind: "segment"; key: SegmentKey } | { kind: "spot"; id: string } | null;

const SEGMENT_LABEL: Record<SegmentKey, string> = {
  rightArm: "Right arm",
  leftArm: "Left arm",
  trunk: "Trunk",
  rightLeg: "Right leg",
  leftLeg: "Left leg",
};
const OTHER_SIDE: Partial<Record<SegmentKey, SegmentKey>> = {
  rightArm: "leftArm",
  leftArm: "rightArm",
  rightLeg: "leftLeg",
  leftLeg: "rightLeg",
};

// --- Figure geometry ---------------------------------------------------------
// Two original anatomical figures, front and back, eight heads tall, drawn as
// an ink study on parchment. Each figure is drawn in its own 200-wide frame
// (head top y 20, soles y 421, centre line x 100); only the half left of the
// centre line is defined, and the other half is the same shapes mirrored.

const VIEWBOX = "0 0 430 474";
const FRONT_AT = { x: 15, y: 14 };
const BACK_AT = { x: 215, y: 14 };
const FIG_TOP = 34;
const FIG_H = 401;
const MIRROR = "translate(200 0) scale(-1 1)";

type Region = "arm" | "trunk" | "leg";
interface Muscle {
  name: string;
  region: Region;
  d: string;
}

/** The body's outline, neck to sole (left half), under the muscles: the skin. */
const SKIN =
  "M100 70 L88 70 C84 80 74 87 62 89 C50 89 39 97 37 111 C36 124 34 150 34 172 C34 181 35 186 37 189 C32 205 30 225 30 244 C27 250 27 258 28 262 C30 268 41 268 44 262 C46 256 45 250 42 245 C44 226 49 208 55 191 C59 178 62 160 63 140 L64 129 C67 142 70 160 71 178 C71 188 70 196 69 203 C62 220 58 250 60 282 C61 294 63 302 66 308 C68 313 70 317 70 321 C63 338 62 358 68 374 C71 382 73 390 74 396 C72 404 70 409 68 412 C63 416 65 421 70 421 L82 421 C88 421 92 419 90 414 C88 408 87 402 86 395 C87 386 88 380 89 374 C93 356 92 336 85 322 C87 316 89 312 90 306 C93 290 95 264 96 240 L100 228 Z";

const HAND = "M30 246 L42 246 C45 251 45 257 43 262 C41 266 32 266 29 262 C27 257 27 251 30 246 Z";
const FOREARM_OUTER = "M38 190 C33 204 31 222 31 244 L35 244 C36 224 40 206 46 190 Z";
const FOREARM_INNER = "M46 190 C41 206 37 224 35 244 L41 244 C43 226 49 208 55 192 Z";

/** Front view, left of the centre line: the right side of the body. */
const FRONT: Muscle[] = [
  { name: "Neck", region: "trunk", d: "M88 70 C90 78 94 86 98 92 L100 92 L100 72 C96 73 92 72 88 70 Z" },
  { name: "Trapezius", region: "trunk", d: "M87 72 C84 80 76 86 62 90 C70 92 82 92 94 93 C91 86 88 79 87 72 Z" },
  { name: "Chest", region: "trunk", d: "M100 96 C90 92 76 92 68 95 C61 101 57 110 56 118 C60 127 71 133 84 135 C92 136 97 134 100 130 Z" },
  { name: "Serratus", region: "trunk", d: "M59 123 C62 132 66 140 70 146 L76 143 C72 138 68 132 64 127 Z" },
  { name: "Upper abs", region: "trunk", d: "M89 138 H99 V153 H89 C87 148 87 143 89 138 Z" },
  { name: "Abs", region: "trunk", d: "M89 156 H99 V171 H89 C88 166 88 161 89 156 Z" },
  { name: "Lower abs", region: "trunk", d: "M89 174 H99 V189 H90 C89 184 89 179 89 174 Z" },
  { name: "Lower abs", region: "trunk", d: "M90 192 H99 V222 C95 217 92 208 90 200 Z" },
  {
    name: "Obliques",
    region: "trunk",
    d: "M86 138 C86 160 86 190 88 214 C80 210 74 204 70 196 C70 186 71 176 70 166 C68 158 68 151 72 147 C77 144 82 141 86 138 Z",
  },
  { name: "Deltoid", region: "arm", d: "M64 88 C50 88 39 97 37 111 C36 122 40 131 45 138 C50 126 56 114 66 105 C71 100 72 94 69 90 Z" },
  { name: "Biceps", region: "arm", d: "M60 122 C52 128 47 142 45 156 C44 168 46 178 49 187 C55 182 60 170 62 156 C63 144 63 132 60 122 Z" },
  { name: "Triceps", region: "arm", d: "M44 140 C39 150 36 162 35 174 C35 181 37 186 40 189 C42 178 43 162 44 150 Z" },
  { name: "Forearm", region: "arm", d: FOREARM_OUTER },
  { name: "Forearm", region: "arm", d: FOREARM_INNER },
  { name: "Fist", region: "arm", d: HAND },
  { name: "Hip flexor", region: "leg", d: "M68 205 C64 214 63 224 64 232 L71 226 C70 218 69 211 68 205 Z" },
  { name: "Outer quad", region: "leg", d: "M64 226 C58 250 58 282 65 306 C67 313 72 313 74 307 C71 286 70 256 74 232 Z" },
  { name: "Quad", region: "leg", d: "M76 227 C71 250 71 276 75 298 C77 305 82 305 84 298 C87 276 87 250 85 229 Z" },
  { name: "Inner quad", region: "leg", d: "M87 264 C86 282 84 298 80 308 C84 313 91 311 92 300 C94 288 93 276 87 264 Z" },
  { name: "Adductors", region: "leg", d: "M87 228 C89 238 91 250 92 262 C94 254 96 244 97 234 C94 230 90 228 87 228 Z" },
  { name: "Calf", region: "leg", d: "M68 326 C62 340 62 358 68 374 C72 364 73 346 72 328 Z" },
  { name: "Shin", region: "leg", d: "M74 328 C72 348 73 370 76 392 C78 394 80 393 80 390 C80 370 80 348 79 328 Z" },
  { name: "Calf", region: "leg", d: "M83 324 C90 336 93 354 89 372 C87 378 84 376 84 370 C83 354 82 340 83 324 Z" },
  {
    name: "Foot",
    region: "leg",
    d: "M74 396 L86 396 C87 404 88 410 90 414 C91 419 86 421 80 421 L70 421 C65 421 65 415 70 411 C72 406 73 401 74 396 Z" },
];

/** Back view, left of the centre line: the left side of the body. */
const BACK: Muscle[] = [
  {
    name: "Trapezius",
    region: "trunk",
    d: "M88 70 C86 80 78 88 62 92 C72 98 82 108 88 122 C92 134 96 148 100 162 L100 72 C96 73 92 72 88 70 Z",
  },
  { name: "Rear deltoid", region: "arm", d: "M64 89 C50 89 39 98 37 112 C36 123 40 131 45 138 C51 126 58 115 68 106 C69 100 68 94 64 89 Z" },
  { name: "Upper back", region: "trunk", d: "M69 107 C63 114 61 122 63 130 C70 134 79 134 86 128 C84 118 78 111 69 107 Z" },
  {
    name: "Lats",
    region: "trunk",
    d: "M60 133 C60 150 64 168 70 185 C77 195 86 201 94 205 C93 186 91 168 89 151 C88 142 87 136 87 131 C78 135 68 135 60 133 Z" },
  { name: "Lower back", region: "trunk", d: "M93 164 C93 180 94 194 96 208 L100 210 L100 168 Z" },
  { name: "Glute medius", region: "leg", d: "M70 203 C66 209 64 215 64 222 C68 214 73 209 80 206 Z" },
  { name: "Glutes", region: "leg", d: "M100 210 C92 204 78 204 69 211 C62 222 62 240 67 252 C76 260 92 260 100 254 Z" },
  { name: "Outer hamstring", region: "leg", d: "M66 256 C62 276 64 298 70 312 C73 315 77 313 77 308 C75 290 75 272 77 260 Z" },
  { name: "Inner hamstring", region: "leg", d: "M79 260 C77 278 78 296 81 310 C84 314 89 312 91 306 C93 290 94 274 95 260 Z" },
  { name: "Calf", region: "leg", d: "M68 322 C61 338 62 356 70 372 C74 366 76 350 76 328 Z" },
  { name: "Calf", region: "leg", d: "M78 326 C78 348 80 366 84 374 C91 362 93 344 89 326 Z" },
  { name: "Achilles", region: "leg", d: "M72 374 C74 384 76 392 77 398 L84 398 C84 390 84 382 84 376 Z" },
  { name: "Heel", region: "leg", d: "M74 400 L86 400 C87 408 87 415 86 421 L74 421 C73 415 73 408 74 400 Z" },
  { name: "Triceps", region: "arm", d: "M47 136 C40 148 36 162 36 176 C37 182 40 186 43 189 C50 180 55 168 58 154 C59 144 56 138 47 136 Z" },
  { name: "Forearm", region: "arm", d: FOREARM_OUTER },
  { name: "Forearm", region: "arm", d: FOREARM_INNER },
  { name: "Fist", region: "arm", d: HAND },
];

/** Fibres and landmarks, faint ink over each view's muscles. */
const FRONT_FIBERS = [
  "M72 104 C80 112 90 118 99 120 M68 112 C78 122 90 127 99 128",
  "M52 100 C48 108 46 116 47 124",
  "M54 140 C52 152 52 164 52 176",
  "M76 156 C77 170 78 186 80 200 M72 162 C73 176 75 190 78 204",
  "M67 246 C66 266 68 284 70 298 M80 244 C79 262 80 280 81 292",
  "M29 256 C33 258 39 258 44 256 M35 247 C35 251 35 253 36 256 M40 247 C40 251 40 253 40 256",
];
const BACK_FIBERS = [
  "M78 96 C84 104 90 112 94 122 M84 92 C90 102 95 114 98 128",
  "M66 144 C70 160 76 176 84 192 M74 140 C78 156 82 172 88 186",
  "M76 222 C80 236 88 246 96 250",
  "M70 274 C70 290 72 302 74 308 M86 272 C85 288 86 300 88 306",
  "M29 256 C33 258 39 258 44 256",
];

/** Bare skin and bone, drawn in ink only: head, ears and knees. */
const FRONT_BARE = [
  "M83 46 C80 45 79 50 81 54 C82 56 83 57 84 56",
  "M72 318 C72 310 84 310 84 318 C84 326 72 326 72 318 Z",
];
const BACK_BARE = [
  "M83 46 C80 45 79 50 81 54 C82 56 83 57 84 56",
  "M72 316 C76 320 82 320 86 316",
];

/** Top edge of each part, used to time the sweep and the washes. */
const SEGMENT_TOP: Record<SegmentKey, number> = { trunk: 84, rightArm: 103, leftArm: 103, rightLeg: 218, leftLeg: 218 };
const SWEEP_MS = 1800;

/** Labels written to the left of their dot, so neighbours don't collide. */
const NOTE_LEFT = new Set(["liver", "blood"]);

/** Leonardo's own labels, in Italian, beside each hotspot. */
const SPOT_NOTE: Record<string, string> = {
  brain: "cervello",
  thyroid: "gola",
  heart: "cuore",
  liver: "fegato",
  kidneys: "reni",
  gut: "ventre",
  blood: "sangue",
};

// --- Colour ------------------------------------------------------------------

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): string => {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, Math.max(0, t))));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
};
const ramp = (stops: RGB[], t: number) => {
  const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
};
// Blue ramp from the page's training heatmap; status colours for fat.
const LEAN_STOPS = ["#0e3d7e", "#1b64be", "#338ced", "#84b9f3"].map(hex);
const FAT_STOPS = ["#0aac23", "#fbb315", "#dc3c3d"].map(hex);
/** Segment fat % mapped onto the fat ramp: 10% green, 20% amber, 30% red. */
const FAT_RANGE = [10, 30] as const;

const STATUS_COLOR: Record<Status, string> = {
  good: "var(--status-good)",
  warn: "var(--status-warning)",
  bad: "var(--status-critical)",
};

const fatPct = (s: { leanKg: number; fatKg: number }) => (100 * s.fatKg) / (s.leanKg + s.fatKg);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const kg = (v: number) => `${v.toFixed(v < 10 ? 2 : 1)} kg`;

/** A scan frame at a fractional position on the timeline. */
function frameAt(frames: ScanFrame[], pos: number) {
  const i = Math.min(frames.length - 1, Math.max(0, Math.floor(pos)));
  const j = Math.min(frames.length - 1, i + 1);
  const t = pos - i;
  const a = frames[i];
  const b = frames[j];
  const num = (x: number | null, y: number | null) => (x == null || y == null ? (x ?? y) : lerp(x, y, t));
  const segments = Object.fromEntries(
    (Object.keys(a.segments) as SegmentKey[]).map((k) => [
      k,
      { leanKg: lerp(a.segments[k].leanKg, b.segments[k].leanKg, t), fatKg: lerp(a.segments[k].fatKg, b.segments[k].fatKg, t) },
    ])
  ) as ScanFrame["segments"];
  return {
    weightKg: lerp(a.weightKg, b.weightKg, t),
    bodyFatPct: num(a.bodyFatPct, b.bodyFatPct),
    skeletalMuscleKg: num(a.skeletalMuscleKg, b.skeletalMuscleKg),
    segments,
  };
}

// --- Component ---------------------------------------------------------------

export function BodyMap({ frames, spots, rhr }: { frames: ScanFrame[]; spots: Hotspot[]; rhr: number | null }) {
  const last = frames.length - 1;
  const [pos, setPos] = useState(last);
  const [mode, setMode] = useState<Mode>("lean");
  const [hover, setHover] = useState<Selection>(null);
  const [muscle, setMuscle] = useState<string | null>(null);
  const [pinned, setPinned] = useState<Selection>(null);
  const [playing, setPlaying] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const tween = useRef<number | null>(null);

  const selection = hover ?? pinned;
  const frame = useMemo(() => frameAt(frames, pos), [frames, pos]);
  const index = Math.round(pos);

  // Lean range of each part across all scans, so the colours show change over time.
  const leanRange = useMemo(() => {
    const out = {} as Record<SegmentKey, [number, number]>;
    for (const k of Object.keys(frames[0].segments) as SegmentKey[]) {
      const values = frames.map((f) => f.segments[k].leanKg);
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      // Pad the range so the smallest reading isn't drawn at the darkest stop.
      const pad = Math.max((hi - lo) * 0.35, hi * 0.01);
      out[k] = [lo - pad, hi + pad];
    }
    return out;
  }, [frames]);

  const colorOf = (k: SegmentKey) => {
    const s = frame.segments[k];
    if (mode === "fat") return ramp(FAT_STOPS, (fatPct(s) - FAT_RANGE[0]) / (FAT_RANGE[1] - FAT_RANGE[0]));
    const [lo, hi] = leanRange[k];
    return ramp(LEAN_STOPS, (s.leanKg - lo) / (hi - lo));
  };

  // Scan sweep the first time the figure scrolls into view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setScanned(true);
        if (still) return;
        setSweeping(true);
        window.setTimeout(() => setSweeping(false), SWEEP_MS + 200);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /** Ease the timeline to a position, e.g. after a click on a date. */
  const glideTo = (target: number, ms = 700) => {
    if (tween.current) cancelAnimationFrame(tween.current);
    const from = pos;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      setPos(from + (target - from) * eased);
      if (t < 1) tween.current = requestAnimationFrame(step);
      else tween.current = null;
    };
    tween.current = requestAnimationFrame(step);
  };

  // Play through every scan from the first.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const perScan = 1100;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(last, (now - start) / perScan);
      setPos(p);
      if (p < last) raf = requestAnimationFrame(step);
      else setPlaying(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, last]);

  const select = (next: Selection) => {
    // A second click on the pinned part unpins it, which is not a selection.
    if (next && JSON.stringify(pinned) !== JSON.stringify(next)) {
      posthog.capture("body_map_part_selected", {
        selection_type: next.kind,
        part: next.kind === "segment" ? next.key : next.id,
        mode,
      });
    }
    setPinned((cur) => (cur && next && JSON.stringify(cur) === JSON.stringify(next) ? null : next));
  };

  const segmentProps = (k: SegmentKey, focusable = true) => {
    const active = selection?.kind === "segment" && selection.key === k;
    const dimmed = selection != null && !active;
    return {
      role: focusable ? ("button" as const) : undefined,
      tabIndex: focusable ? 0 : undefined,
      "aria-hidden": focusable ? undefined : true,
      "aria-label": `${SEGMENT_LABEL[k]}: ${kg(frame.segments[k].leanKg)} lean, ${kg(frame.segments[k].fatKg)} fat`,
      "aria-pressed": pinned?.kind === "segment" && pinned.key === k,
      className: "body-part",
      "data-active": active || undefined,
      style: {
        fill: colorOf(k),
        fillOpacity: !scanned ? 0 : active ? 0.72 : dimmed ? 0.14 : 0.42,
        transitionDelay: sweeping ? `${700 + ((SEGMENT_TOP[k] - FIG_TOP) / FIG_H) * (SWEEP_MS - 400)}ms` : "0ms",
      },
      onPointerEnter: () => setHover({ kind: "segment", key: k }),
      onPointerLeave: () => setHover(null),
      onFocus: () => setHover({ kind: "segment", key: k }),
      onBlur: () => setHover(null),
      onClick: () => select({ kind: "segment", key: k }),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          select({ kind: "segment", key: k });
        }
      },
    };
  };

  const muscleShapes = (muscles: Muscle[], region: Region) =>
    muscles
      .filter((m) => m.region === region)
      .map((m, i) => (
        <path
          key={`${m.name}-${i}`}
          d={m.d}
          pathLength={1}
          className="muscle ink-line"
          onPointerEnter={() => setMuscle(m.name)}
          onPointerLeave={() => setMuscle(null)}
        />
      ));

  /** One view: muscles tinted by segment, then the ink-only parts on top. */
  const figure = (view: "front" | "back") => {
    const muscles = view === "front" ? FRONT : BACK;
    const at = view === "front" ? FRONT_AT : BACK_AT;
    // Facing the viewer, the body's right side is on the left; from behind, it's on the right.
    const sides =
      view === "front"
        ? ([
            { mirrored: false, arm: "rightArm", leg: "rightLeg" },
            { mirrored: true, arm: "leftArm", leg: "leftLeg" },
          ] as const)
        : ([
            { mirrored: false, arm: "leftArm", leg: "leftLeg" },
            { mirrored: true, arm: "rightArm", leg: "rightLeg" },
          ] as const);
    // Only the front view takes keyboard focus, so each segment is one stop.
    const focus = view === "front";
    return (
      <g transform={`translate(${at.x} ${at.y})`}>
        <g pointerEvents="none" filter="url(#quill)">
          {[false, true].map((mirrored) => (
            <path key={String(mirrored)} d={SKIN} transform={mirrored ? MIRROR : undefined} pathLength={1} className="skin ink-line" />
          ))}
          <ellipse cx="100" cy="46" rx="17" ry="24" pathLength={1} className="skin ink-line" />
        </g>
        <g {...segmentProps("trunk", focus)}>
          {[false, true].map((mirrored) => (
            <g key={String(mirrored)} transform={mirrored ? MIRROR : undefined}>
              {muscleShapes(muscles, "trunk")}
            </g>
          ))}
        </g>
        {sides.map(({ mirrored, arm, leg }) => (
          <g key={arm} transform={mirrored ? MIRROR : undefined}>
            <g {...segmentProps(arm, focus)}>{muscleShapes(muscles, "arm")}</g>
            <g {...segmentProps(leg, focus)}>{muscleShapes(muscles, "leg")}</g>
          </g>
        ))}
        <g pointerEvents="none" fill="none" className="ink" filter="url(#quill)">
          {[false, true].map((mirrored) => (
            <g key={String(mirrored)} transform={mirrored ? MIRROR : undefined}>
              {(view === "front" ? FRONT_BARE : BACK_BARE).map((d) => (
                <path key={d} d={d} pathLength={1} className="ink-line" />
              ))}
              {(view === "front" ? FRONT_FIBERS : BACK_FIBERS).map((d) => (
                <path key={d} d={d} pathLength={1} className="ink-line ink-faint" />
              ))}
            </g>
          ))}
          {view === "back" && (
            <path d="M92 26 C96 22 104 22 108 26 M90 34 C96 30 104 30 110 34" pathLength={1} className="ink-line ink-faint" />
          )}
          {view === "front" && <circle cx="100" cy="178" r="1.4" className="ink-navel" />}
        </g>
      </g>
    );
  };

  const beat = rhr ? `${(60 / rhr).toFixed(3)}s` : "1s";

  return (
    <div ref={rootRef} className="grid gap-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:items-center">
      <div className="flex flex-col items-center gap-5">
        <div className="parchment w-full max-w-[560px]">
        <svg
          viewBox={VIEWBOX}
          className="body-map block h-auto w-full overflow-hidden"
          data-scanned={scanned || undefined}
          aria-label="Body map. Choose a body part or a dot for details."
        >
          <defs>
            {/* Paper grain and a slight tremor in the ink, like a quill line. */}
            <filter id="paper-grain" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
              <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.09 0" />
            </filter>
            <filter id="quill" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7" />
              <feDisplacementMap in="SourceGraphic" scale="1.6" />
            </filter>
            <linearGradient id="body-sweep" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--sanguine)" stopOpacity="0" />
              <stop offset="0.85" stopColor="var(--sanguine)" stopOpacity="0.12" />
              <stop offset="1" stopColor="var(--sanguine)" stopOpacity="0.55" />
            </linearGradient>
            <radialGradient id="body-glow">
              <stop offset="0" stopColor="var(--sanguine)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--sanguine)" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="430" height="474" filter="url(#paper-grain)" />

          {/* Construction: the eight head-heights, numbered in the margin. */}
          <g className="ink-construct" fill="none" filter="url(#quill)">
            {Array.from({ length: 9 }, (_, i) => {
              const y = FIG_TOP + (FIG_H / 8) * i;
              return <path key={i} d={`M8 ${y} H422`} pathLength={1} className="ink-line ink-rule" />;
            })}
            <path d={`M115 ${FIG_TOP - 8} V${FIG_TOP + FIG_H + 6} M315 ${FIG_TOP - 8} V${FIG_TOP + FIG_H + 6}`} pathLength={1} className="ink-line ink-rule" />
            <g className="ink-ticks">
              {["I", "II", "III", "IV", "V", "VI", "VII", "VIII"].map((n, i) => (
                <text key={n} x="10" y={FIG_TOP + (FIG_H / 8) * (i + 0.5) + 3} className="ink-numeral">
                  {n}
                </text>
              ))}
            </g>
          </g>

          {figure("front")}
          {figure("back")}

          <g pointerEvents="none" className="ink">
            <text x="115" y="452" textAnchor="middle" className="ink-caption">dinanzi</text>
            <text x="315" y="452" textAnchor="middle" className="ink-caption">di dietro</text>
            {/* Leonardo wrote his notes in mirror script. */}
            <text x="215" y="467" transform="translate(430 0) scale(-1 1)" textAnchor="middle" className="ink-script">
              tanto apre l’omo nelle braccia quanto è la sua altezza
            </text>
          </g>

          {sweeping && (
            <g className="body-sweep" style={{ animationDuration: `${SWEEP_MS}ms` }}>
              <rect x="0" y="-40" width="430" height="40" fill="url(#body-sweep)" />
              <line x1="0" x2="430" y1="0" y2="0" stroke="var(--sanguine)" strokeWidth="0.8" />
            </g>
          )}

          {spots.map((spot) => {
            const active = selection?.kind === "spot" && selection.id === spot.id;
            const isHeart = spot.id === "heart";
            return (
              <g
                key={spot.id}
                role="button"
                tabIndex={0}
                aria-label={spot.label}
                aria-pressed={pinned?.kind === "spot" && pinned.id === spot.id}
                className="body-spot"
                data-active={active || undefined}
                transform={`translate(${spot.x} ${spot.y})`}
                style={{ ["--beat" as string]: beat }}
                onPointerEnter={() => setHover({ kind: "spot", id: spot.id })}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover({ kind: "spot", id: spot.id })}
                onBlur={() => setHover(null)}
                onClick={() => select({ kind: "spot", id: spot.id })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    select({ kind: "spot", id: spot.id });
                  }
                }}
              >
                <circle r="13" fill="transparent" />
                {isHeart ? (
                  <>
                    <circle r="12" fill="url(#body-glow)" className="heart-glow" />
                    <circle r="5" className="heart-ring" />
                    <path
                      className="heart-icon"
                      d="M0 4.6 C-6 0.6 -6.4 -3.4 -3.6 -4.6 C-2 -5.2 -0.6 -4.4 0 -3 C0.6 -4.4 2 -5.2 3.6 -4.6 C6.4 -3.4 6 0.6 0 4.6 Z"
                    />
                  </>
                ) : (
                  <>
                    <circle r="3.4" className="spot-ring" />
                    <circle r="2.6" className="spot-dot" />
                  </>
                )}
                {SPOT_NOTE[spot.id] && (
                  <text
                    x={NOTE_LEFT.has(spot.id) ? -9 : 9}
                    y="3.5"
                    textAnchor={NOTE_LEFT.has(spot.id) ? "end" : "start"}
                    className="spot-note"
                  >
                    {SPOT_NOTE[spot.id]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        </div>

        <Controls
          frames={frames}
          pos={pos}
          index={index}
          mode={mode}
          playing={playing}
          onMode={setMode}
          onScrub={(p) => {
            if (tween.current) cancelAnimationFrame(tween.current);
            setPlaying(false);
            setPos(p);
          }}
          onSettle={() => glideTo(Math.round(pos), 250)}
          onJump={(i) => {
            setPlaying(false);
            glideTo(i);
          }}
          onPlay={() => {
            if (!playing) posthog.capture("body_map_timeline_played", { mode, scan_count: frames.length });
            setPos(0);
            setPlaying((p) => !p);
          }}
        />
      </div>

      <Detail
        frames={frames}
        frame={frame}
        index={index}
        selection={selection}
        muscle={hover?.kind === "segment" ? muscle : null}
        spots={spots}
        mode={mode}
        colorOf={colorOf}
      />
    </div>
  );
}

// --- Controls ----------------------------------------------------------------

function Controls({
  frames,
  pos,
  index,
  mode,
  playing,
  onMode,
  onScrub,
  onSettle,
  onJump,
  onPlay,
}: {
  frames: ScanFrame[];
  pos: number;
  index: number;
  mode: Mode;
  playing: boolean;
  onMode: (m: Mode) => void;
  onScrub: (p: number) => void;
  onSettle: () => void;
  onJump: (i: number) => void;
  onPlay: () => void;
}) {
  const last = frames.length - 1;
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Colour by" className="body-toggle" data-mode={mode}>
          <span className="body-toggle-thumb" aria-hidden />
          {(["lean", "fat"] as const).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => onMode(m)}>
              {m === "lean" ? "Muscle" : "Fat"}
            </button>
          ))}
        </div>
        {last > 0 && (
          <button
            onClick={onPlay}
            className="kicker rounded-full border border-border px-3 py-1.5 transition-colors hover:border-border-strong hover:text-foreground"
            aria-label={playing ? "Pause timeline" : "Play through every scan"}
          >
            {playing ? "❚❚ Pause" : "▶ Play"}
          </button>
        )}
      </div>

      {last > 0 && (
        <div>
          <input
            type="range"
            min={0}
            max={last}
            step={0.001}
            value={pos}
            onChange={(e) => onScrub(Number(e.target.value))}
            onPointerUp={onSettle}
            onKeyUp={onSettle}
            className="body-range w-full"
            aria-label="Scan date"
            aria-valuetext={frames[index].label}
            style={{ ["--fill" as string]: `${(pos / last) * 100}%` }}
          />
          <div className="relative mt-2 h-4">
            {frames.map((f, i) => (
              <button
                key={f.date}
                onClick={() => onJump(i)}
                className={`absolute -translate-x-1/2 whitespace-nowrap text-[11px] tabular-nums transition-colors ${
                  i === index ? "text-foreground" : "text-subtle hover:text-muted"
                }`}
                style={{ left: `${(i / last) * 100}%` }}
              >
                {f.label.replace(/, \d{4}$/, "")}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 text-[11px] text-subtle">
        <span>{mode === "lean" ? "Less" : "10%"}</span>
        <span
          className="h-1.5 flex-1 rounded-full"
          style={{
            background: `linear-gradient(90deg, ${(mode === "lean" ? LEAN_STOPS : FAT_STOPS)
              .map((c) => `rgb(${c.join(" ")})`)
              .join(", ")})`,
          }}
        />
        <span>{mode === "lean" ? "More muscle" : "30% fat"}</span>
      </div>
    </div>
  );
}

// --- Detail panel ------------------------------------------------------------

function Detail({
  frames,
  frame,
  index,
  selection,
  muscle,
  spots,
  mode,
  colorOf,
}: {
  frames: ScanFrame[];
  frame: ReturnType<typeof frameAt>;
  index: number;
  selection: Selection;
  muscle: string | null;
  spots: Hotspot[];
  mode: Mode;
  colorOf: (k: SegmentKey) => string;
}) {
  const first = frames[0];
  const key = selection ? (selection.kind === "segment" ? selection.key : selection.id) : "overview";

  let body: React.ReactNode;
  if (selection?.kind === "spot") {
    const spot = spots.find((s) => s.id === selection.id)!;
    body = (
      <>
        <Heading kicker="Hotspot" title={spot.label} />
        <dl className="divide-y divide-border">
          {spot.lines.map((line) => (
            <div key={line.label} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="flex items-center gap-2 text-sm text-muted">
                {line.status && (
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: STATUS_COLOR[line.status] }}
                    aria-label={line.status === "good" ? "in range" : "out of range"}
                  />
                )}
                {line.label}
              </dt>
              <dd className="text-sm tabular-nums">{line.value}</dd>
            </div>
          ))}
        </dl>
        {spot.note && <p className="mt-4 text-xs text-subtle">{spot.note}</p>}
      </>
    );
  } else if (selection?.kind === "segment") {
    const k = selection.key;
    const s = frame.segments[k];
    const other = OTHER_SIDE[k];
    const base = first.segments[k];
    const leanDelta = s.leanKg - base.leanKg;
    const fatDelta = s.fatKg - base.fatKg;
    const balance = other ? ((s.leanKg - frame.segments[other].leanKg) / frame.segments[other].leanKg) * 100 : null;
    const share = (s.leanKg / Object.values(frame.segments).reduce((sum, x) => sum + x.leanKg, 0)) * 100;
    body = (
      <>
        <Heading kicker={muscle ? `Segment · ${muscle}` : "Segment"} title={SEGMENT_LABEL[k]} swatch={colorOf(k)} />
        <div className="grid grid-cols-2 gap-3">
          <Big label="Lean mass" value={kg(s.leanKg)} delta={index > 0 ? leanDelta : null} good="up" />
          <Big label="Fat mass" value={kg(s.fatKg)} delta={index > 0 ? fatDelta : null} good="down" />
        </div>
        <dl className="mt-4 divide-y divide-border text-sm">
          <Row label="Fat in this part" value={`${fatPct(s).toFixed(1)}%`} />
          <Row label="Share of limb and trunk lean mass" value={`${share.toFixed(0)}%`} />
          {balance != null && other && (
            <Row
              label={`vs ${SEGMENT_LABEL[other].toLowerCase()}`}
              value={Math.abs(balance) < 1 ? "Balanced" : `${balance > 0 ? "+" : "−"}${Math.abs(balance).toFixed(1)}% lean`}
            />
          )}
        </dl>
        <p className="mt-4 text-xs text-subtle">
          {index > 0 ? `Change since ${first.label}. ` : ""}
          {mode === "lean"
            ? "Brighter blue means more lean mass than in my other scans."
            : "Colour shows the share of this part that is fat."}
        </p>
      </>
    );
  } else {
    body = (
      <>
        <Heading kicker="InBody scan" title={frames[index].label} />
        <div className="grid grid-cols-3 gap-3">
          <Big label="Weight" value={`${frame.weightKg.toFixed(1)} kg`} />
          {frame.bodyFatPct != null && <Big label="Body fat" value={`${frame.bodyFatPct.toFixed(1)}%`} />}
          {frame.skeletalMuscleKg != null && <Big label="Muscle" value={`${frame.skeletalMuscleKg.toFixed(1)} kg`} />}
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:gap-x-6">
          {(Object.keys(frame.segments) as SegmentKey[]).map((k) => (
            <li key={k} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 whitespace-nowrap text-muted">
                <span className="size-2 shrink-0 rounded-full transition-colors" style={{ background: colorOf(k) }} />
                {SEGMENT_LABEL[k]}
              </span>
              <span className="whitespace-nowrap tabular-nums">
                {mode === "lean" ? kg(frame.segments[k].leanKg) : `${fatPct(frame.segments[k]).toFixed(0)}%`}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs leading-relaxed text-subtle">
          Choose a body part for its muscle and fat, or a dot for the heart, brain, organs and blood. Drag the timeline to
          watch the scans change.
        </p>
      </>
    );
  }

  return (
    <div key={key} className="body-detail min-w-0" aria-live="polite">
      {body}
    </div>
  );
}

function Heading({ kicker, title, swatch }: { kicker: string; title: string; swatch?: string }) {
  return (
    <div className="mb-5">
      <p className="kicker">{kicker}</p>
      <h3 className="mt-1 flex items-center gap-2.5 text-2xl font-medium tracking-tight">
        {swatch && <span className="size-3 rounded-full" style={{ background: swatch }} />}
        {title}
      </h3>
    </div>
  );
}

function Big({
  label,
  value,
  delta,
  good,
}: {
  label: string;
  value: string;
  delta?: number | null;
  good?: "up" | "down";
}) {
  const better = delta != null && good ? (good === "up" ? delta > 0 : delta < 0) : null;
  return (
    <div className="rounded-xl border border-border px-3.5 py-3">
      <p className="text-[11px] text-subtle">{label}</p>
      <p className="mt-1 whitespace-nowrap text-lg tabular-nums sm:text-xl">{value}</p>
      {delta != null && Math.abs(delta) >= 0.005 && (
        <p className="mt-0.5 text-[11px] tabular-nums" style={{ color: better ? "var(--status-good)" : "var(--muted)" }}>
          {delta > 0 ? "+" : "−"}
          {Math.abs(delta).toFixed(2)} kg
        </p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
