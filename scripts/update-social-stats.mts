/**
 * Fetch follower counts and recent post stats, then write
 * content/social-stats.json. Run daily by .github/workflows/social-stats.yml.
 *
 *   pnpm stats        (locally; reads keys from .env.local)
 *
 * Each platform's own API comes first. Buffer only fills in what the API
 * can't give (X has no free API; Instagram views and saves need the
 * instagram_manage_insights permission) or what it failed to return.
 *
 * Every source is optional: a source whose key is missing, or whose request
 * fails, keeps its previous value in the JSON file. The script only exits
 * non-zero if it can't write the file.
 */
import { readFileSync, writeFileSync } from "node:fs";

const OUT = new URL("../content/social-stats.json", import.meta.url);

const GITHUB_USER = "KKshitiz";
const YOUTUBE_HANDLE = "@KshitizKamal";
const INSTAGRAM_USERNAME = "kshitiz.kamal";

type Platform = "github" | "youtube" | "instagram" | "threads" | "x";
type PostPlatform = "instagram" | "threads" | "x";
type Source = "api" | "buffer";

/** One extra number shown on a platform's card, e.g. total views. */
type Detail = {
  label: string;
  value: number;
  period: "total" | "30d";
  source?: Source;
};

/** Totals over posts published in the last 30 days. */
type Metric = "posts" | "views" | "likes" | "comments" | "saves" | "reposts" | "impressions";
type Recent = Partial<Record<Metric, number>>;

type Stats = {
  updatedAt: string | null;
  followers: Partial<Record<"github" | "youtube" | "instagram" | "threads", number>>;
  details?: Partial<Record<Platform, Detail[]>>;
  /** Per-platform 30-day numbers and where each one came from. */
  recent?: Partial<
    Record<PostPlatform, { metrics: Recent; sources: Partial<Record<Metric, Source>> }>
  >;
  last30Days: {
    posts: number;
    views?: number;
    likes: number;
    comments: number;
    metricsUpdatedAt: string | null;
  } | null;
};

const DAY = 24 * 60 * 60 * 1000;
// Buffer's free plan only allows windows starting within the last 31 days.
const WINDOW_END = new Date();
const WINDOW_START = new Date(WINDOW_END.getTime() - 30 * DAY);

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

