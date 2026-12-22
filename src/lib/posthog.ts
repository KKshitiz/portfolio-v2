export interface UsageStats {
  visitors: number;
  labsPoweredOn: number;
}

/** A number below this is left off the page: "3 visitors" says less than nothing. */
export const MIN_USAGE_TO_SHOW = 100;

const ONE_DAY = 86_400;

// All time. The simulator sends both events; see docs/analytics.md in the
// homelab-simulator repo. Its parts and guides pages aren't tracked.
const USAGE_QUERY = `
  SELECT
    uniqIf(person_id, event = '$pageview') AS visitors,
    countIf(event = 'lab_powered_on') AS labs_powered_on
  FROM events
  WHERE event IN ('$pageview', 'lab_powered_on')
`;

/**
 * All-time Learn Homelabbing usage from PostHog, refreshed once a day.
 *
 * Server only: the key can read analytics data. Returns null when it isn't
 * configured or on any failure, and callers then leave these numbers out, so
 * a PostHog outage never breaks a page or the build.
 */
export async function getUsageStats(): Promise<UsageStats | null> {
  const key = process.env.POSTHOG_PERSONAL_API_KEY;
  const projectId = process.env.POSTHOG_PROJECT_ID;
  if (!key || !projectId) return null;

  const host = process.env.POSTHOG_API_HOST || "https://eu.posthog.com";

  try {
    const response = await fetch(
      `${host}/api/projects/${encodeURIComponent(projectId)}/query/`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: { kind: "HogQLQuery", query: USAGE_QUERY },
          name: "portfolio usage stats",
        }),
        signal: AbortSignal.timeout(10_000),
        next: { revalidate: ONE_DAY },
      }
    );

    if (!response.ok) {
      console.warn(`[posthog] query returned ${response.status}; leaving usage stats out`);
      return null;
    }

    const data = (await response.json()) as { results?: unknown[][] };
    const [visitors, labsPoweredOn] = (data.results?.[0] ?? []).map(Number);
    if (!Number.isFinite(visitors) || !Number.isFinite(labsPoweredOn)) {
      console.warn("[posthog] unexpected query response; leaving usage stats out");
      return null;
    }
    return { visitors, labsPoweredOn };
  } catch (error) {
    console.warn("[posthog] failed to fetch usage stats:", error);
    return null;
  }
}
