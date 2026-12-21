/**
 * Fetch follower counts and recent post stats, then write
 * content/social-stats.json. Run daily by .github/workflows/social-stats.yml.
 *
 *   pnpm stats        (locally; reads keys from .env.local)
 *
 * Every source is optional: a source whose key is missing, or whose request
 * fails, keeps its previous value in the JSON file. The script only exits
 * non-zero if it can't write the file.
 */
import { readFileSync, writeFileSync } from "node:fs";

const OUT = new URL("../content/social-stats.json", import.meta.url);

const GITHUB_USER = "KKshitiz";
const YOUTUBE_HANDLE = "@KshitizKamal";

type Stats = {
  updatedAt: string | null;
  followers: Partial<Record<"github" | "youtube" | "instagram", number>>;
  last30Days: {
    posts: number;
    likes: number;
    comments: number;
    metricsUpdatedAt: string | null;
  } | null;
};

function readPrevious(): Stats {
  try {
    return JSON.parse(readFileSync(OUT, "utf8")) as Stats;
  } catch {
    return { updatedAt: null, followers: {}, last30Days: null };
  }
}

async function getJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  return res.json();
}

async function githubFollowers(): Promise<number> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const data = (await getJson(`https://api.github.com/users/${GITHUB_USER}`, {
    headers,
  })) as { followers: number };
  return data.followers;
}

async function youtubeSubscribers(key: string): Promise<number> {
  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "statistics");
  url.searchParams.set("forHandle", YOUTUBE_HANDLE);
  url.searchParams.set("key", key);
  const data = (await getJson(url.toString())) as {
    items?: { statistics: { subscriberCount?: string } }[];
  };
  const count = data.items?.[0]?.statistics.subscriberCount;
  if (count === undefined) {
    throw new Error("channel not found or subscriber count hidden");
  }
  return Number(count);
}

async function instagramFollowers(token: string): Promise<number> {
  const url = new URL("https://graph.instagram.com/me");
  url.searchParams.set("fields", "followers_count");
  url.searchParams.set("access_token", token);
  const data = (await getJson(url.toString())) as { followers_count: number };
  return data.followers_count;
}

async function buffer<T>(key: string, query: string): Promise<T> {
  const data = (await getJson("https://api.buffer.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({ query }),
  })) as { data?: T; errors?: { message: string }[] };
  if (data.errors?.length) {
    throw new Error(data.errors.map((e) => e.message).join("; "));
  }
  return data.data as T;
}

/** Totals over the last 30 days, across every channel connected to Buffer. */
async function bufferLast30Days(key: string): Promise<Stats["last30Days"]> {
  let orgId = process.env.BUFFER_ORG_ID;
  if (!orgId) {
    const { account } = await buffer<{
      account: { organizations: { id: string }[] };
    }>(key, "query { account { organizations { id } } }");
    orgId = account.organizations[0]?.id;
    if (!orgId) throw new Error("no Buffer organization found");
  }

  const end = new Date();
  // The free plan only allows windows starting within the last 31 days.
  const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);

  const { aggregatedPostMetrics } = await buffer<{
    aggregatedPostMetrics: {
      metrics: { type: string; value: number }[];
      metricsUpdatedAt: string | null;
    };
  }>(
    key,
    `query {
      aggregatedPostMetrics(input: {
        organizationId: ${JSON.stringify(orgId)}
        startDateTime: ${JSON.stringify(start.toISOString())}
        endDateTime: ${JSON.stringify(end.toISOString())}
      }) {
        metrics { type value }
        metricsUpdatedAt
      }
    }`
  );

  const metric = (type: string) =>
    aggregatedPostMetrics.metrics.find((m) => m.type === type)?.value ?? 0;

  return {
    posts: metric("postCount"),
    likes: metric("reactions"),
    comments: metric("comments"),
    metricsUpdatedAt: aggregatedPostMetrics.metricsUpdatedAt,
  };
}

async function attempt<T>(
  label: string,
  enabled: boolean,
  run: () => Promise<T>
): Promise<T | undefined> {
  if (!enabled) {
    console.log(`- ${label}: skipped (no key)`);
    return undefined;
  }
  try {
    const value = await run();
    console.log(`✓ ${label}:`, value);
    return value;
  } catch (error) {
    console.warn(`✗ ${label}: ${(error as Error).message}; keeping previous value`);
    return undefined;
  }
}

const env = process.env;
const previous = readPrevious();

const [github, youtube, instagram, last30Days] = await Promise.all([
  attempt("GitHub followers", true, githubFollowers),
  attempt("YouTube subscribers", !!env.YOUTUBE_API_KEY, () =>
    youtubeSubscribers(env.YOUTUBE_API_KEY!)
  ),
  attempt("Instagram followers", !!env.INSTAGRAM_TOKEN, () =>
    instagramFollowers(env.INSTAGRAM_TOKEN!)
  ),
  attempt("Buffer last 30 days", !!env.BUFFER_API_KEY, () =>
    bufferLast30Days(env.BUFFER_API_KEY!)
  ),
]);

const next: Stats = {
  updatedAt: previous.updatedAt,
  followers: {
    ...previous.followers,
    ...(github !== undefined && { github }),
    ...(youtube !== undefined && { youtube }),
    ...(instagram !== undefined && { instagram }),
  },
  last30Days: last30Days ?? previous.last30Days,
};

// Only bump the timestamp when a number actually changed, so the daily
// workflow doesn't commit (and redeploy) when nothing moved.
const changed =
  JSON.stringify({ ...next, updatedAt: null }) !==
  JSON.stringify({ ...previous, updatedAt: null });
if (changed) {
  next.updatedAt = new Date().toISOString();
}

writeFileSync(OUT, JSON.stringify(next, null, 2) + "\n");
console.log(changed ? "Wrote content/social-stats.json" : "No changes");
