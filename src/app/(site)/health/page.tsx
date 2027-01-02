import type { Metadata } from "next";
import { buildMetadata, ogImagePath } from "@/lib/seo";
import { ActivityFeed, InfoTip, LiftList, MetricHeader, SportList } from "@/components/health/blocks";
import { BloodPanel, BodyPanel } from "@/components/health/biomarkers";
import { BodyMap } from "@/components/health/body-map";
import { EventHighlights } from "@/components/health/events";
import { BAND_COLOR, BAND_LABEL, BandLegend, ReadinessBars, TrainingHeatmap } from "@/components/health/calendar-grids";
import { DailyColumns } from "@/components/health/daily-columns";
import { EmptyChart, LineChart } from "@/components/health/line-chart";
import { BedtimeChart, SleepColumns, StageBar } from "@/components/health/sleep-charts";
import { HealthTooltip } from "@/components/health/tooltip";
import { PageHeader, rise } from "@/components/page-header";
import { SectionViewTracker } from "@/components/section-view-tracker";
import { TrackedLink } from "@/components/tracked-link";
import { getBodyScans, getEvents, getHealthData, getLabReports, getProfile } from "@/lib/health/data";
import { ageAt, metricInfo, type Person } from "@/lib/health/norms";
import { hotspots, scanFrames } from "@/lib/health/body-map";
import { formatClock, formatDay, formatDelta, formatDuration, formatLongDay, formatNumber, formatSyncTime } from "@/lib/health/format";
import {
  addDays,
  bySport,
  heatmap,
  lastNDays,
  latest,
  liftProgress,
  mean,
  readinessBand,
  readinessCounts,
  sleepSummary,
  sportLabel,
  trainingTotals,
  weightSeries,
  workoutDate,
  workoutsSince,
  type ReadinessBand,
} from "@/lib/health/stats";
import type { Day } from "@/lib/health/schema";

export const metadata: Metadata = buildMetadata({
  title: "Health",
  description: "My sleep, recovery, training and biomarkers, updated automatically from my watch and apps.",
  path: "/health",
  image: ogImagePath("page", "health"),
  // Stays out of search (and out of src/app/sitemap.ts) until the real data feed is live.
  noindex: true,
});

// Fully static: the daily data, body scans, labs and events all live in the
// repo, and the twice-daily data commit (and any content edit) triggers a deploy. The page
// can be days older than the visitor's clock, so readings carry their own date,
// never "today" or "last night".

export default async function HealthPage() {
  const [data, profile, scans, labs] = await Promise.all([
    getHealthData(),
    Promise.resolve(getProfile()),
    Promise.resolve(getBodyScans()),
    Promise.resolve(getLabReports()),
  ]);
  const events = getEvents();
  const kmRaced = events.reduce((sum, e) => sum + (e.distanceKm ?? 0), 0);
  const person = personOf(profile, data?.days.at(-1)?.date);

  const frames = scanFrames(scans);
  const days = data?.days ?? [];
  const recentRhr = days.length ? mean(lastNDays(days, 60, days.at(-1)!.date).map((d) => d.rhr)) : null;

  const highlights = events.length > 0 && <EventHighlights events={events} kmRaced={kmRaced} />;

  const biomarkers = (
    <>
      {frames.length > 0 && (
        <Tile title="Body map" note="Tap to explore" className="md:col-span-6">
          <BodyMap
            frames={frames}
            spots={hotspots({ days, labs, latestScan: scans.at(-1) })}
            rhr={recentRhr}
          />
        </Tile>
      )}
      {(scans.length > 0 || profile) && (
        <Tile title="Body" note={scans.length ? `${scans.length} scans` : undefined} className="md:col-span-6">
          <BodyPanel
            scans={scans}
            profile={profile}
            weightKg={data ? latestWeight(data.days, scans) : null}
            person={person}
          />
        </Tile>
      )}
      {labs.length > 0 && <BloodPanel reports={labs} />}
    </>
  );

  return (
    <div data-wide data-health-root className="flex flex-col gap-10">
      <HealthTooltip />
      <SectionViewTracker event="health_section_viewed" />

      {data ? (
        <Daily data={data} profile={profile} scans={scans} person={person} highlights={highlights}>
          {biomarkers}
        </Daily>
      ) : (
        <>
          <NoData />
          {highlights}
          <Grid>{biomarkers}</Grid>
        </>
      )}

      <footer className="max-w-2xl text-xs leading-relaxed text-subtle">
        {data && <p>Last synced {formatSyncTime(data.meta.generatedAt)}.</p>}
        <p>
          Sleep, recovery, steps and runs come from{" "}
          {profile?.sources.length ? profile.sources.join(", ") : "my watch and apps"}, pulled twice a day by a
          small job on my home server. Body scans and blood tests are added by hand. Not medical advice.
          {profile?.stravaUrl && (
            <>
              {" "}
              Runs are also on{" "}
              <TrackedLink
                event="social_profile_clicked"
                properties={{ platform: "Strava", location: "health" }}
                href={profile.stravaUrl}
                className="underline underline-offset-2 hover:text-foreground"
              >
                Strava
              </TrackedLink>
              .
            </>
          )}
        </p>
      </footer>
    </div>
  );
}

