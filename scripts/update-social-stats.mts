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

type Platform = "github" | "youtube" | "instagram" | "threads" | "x";

/** One extra number shown on a platform's card, e.g. total views. */
type Detail = { label: string; value: number; period: "total" | "30d" };

type Stats = {
  updatedAt: string | null;
  followers: Partial<Record<"github" | "youtube" | "instagram" | "threads", number>>;
  details?: Partial<Record<Platform, Detail[]>>;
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

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function github(): Promise<{ followers: number; details: Detail[] }> {
  const headers = githubHeaders();
  const user = (await getJson(`https://api.github.com/users/${GITHUB_USER}`, {
    headers,
  })) as { followers: number; public_repos: number };

  // Stars across the repos I own (forks don't count).
  let stars = 0;
  for (let page = 1; page <= 10; page++) {
    const repos = (await getJson(
      `https://api.github.com/users/${GITHUB_USER}/repos?type=owner&per_page=100&page=${page}`,
      { headers }
    )) as { fork: boolean; stargazers_count: number }[];
    for (const repo of repos) {
      if (!repo.fork) stars += repo.stargazers_count;
    }
    if (repos.length < 100) break;
  }

  return {
    followers: user.followers,
    details: [
      { label: "Stars", value: stars, period: "total" },
      { label: "Public repos", value: user.public_repos, period: "total" },
    ],
  };
}

async function youtube(
  key: string
): Promise<{ subscribers: number; details: Detail[] }> {
  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "statistics");
  url.searchParams.set("forHandle", YOUTUBE_HANDLE);
  url.searchParams.set("key", key);
  const data = (await getJson(url.toString())) as {
    items?: {
      statistics: {
        subscriberCount?: string;
        viewCount?: string;
        videoCount?: string;
      };
    }[];
  };
  const statistics = data.items?.[0]?.statistics;
  if (statistics?.subscriberCount === undefined) {
    throw new Error("channel not found or subscriber count hidden");
  }
  return {
    subscribers: Number(statistics.subscriberCount),
    details: [
      { label: "Total views", value: Number(statistics.viewCount ?? 0), period: "total" },
      { label: "Videos", value: Number(statistics.videoCount ?? 0), period: "total" },
    ],
  };
}

/**
 * Accepts either kind of Meta token:
 * - Instagram Login (starts with "IGAA"): read straight from graph.instagram.com.
 * - Facebook Login / Business system user (starts with "EAA"): find the
 *   Instagram account linked to a Facebook Page the token can see. The token
 *   needs pages_show_list and instagram_basic, and the Page must be assigned
 *   to it.
 */
async function instagramFollowers(token: string): Promise<number> {
  if (!token.startsWith("EAA")) {
    const url = new URL("https://graph.instagram.com/me");
    url.searchParams.set("fields", "followers_count");
    url.searchParams.set("access_token", token);
    const data = (await getJson(url.toString())) as { followers_count: number };
    return data.followers_count;
  }

  const url = new URL("https://graph.facebook.com/v21.0/me/accounts");
  url.searchParams.set("fields", "instagram_business_account{followers_count}");
  url.searchParams.set("access_token", token);
  const data = (await getJson(url.toString())) as {
    data: { instagram_business_account?: { followers_count: number } }[];
  };
  const account = data.data.find((page) => page.instagram_business_account);
  if (!account?.instagram_business_account) {
    throw new Error(
      "no Facebook Page with a linked Instagram account is assigned to this token"
    );
  }
  return account.instagram_business_account.followers_count;
}