/** Instagram follower count plus totals for posts from the last 30 days. */
async function instagram(token: string): Promise<{ followers: number; recent: Recent }> {
  // Two kinds of Meta token:
  // - Instagram Login ("IGAA…"): graph.instagram.com, account is "me".
  // - Unified login / Business system user ("EAA…"), which Meta requires for
  //   new apps: graph.facebook.com, account is the one assigned to the token.
  const unified = token.startsWith("EAA");
  const host = unified ? "https://graph.facebook.com/v21.0" : "https://graph.instagram.com/v21.0";
  const call = async <T,>(path: string, params: Record<string, string>) => {
    const url = new URL(`${host}/${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set("access_token", token);
    return (await getJson(url.toString())) as T;
  };

  let account: { id: string; followers_count?: number } | undefined;
  if (unified) {
    const data = await call<{ data: { id: string; username: string; followers_count?: number }[] }>(
      "me/assigned_instagram_accounts",
      { fields: "username,followers_count" }
    );
    account = data.data.find((a) => a.username === INSTAGRAM_USERNAME) ?? data.data[0];
  } else {
    account = await call<{ id: string; followers_count?: number }>("me", {
      fields: "id,followers_count",
    });
  }
  if (account?.followers_count === undefined) {
    throw new Error("no Instagram account is available to this token");
  }

  // Posts from the last 30 days, newest first.
  type Media = { id: string; timestamp: string; like_count?: number; comments_count?: number };
  const media: Media[] = [];
  let page = await call<{ data: Media[]; paging?: { next?: string } }>(`${account.id}/media`, {
    fields: "timestamp,like_count,comments_count",
    limit: "50",
  });
  for (;;) {
    const recentPage = page.data.filter((m) => new Date(m.timestamp) >= WINDOW_START);
    media.push(...recentPage);
    if (recentPage.length < page.data.length || !page.paging?.next) break;
    page = (await getJson(page.paging.next)) as typeof page;
  }

  const recent: Recent = {
    posts: media.length,
    likes: media.reduce((sum, m) => sum + (m.like_count ?? 0), 0),
    comments: media.reduce((sum, m) => sum + (m.comments_count ?? 0), 0),
  };

  // Views and saves need the instagram_manage_insights permission. Without
  // it the first call fails and Buffer fills these in instead.
  try {
    let views = 0;
    let saves = 0;
    for (const m of media) {
      const data = await call<{ data: { name: string; values: { value: number }[] }[] }>(
        `${m.id}/insights`,
        { metric: "views,saved" }
      );
      for (const metric of data.data) {
        if (metric.name === "views") views += metric.values[0]?.value ?? 0;
        if (metric.name === "saved") saves += metric.values[0]?.value ?? 0;
      }
    }
    recent.views = views;
    recent.saves = saves;
  } catch (error) {
    console.log(`  Instagram views and saves not available: ${(error as Error).message}`);
  }

  return { followers: account.followers_count, recent };
}

/** Threads follower count plus totals for posts from the last 30 days. */
async function threads(token: string): Promise<{ followers: number; recent: Recent }> {
  const host = "https://graph.threads.net/v1.0";
  const call = async <T,>(path: string, params: Record<string, string>) => {
    const url = new URL(`${host}/${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set("access_token", token);
    return (await getJson(url.toString())) as T;
  };

  const insights = await call<{ data?: { name: string; total_value?: { value: number } }[] }>(
    "me/threads_insights",
    { metric: "followers_count" }
  );
  const followers = insights.data?.find((m) => m.name === "followers_count")?.total_value?.value;
  if (followers === undefined) throw new Error("followers_count missing from response");

  type Post = { id: string };
  const posts: Post[] = [];
  let page = await call<{ data: Post[]; paging?: { next?: string } }>("me/threads", {
    fields: "id,timestamp",
    since: String(Math.floor(WINDOW_START.getTime() / 1000)),
    limit: "100",
  });
  for (;;) {
    posts.push(...page.data);
    if (!page.paging?.next || page.data.length === 0) break;
    page = (await getJson(page.paging.next)) as typeof page;
  }

  const recent: Recent = { posts: posts.length, views: 0, likes: 0, comments: 0, reposts: 0 };
  const map: Record<string, Metric> = {
    views: "views",
    likes: "likes",
    replies: "comments",
    reposts: "reposts",
  };
  for (const post of posts) {
    const data = await call<{ data: { name: string; values?: { value: number }[] }[] }>(
      `${post.id}/insights`,
      { metric: "views,likes,replies,reposts" }
    );
    for (const metric of data.data) {
      const key = map[metric.name];
      if (key) recent[key] = (recent[key] ?? 0) + (metric.values?.[0]?.value ?? 0);
    }
  }

  return { followers, recent };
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

const BUFFER_SERVICES: Record<string, PostPlatform> = {
  instagram: "instagram",
  threads: "threads",
  twitter: "x",
};

const BUFFER_METRICS: Record<string, Metric> = {
  postCount: "posts",
  views: "views",
  reactions: "likes",
  comments: "comments",
  saves: "saves",
  reposts: "reposts",
  impressions: "impressions",
};

/** 30-day post metrics per channel connected to Buffer. */
async function bufferRecent(key: string): Promise<{
  recent: Partial<Record<PostPlatform, Recent>>;
  metricsUpdatedAt: string | null;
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

  const recent: Partial<Record<PostPlatform, Recent>> = {};
  let metricsUpdatedAt: string | null = null;
  for (const channel of channels) {
    const platform = BUFFER_SERVICES[channel.service];
    if (!platform) continue;
    const { aggregatedPostMetrics: agg } = await buffer<{
      aggregatedPostMetrics: {
        metrics: { type: string; value: number }[];
        metricsUpdatedAt: string | null;
      };
    }>(
      key,
      `query {
        aggregatedPostMetrics(input: {
          organizationId: ${JSON.stringify(orgId)}
          startDateTime: ${JSON.stringify(WINDOW_START.toISOString())}
          endDateTime: ${JSON.stringify(WINDOW_END.toISOString())}
          channelIds: ${JSON.stringify([channel.id])}
        }) {
          metrics { type value }
          metricsUpdatedAt
        }
      }`
    );
    const metrics: Recent = {};
    for (const { type, value } of agg.metrics) {
      const metric = BUFFER_METRICS[type];
      if (metric) metrics[metric] = value;
    }
    recent[platform] = metrics;
    if (agg.metricsUpdatedAt && (!metricsUpdatedAt || agg.metricsUpdatedAt > metricsUpdatedAt)) {
      metricsUpdatedAt = agg.metricsUpdatedAt;
    }
  }
  return { recent, metricsUpdatedAt };
}

/** Which 30-day numbers each card shows, in order. */
const CARD_METRICS: Record<PostPlatform, [Metric, string][]> = {
  instagram: [["views", "Views"], ["likes", "Likes"], ["saves", "Saves"]],
  threads: [["views", "Views"], ["likes", "Likes"], ["reposts", "Reposts"]],
  x: [["posts", "Posts"], ["impressions", "Impressions"], ["likes", "Likes"]],
};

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
    console.warn(`✗ ${label}: ${(error as Error).message}`);
    return undefined;
  }
}

const env = process.env;
const previous = readPrevious();

const [gh, yt, ig, th, buf] = await Promise.all([
  attempt("GitHub", true, github),
  attempt("YouTube", !!env.YOUTUBE_API_KEY, () => youtube(env.YOUTUBE_API_KEY!)),
  attempt("Instagram", !!env.INSTAGRAM_TOKEN, () => instagram(env.INSTAGRAM_TOKEN!)),
  attempt("Threads", !!env.THREADS_TOKEN, () => threads(env.THREADS_TOKEN!)),
  attempt("Buffer", !!env.BUFFER_API_KEY, () => bufferRecent(env.BUFFER_API_KEY!)),
]);

// Per platform and metric: the platform's API first, then Buffer. If both
// failed, keep the previous numbers.
const api: Partial<Record<PostPlatform, Recent>> = {
  ...(ig && { instagram: ig.recent }),
  ...(th && { threads: th.recent }),
};
const recent: NonNullable<Stats["recent"]> = { ...previous.recent };
for (const platform of ["instagram", "threads", "x"] as const) {
  const fromApi = api[platform];
  const fromBuffer = buf?.recent[platform];
  if (!fromApi && !fromBuffer) continue;
  const merged: NonNullable<Stats["recent"]>[PostPlatform] = { metrics: {}, sources: {} };
  const metrics = new Set([...Object.keys(fromApi ?? {}), ...Object.keys(fromBuffer ?? {})]) as Set<Metric>;
  for (const metric of metrics) {
    if (fromApi?.[metric] !== undefined) {
      merged.metrics[metric] = fromApi[metric];
      merged.sources[metric] = "api";
    } else if (fromBuffer?.[metric] !== undefined) {
      merged.metrics[metric] = fromBuffer[metric];
      merged.sources[metric] = "buffer";
    }
  }
  recent[platform] = merged;
}

const recentDetails: Partial<Record<PostPlatform, Detail[]>> = {};
for (const [platform, data] of Object.entries(recent) as [PostPlatform, NonNullable<Stats["recent"]>[PostPlatform]][]) {
  if (!data) continue;
  // Leave out zeros and metrics nobody reports.
  recentDetails[platform] = CARD_METRICS[platform].flatMap(([metric, label]) => {
    const value = data.metrics[metric];
    return value ? [{ label, value, period: "30d" as const, source: data.sources[metric] }] : [];
  });
}

const sum = (metric: Metric) =>
  Object.values(recent).reduce((total, data) => total + (data?.metrics[metric] ?? 0), 0);

const next: Stats = {
  updatedAt: previous.updatedAt,
  followers: {
    ...previous.followers,
    ...(gh && { github: gh.followers }),
    ...(yt && { youtube: yt.subscribers }),
    ...(ig && { instagram: ig.followers }),
    ...(th && { threads: th.followers }),
  },
  details: {
    ...previous.details,
    ...(gh && { github: gh.details }),
    ...(yt && { youtube: yt.details }),
    ...recentDetails,
  },
  recent,
  last30Days:
    Object.keys(recent).length > 0
      ? {
          posts: sum("posts"),
          views: sum("views"),
          likes: sum("likes"),
          comments: sum("comments"),
          metricsUpdatedAt: buf?.metricsUpdatedAt ?? previous.last30Days?.metricsUpdatedAt ?? null,
        }
      : previous.last30Days,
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