function Daily({
  data,
  profile,
  scans,
  person,
  highlights,
  children,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getHealthData>>>;
  profile: ReturnType<typeof getProfile>;
  scans: ReturnType<typeof getBodyScans>;
  person: Person;
  highlights: React.ReactNode;
  children: React.ReactNode;
}) {
  const { days, workouts } = data;
  const end = days[days.length - 1].date;
  // The gym log can be newer than the last watch day, so training runs up to the sync.
  const syncedOn = data.meta.generatedAt.slice(0, 10);
  const trainingEnd = syncedOn > end ? syncedOn : end;

  const days14 = lastNDays(days, 14, end);
  const days60 = lastNDays(days, 60, end);
  const days182 = lastNDays(days, 182, end);
  const days365 = lastNDays(days, 365, end);
  const year = workoutsSince(workouts, addDays(trainingEnd, -364));
  const weekStart = addDays(trainingEnd, -6);
  const week = workoutsSince(workouts, weekStart);
  const weekRange = `${formatDay(weekStart)} – ${formatDay(trainingEnd)}`;

  const sleep = sleepSummary(days60);
  const lastSleep = latest(days, "sleep");
  const readiness = latest(days, "readiness");
  const hrv = latest(days, "hrv");
  const rhr = latest(days, "rhr");
  // A body scan can be newer than the last sync; run the weight series up to it.
  const lastScanDate = scans.at(-1)?.date;
  const weightEnd = lastScanDate && lastScanDate > end ? lastScanDate : end;
  const weightPoints = weightSeries(days, scans, 365, weightEnd);
  const weightReadings = weightPoints.filter((p): p is { date: string; value: number } => p.value !== null);
  const weight = weightReadings.at(-1) ?? null;
  const lastScan = scans.at(-1);
  const vo2 = latest(days, "vo2max");
  const counts = readinessCounts(days182);
  const totals = trainingTotals(year);
  const weekTotals = trainingTotals(week);
  const lifts = liftProgress(year).slice(0, 6);
  const info = (key: Parameters<typeof metricInfo>[0]) => metricInfo(key, person);

  // The newest day's steps can be a running total, so averages use the days before it.
  const steps = latest(days, "steps");
  const steps7 = steps ? mean(lastNDays(days, 7, addDays(steps.date, -1)).map((d) => d.steps)) : null;
  const steps60 = mean(days60.slice(0, -1).map((d) => d.steps));
  const stepsMax = Math.max(0, ...days14.map((d) => d.steps ?? 0));

  const firstOf = (arr: typeof days, key: "hrv" | "rhr") => mean(arr.slice(0, 7).map((d) => d[key]));
  const since = formatDay(days182[0].date);
  const hrvStart = firstOf(days182, "hrv");
  const rhrStart = firstOf(days182, "rhr");
  const weightStart = weightReadings.length > 1 ? weightReadings[0] : null;
  // Scans weeks apart: draw a line through the readings instead of a 7-day average.
  const sparseWeight = weightReadings.length < weightPoints.length / 2;
  const band = readiness ? readinessBand(readiness.value) : null;

  return (
    <>
      <PageHeader
        section="/health"
        label={`Health · Updated ${formatLongDay(syncedOn)}`}
        title="Sleep, recovery and training"
        intro={profile?.routine}
      />

      {highlights}

      <Grid>
        {/* --- Latest readings, at a glance -------------------------------------------- */}
        <div className="tile rise min-h-[22rem] md:col-span-2 md:row-span-2 md:p-8" style={rise(3)}>
          <Kicker label="Readiness" info={info("readiness")} right={readiness ? formatDay(readiness.date) : undefined} />
          <div className="mt-8 flex items-end gap-3">
            <span className="font-serif text-7xl leading-none tracking-tighter">
              {readiness?.value ?? "–"}
              <span className="text-3xl text-muted">%</span>
            </span>
            {band && (
              <span
                aria-hidden="true"
                className="mb-2 h-2.5 w-2.5 rounded-full"
                style={{ background: BAND_COLOR[band], boxShadow: `0 0 12px ${BAND_COLOR[band]}` }}
              />
            )}
          </div>
          <p className="mt-1 text-sm text-muted">{band ? `${BAND_LABEL[band]} — ${READY_HINT[band]}` : "No score yet"}</p>
          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
            <MiniStat label="HRV" value={hrv ? String(hrv.value) : "–"} unit="ms" info={info("hrv")} date={hrv && hrv.date !== readiness?.date ? hrv.date : undefined} />
            <MiniStat label="Resting HR" value={rhr ? String(rhr.value) : "–"} unit="bpm" info={info("rhr")} date={rhr && rhr.date !== readiness?.date ? rhr.date : undefined} />
          </dl>
          <div className="mt-auto pt-6">
            <MiniBars
              days={days14}
              value={(d) => d.readiness}
              max={100}
              color={(v) => BAND_COLOR[readinessBand(v)]}
              format={(v) => `${v}%`}
            />
            <p className="kicker mt-2">Last 14 days</p>
          </div>
        </div>

        <div className="tile rise md:col-span-2" style={rise(4)}>
          <Kicker label="Sleep" info={info("sleepScore")} right={lastSleep ? formatDay(lastSleep.date) : undefined} />
          <p className="mt-6 font-serif text-5xl leading-none tracking-tight">
            {lastSleep ? formatDuration(lastSleep.value.totalMin) : "–"}
          </p>
          <p className="mt-2 text-sm text-muted">
            {lastSleep?.value.score != null ? `Score ${lastSleep.value.score}` : "No score"}
            {sleep && ` · ${formatDuration(sleep.avgTotalMin)} average`}
          </p>
          {lastSleep && lastSleep.value.deep != null && (
            <div className="mt-auto pt-6">
              <NightBar sleep={lastSleep.value} date={lastSleep.date} />
            </div>
          )}
        </div>

        <div className="tile rise md:col-span-2" style={rise(5)}>
          <Kicker label="Steps" info={info("steps")} right={steps ? formatDay(steps.date) : undefined} />
          <p className="mt-6 font-serif text-5xl leading-none tracking-tight">
            {steps ? formatNumber(steps.value) : "–"}
          </p>
          <p className="mt-2 text-sm text-muted">
            {steps7 != null ? `${formatNumber(steps7)} a day over the 7 days before` : "No step data yet"}
          </p>
          <div className="mt-auto pt-6">
            <MiniBars days={days14} value={(d) => d.steps} max={Math.max(stepsMax, 10000)} format={(v) => `${formatNumber(v)} steps`} />
          </div>
        </div>

        <div className="tile rise md:col-span-2" style={rise(6)}>
          <Kicker label="Training" info={info("load")} right={weekRange} />
          <p className="mt-6 font-serif text-5xl leading-none tracking-tight">
            {weekTotals.count}
            <span className="ml-2 text-2xl text-muted">{weekTotals.count === 1 ? "workout" : "workouts"}</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            {formatNumber(weekTotals.hours, 1)} h
            {week.length > 0 && ` · latest ${formatDay(workoutDate(week[week.length - 1]))}`}
          </p>
          {week.length > 0 && (
            <ul className="mt-auto flex flex-wrap gap-1.5 pt-6">
              {[...week].reverse().slice(0, 6).map((w) => (
                <li key={w.id} className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">
                  {w.title ?? sportLabel(w.sport)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="tile rise md:col-span-2" style={rise(7)}>
          <Kicker label="Body" info={info("weight")} right={weight ? formatDay(weight.date) : undefined} />
          <p className="mt-6 font-serif text-5xl leading-none tracking-tight">
            {weight ? weight.value.toFixed(1) : "–"}
            <span className="ml-1 text-2xl text-muted">kg</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            {lastScan?.bodyFatPct != null ? `${lastScan.bodyFatPct}% body fat` : "No scan yet"}
            {lastScan?.skeletalMuscleKg != null && ` · ${lastScan.skeletalMuscleKg} kg muscle`}
          </p>
          {vo2 && (
            <p className="mt-auto pt-6 text-sm text-muted">
              VO₂ max <span className="font-semibold text-foreground">{vo2.value.toFixed(0)}</span>
              <InfoTip title="VO₂ max" text={info("vo2max")} /> · {formatDay(vo2.date)}
            </p>
          )}
        </div>

        {/* --- Recovery ------------------------------------------------------- */}
        <Tile title="Recovery" note="Last 6 months" className="md:col-span-6">
          <MetricHeader title="Daily readiness" value={readiness ? `${readiness.value}%` : "–"} note={readiness ? formatDay(readiness.date) : undefined} info={info("readiness")} />
          <ReadinessBars days={days182} />
          <div className="mt-3">
            <BandLegend counts={counts} />
          </div>
        </Tile>

        <Tile className="md:col-span-3">
          <MetricHeader
            title="Heart rate variability"
            value={hrv ? String(hrv.value) : "–"}
            unit="ms"
            note={hrv && hrvStart ? `${formatDay(hrv.date)} · ${formatDelta(hrv.value - hrvStart)} ms since ${since}` : undefined}
            info={info("hrv")}
          />
          <LineChart points={days182.map((d) => ({ date: d.date, value: d.hrv }))} unit="ms" label="Overnight HRV" />
        </Tile>

        <Tile className="md:col-span-3">
          <MetricHeader
            title="Resting heart rate"
            value={rhr ? String(rhr.value) : "–"}
            unit="bpm"
            note={rhr && rhrStart ? `${formatDay(rhr.date)} · ${formatDelta(rhr.value - rhrStart)} bpm since ${since}` : undefined}
            info={info("rhr")}
          />
          <LineChart points={days182.map((d) => ({ date: d.date, value: d.rhr }))} unit="bpm" label="Resting heart rate" />
        </Tile>

        {/* --- Sleep ---------------------------------------------------------- */}
        <Tile title="Sleep" note="Last 60 days" className="md:col-span-6">
          {sleep ? (
            <div className="flex flex-col gap-10">
              <p className="font-serif text-2xl tracking-tight">
                {formatDuration(sleep.avgTotalMin)} <span className="text-muted">a night over {sleep.nights} nights</span>
              </p>
              <div className="grid gap-10 lg:grid-cols-2">
                <div>
                  <MetricHeader
                    title="Bedtime and wake-up"
                    value={`${formatClock(sleep.avgBed)} → ${formatClock(sleep.avgWake)}`}
                    note="average, dashed lines"
                    info={info("bedtime")}
                  />
                  <BedtimeChart days={days60} summary={sleep} />
                </div>
                <div>
                  <MetricHeader
                    title="Hours asleep"
                    value={lastSleep ? formatDuration(lastSleep.value.totalMin) : "–"}
                    note={lastSleep ? formatDay(lastSleep.date) : undefined}
                    info={info("hoursAsleep")}
                  />
                  <SleepColumns days={days60} />
                </div>
              </div>
              <div>
                <MetricHeader title="Sleep stages" value={formatDuration(sleep.avgTotalMin)} note="average night" info={info("stages")} />
                <StageBar stages={sleep.stages} />
              </div>
            </div>
          ) : (
            <EmptyChart />
          )}
        </Tile>

        {/* --- Steps ---------------------------------------------------------- */}
        <Tile title="Steps" note="Last 60 days" className="md:col-span-6">
          <MetricHeader
            title="Daily steps"
            value={steps60 != null ? formatNumber(steps60) : "–"}
            note="average a day, dotted line"
            info={info("steps")}
          />
          <DailyColumns
            points={days60.map((d) => ({ date: d.date, value: d.steps }))}
            format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.round(v)))}
            label="Steps per day over the last 60 days"
            goal={10000}
            goalLabel="10k"
            ticks={[5000, 15000]}
            partialLast
          />
        </Tile>

        {/* --- Body ----------------------------------------------------------- */}
        <Tile title="Weight" note="Last 12 months" className={vo2 ? "md:col-span-3" : "md:col-span-6"}>
          <MetricHeader
            title="Body weight"
            value={weight ? weight.value.toFixed(1) : "–"}
            unit="kg"
            note={
              weight && weightStart
                ? `${formatDelta(weight.value - weightStart.value, 1)} kg since ${formatDay(weightStart.date)}`
                : undefined
            }
            info={info("weight")}
          />
          {weightReadings.length > 0 ? (
            <LineChart points={weightPoints} unit="kg" label="Body weight" digits={1} sparse={sparseWeight} />
          ) : (
            <EmptyChart />
          )}
        </Tile>

        {vo2 && (
          <Tile title="Fitness" note="Watch estimate" className="md:col-span-3">
            <MetricHeader title="VO₂ max" value={vo2.value.toFixed(1)} unit="ml/kg/min" note={formatDay(vo2.date)} info={info("vo2max")} />
            <LineChart
              points={days365.map((d) => ({ date: d.date, value: d.vo2max }))}
              unit="ml/kg/min"
              label="VO2 max"
              digits={1}
              // Estimates come only after some runs, so most days are empty.
              sparse={days365.filter((d) => d.vo2max !== null).length < days365.length / 2}
            />
          </Tile>
        )}

        {/* --- Training ------------------------------------------------------- */}
        <Tile title="Training" note="Last 12 months" className="md:col-span-6">
          <p className="mb-8 font-serif text-2xl tracking-tight">
            {formatNumber(totals.count)} workouts,{" "}
            <span className="text-muted">{formatNumber(totals.hours)} hours in 12 months</span>
          </p>
          <TrainingHeatmap weeks={heatmap(year, trainingEnd)} />
        </Tile>

        <Tile className="md:col-span-2">
          <h3 className="mb-2 font-serif text-xl tracking-tight">By sport</h3>
          <SportList rows={bySport(year)} />
        </Tile>

        <Tile className="md:col-span-4">
          {lifts.length > 0 ? (
            <>
              <MetricHeader title="Strength" value="Estimated 1RM" note="best set this year" info={info("strength")} />
              <LiftList lifts={lifts} />
            </>
          ) : (
            <p className="text-sm text-subtle">No lifts logged yet.</p>
          )}
        </Tile>

        <Tile title="Last 7 days" note={weekRange} className="md:col-span-6">
          <ActivityFeed workouts={week} />
        </Tile>

        {children}
      </Grid>
    </>
  );
}

const READY_HINT: Record<ReadinessBand, string> = {
  high: "good day to push",
  mid: "train as planned",
  low: "take it easy",
};

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 md:grid-cols-6 md:gap-4">{children}</div>;
}

/** A bento tile holding one section; `title` adds a kicker row on top. */
function Tile({
  title,
  note,
  className = "",
  children,
}: {
  title?: string;
  note?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`tile min-w-0 md:p-8 ${className}`} data-section={title}>
      {title && (
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="kicker">
            <b>●</b>&nbsp;&nbsp;{title}
          </h2>
          {note && <span className="kicker">{note}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

function Kicker({ label, info, right }: { label: string; info?: string; right?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <p className="kicker flex items-center">
        <b>●</b>&nbsp;&nbsp;{label}
        <InfoTip title={label} text={info} />
      </p>
      {right && <span className="kicker">{right}</span>}
    </div>
  );
}

/** `date` is for a reading from a different day than the rest of its tile. */
function MiniStat({ label, value, unit, info, date }: { label: string; value: string; unit?: string; info?: string; date?: string }) {
  return (
    <div>
      <dt className="kicker flex items-center">
        {label}
        <InfoTip title={label} text={info} />
      </dt>
      <dd className="mt-1 font-serif text-xl">
        {value}
        {unit && <span className="ml-1 text-sm text-muted">{unit}</span>}
        {date && <span className="block font-sans text-xs text-subtle">{formatDay(date)}</span>}
      </dd>
    </div>
  );
}

/** Small daily columns for a summary tile; linked to the other charts by date. */
function MiniBars({
  days,
  value,
  max,
  format,
  color,
}: {
  days: Day[];
  value: (d: Day) => number | null;
  max: number;
  format: (v: number) => string;
  color?: (v: number) => string;
}) {
  return (
    <div className="flex h-14 items-end gap-[3px]">
      {days.map((d) => {
        const v = value(d);
        return (
          <div
            key={d.date}
            className="flex h-full flex-1 items-end"
            data-date={d.date}
            data-tip={v === null ? `No data\n${formatDay(d.date, true)}` : `${format(v)}\n${formatDay(d.date, true)}`}
          >
            {v !== null && (
              <div
                className="chart-mark w-full rounded-t-[2px]"
                style={{ height: `${Math.max(4, (v / max) * 100)}%`, background: color?.(v) ?? "var(--series-1)" }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

const NIGHT_STAGES = [
  { key: "deep", label: "Deep", color: "var(--stage-deep)" },
  { key: "rem", label: "REM", color: "var(--stage-rem)" },
  { key: "light", label: "Light", color: "var(--stage-light)" },
  { key: "awake", label: "Awake", color: "var(--stage-awake)" },
] as const;

/** One night's stages as one thin segmented bar with minutes under it. */
function NightBar({ sleep, date }: { sleep: NonNullable<Day["sleep"]>; date: string }) {
  const total = NIGHT_STAGES.reduce((sum, s) => sum + (sleep[s.key] ?? 0), 0) || 1;
  return (
    <div>
      <div className="flex h-2 gap-[2px] overflow-hidden rounded-full">
        {NIGHT_STAGES.map((s) => (
          <div
            key={s.key}
            className="chart-mark"
            style={{ width: `${((sleep[s.key] ?? 0) / total) * 100}%`, background: s.color }}
            data-tip={`${formatDuration(sleep[s.key] ?? 0)}\n${s.label}, ${formatDay(date, true)}`}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-subtle">
        {NIGHT_STAGES.slice(0, 3).map((s) => (
          <span key={s.key}>
            {s.label} {formatDuration(sleep[s.key] ?? 0)}
          </span>
        ))}
      </div>
    </div>
  );
}

function personOf(profile: ReturnType<typeof getProfile>, date: string | undefined): Person {
  return { sex: profile?.sex, age: date ? ageAt(profile?.birthYear, date) : undefined };
}

/** Latest weight from synced data or a body scan, whichever is newer. */
function latestWeight(days: Parameters<typeof latest>[0], scans: ReturnType<typeof getBodyScans>): number | null {
  const synced = latest(days, "weightKg");
  const scan = scans.at(-1);
  if (synced && (!scan || synced.date >= scan.date)) return synced.value;
  return scan?.weightKg ?? null;
}

function NoData() {
  return (
    <PageHeader
      section="/health"
      title="Sleep, recovery and training"
      intro="The data feed isn't live yet. Check back soon."
    />
  );
}
