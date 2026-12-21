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
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const OUT = new URL("../content/social-stats.json", import.meta.url);
/** Downloaded thumbnails for the top posts, served from /social/top/. */
const THUMBS_DIR = new URL("../public/social/top/", import.meta.url);
const THUMBS_PUBLIC = "/social/top/";
const TOP_COUNT = 3;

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

/** A best-performing post, video or repo, shown as a preview on /socials. */
type TopPost = {
  id: string;
  url: string;
  /** Title, caption or post text, trimmed. */
  text: string;
  date?: string;
  /** The number it's ranked by, then an optional second one. */
  stats: { label: string; value: number }[];
  /** Local thumbnail path under /social/top/, if the post has an image. */
  image?: string;
  /** Extra line for repos, e.g. the language. */
  note?: string;
};
type TopPlatform = "youtube" | "instagram" | "threads" | "github";

type Stats = {
  updatedAt: string | null;
  /** All-time top posts per platform. */
  top?: Partial<Record<TopPlatform, TopPost[]>>;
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

/** fetch, retried twice on network errors (not on HTTP error statuses). */
async function fetchRetry(url: string, init?: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

async function getJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetchRetry(url, init);
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  return res.json();
}

/** Collapse whitespace, drop hashtags (unless that leaves nothing) and trim. */
function trimText(text: string | undefined, max = 140): string {
  const spaced = (text ?? "").replace(/\s+/g, " ").trim();
  const clean = spaced.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "").trim() || spaced;
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function topBy<T>(items: T[], score: (item: T) => number): T[] {
  return [...items].sort((a, b) => score(b) - score(a)).slice(0, TOP_COUNT);
}

const IMAGE_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Save a thumbnail under public/social/top/ and return its public path.
 * Instagram and Threads image URLs are signed and expire, so the site can't
 * link to them. Files are named after the post, so an unchanged top list
 * downloads nothing. Returns undefined if the download fails.
 */
async function saveThumb(name: string, url: string | undefined): Promise<string | undefined> {
  if (!url) return undefined;
  mkdirSync(THUMBS_DIR, { recursive: true });
  const existing = readdirSync(THUMBS_DIR).find((f) => f.startsWith(`${name}.`));
  if (existing) return THUMBS_PUBLIC + existing;
  try {
    const res = await fetchRetry(url);
    const ext = IMAGE_EXT[(res.headers.get("content-type") ?? "").split(";")[0]];
    if (!res.ok || !ext) throw new Error(`${res.status} ${res.headers.get("content-type")}`);
    const file = `${name}.${ext}`;
    writeFileSync(new URL(file, THUMBS_DIR), Buffer.from(await res.arrayBuffer()));
    return THUMBS_PUBLIC + file;
  } catch (error) {
    console.log(`  thumbnail ${name} not saved: ${(error as Error).message}`);
    return undefined;
  }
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

async function github(): Promise<{ followers: number; details: Detail[]; top: TopPost[] }> {
  const headers = githubHeaders();
  const user = (await getJson(`https://api.github.com/users/${GITHUB_USER}`, {
    headers,
  })) as { followers: number; public_repos: number };

  // Stars across the repos I own (forks don't count).
  type Repo = {
    name: string;
    html_url: string;
    description: string | null;
    language: string | null;
    fork: boolean;
    stargazers_count: number;
    forks_count: number;
  };
  const owned: Repo[] = [];
  for (let page = 1; page <= 10; page++) {
    const repos = (await getJson(
      `https://api.github.com/users/${GITHUB_USER}/repos?type=owner&per_page=100&page=${page}`,
      { headers }
    )) as Repo[];
    owned.push(...repos.filter((repo) => !repo.fork));
    if (repos.length < 100) break;
  }
  const stars = owned.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const top = topBy(owned, (repo) => repo.stargazers_count).map((repo) => ({
    id: repo.name,
    url: repo.html_url,
    text: trimText(repo.description ?? ""),
    stats: [
      { label: "Stars", value: repo.stargazers_count },
      { label: "Forks", value: repo.forks_count },
    ],
    note: [repo.name, repo.language].filter(Boolean).join(" · "),
  }));

  return {
    followers: user.followers,
    details: [
      { label: "Stars", value: stars, period: "total" },
      { label: "Public repos", value: user.public_repos, period: "total" },
    ],
    top,
  };
}

async function youtube(
  key: string
): Promise<{ subscribers: number; details: Detail[]; top: TopPost[] }> {
  const yt = async <T,>(path: string, params: Record<string, string>) => {
    const u = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    u.searchParams.set("key", key);
    return (await getJson(u.toString())) as T;
  };
  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "statistics,contentDetails");
  url.searchParams.set("forHandle", YOUTUBE_HANDLE);
  url.searchParams.set("key", key);
  const data = (await getJson(url.toString())) as {
    items?: {
      statistics: {
        subscriberCount?: string;
        viewCount?: string;
        videoCount?: string;
      };
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
    }[];
  };
  const statistics = data.items?.[0]?.statistics;
  const uploads = data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (statistics?.subscriberCount === undefined) {
    throw new Error("channel not found or subscriber count hidden");
  }
  // Every upload (1 quota unit per 50), then their stats (1 unit per 50).
  const ids: string[] = [];
  let pageToken: string | undefined;
  for (let i = 0; uploads && i < 20; i++) {
    const page = await yt<{
      items: { contentDetails: { videoId: string } }[];
      nextPageToken?: string;
    }>("playlistItems", {
      part: "contentDetails",
      playlistId: uploads,
      maxResults: "50",
      ...(pageToken && { pageToken }),
    });
    ids.push(...page.items.map((item) => item.contentDetails.videoId));
    pageToken = page.nextPageToken;
    if (!pageToken) break;
  }
  type Video = {
    id: string;
    snippet: {
      title: string;
      publishedAt: string;
      thumbnails: Record<string, { url: string }>;
    };
    statistics: { viewCount?: string; likeCount?: string };
  };
  const videos: Video[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const page = await yt<{ items: Video[] }>("videos", {
      part: "snippet,statistics",
      id: ids.slice(i, i + 50).join(","),
    });
    videos.push(...page.items);
  }
  const top: TopPost[] = [];
  for (const video of topBy(videos, (v) => Number(v.statistics.viewCount ?? 0))) {
    const thumbs = video.snippet.thumbnails;
    top.push({
      id: video.id,
      url: `https://www.youtube.com/watch?v=${video.id}`,
      text: trimText(video.snippet.title),
      date: video.snippet.publishedAt,
      stats: [
        { label: "Views", value: Number(video.statistics.viewCount ?? 0) },
        { label: "Likes", value: Number(video.statistics.likeCount ?? 0) },
      ],
      image: await saveThumb(
        `youtube-${video.id}`,
        (thumbs.medium ?? thumbs.high ?? thumbs.default)?.url
      ),
    });
  }

  return {
    top,
    subscribers: Number(statistics.subscriberCount),
    details: [
      { label: "Total views", value: Number(statistics.viewCount ?? 0), period: "total" },
      { label: "Videos", value: Number(statistics.videoCount ?? 0), period: "total" },
    ],
  };
}

/** Instagram follower count plus totals for posts from the last 30 days. */
async function instagram(
  token: string
): Promise<{ followers: number; recent: Recent; top: TopPost[] }> {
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

  // Every post, newest first (capped at 200).
  type Media = {
    id: string;
    timestamp: string;
    like_count?: number;
    comments_count?: number;
    caption?: string;
    permalink?: string;
    media_type?: string;
    media_url?: string;
    thumbnail_url?: string;
    views?: number;
    saves?: number;
  };
  const all: Media[] = [];
  let page = await call<{ data: Media[]; paging?: { next?: string } }>(`${account.id}/media`, {
    fields:
      "timestamp,like_count,comments_count,caption,permalink,media_type,media_url,thumbnail_url",
    limit: "50",
  });
  for (;;) {
    all.push(...page.data);
    if (!page.paging?.next || all.length >= 200) break;
    page = (await getJson(page.paging.next)) as typeof page;
  }
  const media = all.filter((m) => new Date(m.timestamp) >= WINDOW_START);

  const recent: Recent = {
    posts: media.length,
    likes: media.reduce((sum, m) => sum + (m.like_count ?? 0), 0),
    comments: media.reduce((sum, m) => sum + (m.comments_count ?? 0), 0),
  };

  // Views and saves need the instagram_manage_insights permission. Without
  // it the first call fails: Buffer fills in the 30-day numbers and the top
  // posts are ranked by likes instead.
  let hasViews = false;
  try {
    for (const m of all) {
      const data = await call<{ data: { name: string; values: { value: number }[] }[] }>(
        `${m.id}/insights`,
        { metric: "views,saved" }
      );
      for (const metric of data.data) {
        if (metric.name === "views") m.views = metric.values[0]?.value ?? 0;
        if (metric.name === "saved") m.saves = metric.values[0]?.value ?? 0;
      }
    }
    hasViews = true;
    recent.views = media.reduce((sum, m) => sum + (m.views ?? 0), 0);
    recent.saves = media.reduce((sum, m) => sum + (m.saves ?? 0), 0);
  } catch (error) {
    console.log(`  Instagram views and saves not available: ${(error as Error).message}`);
  }

  const top: TopPost[] = [];
  for (const m of topBy(all, (m) => (hasViews ? m.views ?? 0 : m.like_count ?? 0))) {
    top.push({
      id: m.id,
      url: m.permalink ?? `https://www.instagram.com/${INSTAGRAM_USERNAME}/`,
      text: trimText(m.caption),
      date: m.timestamp,
      stats: hasViews
        ? [
            { label: "Views", value: m.views ?? 0 },
            { label: "Likes", value: m.like_count ?? 0 },
          ]
        : [
            { label: "Likes", value: m.like_count ?? 0 },
            { label: "Comments", value: m.comments_count ?? 0 },
          ],
      image: await saveThumb(
        `instagram-${m.id}`,
        m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url ?? m.thumbnail_url
      ),
    });
  }

  return { followers: account.followers_count, recent, top };
}

/** Threads follower count plus totals for posts from the last 30 days. */
async function threads(
  token: string
): Promise<{ followers: number; recent: Recent; top: TopPost[] }> {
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

  // Recent posts, newest first (capped at 50: each needs its own insights call).
  type Post = {
    id: string;
    timestamp: string;
    text?: string;
    permalink?: string;
    media_type?: string;
    media_url?: string;
    thumbnail_url?: string;
    is_quote_post?: boolean;
    stats?: Partial<Record<Metric, number>>;
  };
  const posts: Post[] = [];
  let page = await call<{ data: Post[]; paging?: { next?: string } }>("me/threads", {
    fields: "id,timestamp,text,permalink,media_type,media_url,thumbnail_url",
    limit: "50",
  });
  for (;;) {
    posts.push(...page.data);
    if (!page.paging?.next || page.data.length === 0 || posts.length >= 50) break;
    page = (await getJson(page.paging.next)) as typeof page;
  }
  posts.splice(50);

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
    post.stats = {};
    for (const metric of data.data) {
      const key = map[metric.name];
      if (key) post.stats[key] = metric.values?.[0]?.value ?? 0;
    }
  }

  const inWindow = posts.filter((p) => new Date(p.timestamp) >= WINDOW_START);
  const total = (metric: Metric) =>
    inWindow.reduce((sum, p) => sum + (p.stats?.[metric] ?? 0), 0);
  const recent: Recent = {
    posts: inWindow.length,
    views: total("views"),
    likes: total("likes"),
    comments: total("comments"),
    reposts: total("reposts"),
  };

  const top: TopPost[] = [];
  for (const post of topBy(posts, (p) => p.stats?.views ?? 0)) {
    const image =
      post.media_type === "IMAGE"
        ? post.media_url
        : post.media_type === "VIDEO"
          ? post.thumbnail_url
          : undefined;
    top.push({
      id: post.id,
      url: post.permalink ?? "https://www.threads.net/@kshitiz.kamal",
      text: trimText(post.text, 220),
      date: post.timestamp,
      stats: [
        { label: "Views", value: post.stats?.views ?? 0 },
        { label: "Likes", value: post.stats?.likes ?? 0 },
      ],
      image: await saveThumb(`threads-${post.id}`, image),
    });
  }

  return { followers, recent, top };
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
    console.log(`✓ ${label}:`, JSON.stringify(value).slice(0, 200));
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
function previousFromBuffer(platform: PostPlatform): Recent | undefined {
  const prev = previous.recent?.[platform];
  if (!prev) return undefined;
  const metrics: Recent = {};
  for (const [metric, source] of Object.entries(prev.sources) as [Metric, Source][]) {
    if (source === "buffer") metrics[metric] = prev.metrics[metric];
  }
  return Object.keys(metrics).length > 0 ? metrics : undefined;
}

const recent: NonNullable<Stats["recent"]> = { ...previous.recent };
for (const platform of ["instagram", "threads", "x"] as const) {
  const fromApi = api[platform];
  // If Buffer itself failed, reuse the numbers it gave last time.
  const fromBuffer = buf
    ? buf.recent[platform]
    : previousFromBuffer(platform);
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
  // Per platform: a source that failed keeps its previous top posts.
  top: {
    ...previous.top,
    ...(yt && { youtube: yt.top }),
    ...(ig && { instagram: ig.top }),
    ...(th && { threads: th.top }),
    ...(gh && { github: gh.top }),
  },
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

// Remove thumbnails no longer in any top list.
if (existsSync(THUMBS_DIR)) {
  const used = new Set(
    Object.values(next.top ?? {}).flatMap((posts) => posts?.map((p) => p.image) ?? [])
  );
  for (const file of readdirSync(THUMBS_DIR)) {
    if (!used.has(THUMBS_PUBLIC + file)) rmSync(new URL(file, THUMBS_DIR));
  }
}

writeFileSync(OUT, JSON.stringify(next, null, 2) + "\n");
console.log(changed ? "Wrote content/social-stats.json" : "No changes");