async function threadsFollowers(token: string): Promise<number> {
  const url = new URL("https://graph.threads.net/v1.0/me/threads_insights");
  url.searchParams.set("metric", "followers_count");
  url.searchParams.set("access_token", token);
  const data = (await getJson(url.toString())) as {
    data?: { name: string; total_value?: { value: number } }[];
  };
  const count = data.data?.find((m) => m.name === "followers_count")?.total_value?.value;
  if (count === undefined) throw new Error("followers_count missing from response");
  return count;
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

type Aggregate = {
  metrics: { type: string; value: number }[];
  metricsUpdatedAt: string | null;
};

/** Post metrics over the last 30 days, for some channels or all of them. */
async function bufferAggregate(
  key: string,
  orgId: string,
  channelIds?: string[]
): Promise<Aggregate> {
  const end = new Date();
  // The free plan only allows windows starting within the last 31 days.
  const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  const { aggregatedPostMetrics } = await buffer<{
    aggregatedPostMetrics: Aggregate;
  }>(
    key,
    `query {
      aggregatedPostMetrics(input: {
        organizationId: ${JSON.stringify(orgId)}
        startDateTime: ${JSON.stringify(start.toISOString())}
        endDateTime: ${JSON.stringify(end.toISOString())}
        ${channelIds ? `channelIds: ${JSON.stringify(channelIds)}` : ""}
      }) {
        metrics { type value }
        metricsUpdatedAt
      }
    }`
  );
  return aggregatedPostMetrics;
}

/** Which Buffer metrics to show on each platform's card, in order. */
const BUFFER_CARD_METRICS: Record<string, { platform: Platform; metrics: [string, string][] }> = {
  instagram: {
    platform: "instagram",
    metrics: [["views", "Views"], ["reactions", "Likes"], ["saves", "Saves"]],
  },
  threads: {
    platform: "threads",
    metrics: [["views", "Views"], ["reactions", "Likes"], ["reposts", "Reposts"]],
  },
  twitter: {
    platform: "x",
    metrics: [["postCount", "Posts"], ["impressions", "Impressions"], ["reactions", "Likes"]],
  },
};

/**
 * Totals over the last 30 days across every channel connected to Buffer,
 * plus a few per-channel numbers for the platform cards.
 */
async function bufferStats(key: string): Promise<{
  last30Days: Stats["last30Days"];
  details: Partial<Record<Platform, Detail[]>>;
}> {
  let orgId = process.env.BUFFER_ORG_ID;
  if (!orgId) {
    const { account } = await buffer<{
      account: { organizations: { id: string }[] };
    }>(key, "query { account { organizations { id } } }");
    orgId = account.organizations[0]?.id;
    if (!orgId) throw new Error("no Buffer organization found");
  }

  const { channels } = await buffer<{
    channels: { id: string; service: string }[];
  }>(key, `query { channels(input: { organizationId: ${JSON.stringify(orgId)} }) { id service } }`);

  const total = await bufferAggregate(key, orgId);
  const metric = (agg: Aggregate, type: string) =>
    agg.metrics.find((m) => m.type === type)?.value;

  const details: Partial<Record<Platform, Detail[]>> = {};
  for (const channel of channels) {
    const card = BUFFER_CARD_METRICS[channel.service];
    if (!card) continue;
    const agg = await bufferAggregate(key, orgId, [channel.id]);
    // Leave out zeros and metrics the network doesn't report.
    details[card.platform] = card.metrics.flatMap(([type, label]) => {
      const value = metric(agg, type);
      return value ? [{ label, value, period: "30d" as const }] : [];
    });
  }

  return {
    last30Days: {
      posts: metric(total, "postCount") ?? 0,
      likes: metric(total, "reactions") ?? 0,
      comments: metric(total, "comments") ?? 0,
      metricsUpdatedAt: total.metricsUpdatedAt,
    },
    details,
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
    console.log(`✓ ${label}:`, JSON.stringify(value));
    return value;
  } catch (error) {
    console.warn(`✗ ${label}: ${(error as Error).message}; keeping previous value`);
    return undefined;
  }
}

const env = process.env;
const previous = readPrevious();

const [gh, yt, instagram, threads, buf] = await Promise.all([
  attempt("GitHub", true, github),
  attempt("YouTube", !!env.YOUTUBE_API_KEY, () => youtube(env.YOUTUBE_API_KEY!)),
  attempt("Instagram followers", !!env.INSTAGRAM_TOKEN, () =>
    instagramFollowers(env.INSTAGRAM_TOKEN!)
  ),
  attempt("Threads followers", !!env.THREADS_TOKEN, () =>
    threadsFollowers(env.THREADS_TOKEN!)
  ),
  attempt("Buffer", !!env.BUFFER_API_KEY, () => bufferStats(env.BUFFER_API_KEY!)),
]);

const next: Stats = {
  updatedAt: previous.updatedAt,
  followers: {
    ...previous.followers,
    ...(gh && { github: gh.followers }),
    ...(yt && { youtube: yt.subscribers }),
    ...(instagram !== undefined && { instagram }),
    ...(threads !== undefined && { threads }),
  },
  // Per platform: a source that failed keeps its previous numbers.
  details: {
    ...previous.details,
    ...(gh && { github: gh.details }),
    ...(yt && { youtube: yt.details }),
    ...buf?.details,
  },
  last30Days: buf?.last30Days ?? previous.last30Days,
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
