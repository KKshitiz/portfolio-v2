import Link from "next/link";
import { getHealthData, usingFixtures, usingLocalData } from "@/lib/health/data";
import { formatDay, formatDuration } from "@/lib/health/format";
import { lastNDays, latest, readinessBand, type ReadinessBand } from "@/lib/health/stats";

const BAND_COLOR: Record<ReadinessBand, string> = {
  high: "var(--status-good)",
  mid: "var(--status-warning)",
  low: "var(--status-critical)",
};

const NIGHTS = 14;

/** Bento tile on the home page: the latest readiness and the last two weeks of sleep. */
export async function HealthTile({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  const data = await getHealthData();
  const days = data?.days ?? [];
  const end = days.at(-1)?.date;
  const syncedOn = data?.meta.generatedAt.slice(0, 10);

  const readiness = latest(days, "readiness");
  const hrv = latest(days, "hrv");
  const lastSleep = latest(days, "sleep");
  const nights = end ? lastNDays(days, NIGHTS, end) : [];
  const maxSleep = Math.max(540, ...nights.map((d) => d.sleep?.totalMin ?? 0));
  const sample = usingFixtures() && !usingLocalData();

  return (
    <Link href="/health" className={`tile group min-h-[22rem] ${className}`} style={style}>
      <div className="flex items-start justify-between gap-3">
        <p className="kicker">
          <b>●</b>&nbsp;&nbsp;Health{sample && " · sample"}
        </p>
        {syncedOn && <span className="kicker">Updated {formatDay(syncedOn)}</span>}
      </div>

      {data ? (
        <>
          <div className="mt-8 flex items-end gap-3">
            <span className="font-serif text-7xl leading-none tracking-tighter">
              {readiness?.value ?? "–"}
              <span className="text-3xl text-muted">%</span>
            </span>
            {readiness && (
              <span
                className="mb-2 h-2.5 w-2.5 rounded-full"
                style={{
                  background: BAND_COLOR[readinessBand(readiness.value)],
                  boxShadow: `0 0 12px ${BAND_COLOR[readinessBand(readiness.value)]}`,
                }}
                aria-hidden="true"
              />
            )}
          </div>
          <p className="mt-1 text-sm text-muted">Readiness{readiness && ` on ${formatDay(readiness.date)}`}</p>

          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
            <div>
              <dt className="kicker">Slept{lastSleep && lastSleep.date !== readiness?.date && ` · ${formatDay(lastSleep.date)}`}</dt>
              <dd className="mt-1 font-serif text-xl">
                {lastSleep ? formatDuration(lastSleep.value.totalMin) : "–"}
              </dd>
            </div>
            <div>
              <dt className="kicker">HRV{hrv && hrv.date !== readiness?.date && ` · ${formatDay(hrv.date)}`}</dt>
              <dd className="mt-1 font-serif text-xl">
                {hrv ? `${hrv.value}` : "–"}
                {hrv && <span className="ml-1 text-sm text-muted">ms</span>}
              </dd>
            </div>
          </dl>

          <div className="mt-auto pt-6">
            <div
              className="flex h-14 items-end gap-[3px]"
              role="img"
              aria-label={`Sleep over the last ${nights.length} nights`}
            >
              {nights.map((day, i) => {
                const minutes = day.sleep?.totalMin ?? 0;
                const isLast = i === nights.length - 1;
                return (
                  <span
                    key={day.date}
                    className="flex-1 rounded-sm transition-colors"
                    style={{
                      height: `${Math.max(6, (minutes / maxSleep) * 100)}%`,
                      background: minutes
                        ? isLast
                          ? "var(--highlight)"
                          : "var(--border-strong)"
                        : "var(--accent)",
                    }}
                  />
                );
              })}
            </div>
            <p className="mt-2 flex justify-between font-mono text-[0.68rem] uppercase tracking-wider text-subtle">
              <span>Sleep · {NIGHTS} nights</span>
              <span className="transition-colors group-hover:text-highlight">Dashboard →</span>
            </p>
          </div>
        </>
      ) : (
        <div className="mt-auto">
          <h3 className="font-serif text-2xl tracking-tight">Sleep, recovery and training</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Live numbers from my watch and gym log, updated automatically.
          </p>
        </div>
      )}
    </Link>
  );
}
