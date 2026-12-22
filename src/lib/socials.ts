/**
 * Single source of truth for social profiles. Used by the home page
 * and the site footer. Order here is the order shown on the site.
 *
 * `followers` is optional. GitHub, YouTube, Instagram and Threads counts are
 * filled in automatically from content/social-stats.json, which a daily
 * GitHub Action updates (scripts/update-social-stats.mts). For the rest
 * (LinkedIn, X) type a number here by hand, or leave it out.
 * An automatic count wins over a hand-typed one.
 */
import stats from "../../content/social-stats.json";

export type SocialPlatform = "instagram" | "youtube" | "threads" | "linkedin" | "github" | "x";

/** An extra number for a platform's card, e.g. total views on YouTube. */
export type SocialDetail = {
  label: string;
  value: number;
  /** "total" = all time, "30d" = posts from the last 30 days. */
  period: "total" | "30d";
  /** Where a 30-day number came from: the platform's own API, or Buffer. */
  source?: "api" | "buffer";
};

/** A best-performing post, video or repo (all time), shown on /socials. */
export type TopPost = {
  id: string;
  url: string;
  text: string;
  date?: string;
  /** The number it's ranked by first. */
  stats: { label: string; value: number }[];
  /** Local thumbnail under /social/top/. */
  image?: string;
  note?: string;
};

export type Social = {
  platform: SocialPlatform;
  label: string;
  handle: string;
  url: string;
  followers?: number;
  /** "auto" when the count comes from the daily stats job. */
  followersSource?: "auto" | "manual";
  /** Extra numbers from the daily stats job. Empty when there are none. */
  details: SocialDetail[];
  /** All-time top posts from the daily stats job. Empty when there are none. */
  top: TopPost[];
};

const CURATED: Omit<Social, "details" | "top">[] = [
  {
    platform: "instagram",
    label: "Instagram",
    handle: "@kshitiz.kamal",
    url: "https://www.instagram.com/kshitiz.kamal/",
  },
  {
    platform: "youtube",
    label: "YouTube",
    handle: "@KshitizKamal",
    url: "https://www.youtube.com/@KshitizKamal",
  },
  {
    platform: "threads",
    label: "Threads",
    handle: "@kshitiz.kamal",
    url: "https://www.threads.net/@kshitiz.kamal",
  },
  {
    platform: "linkedin",
    label: "LinkedIn",
    handle: "kshitiz-kamal",
    url: "https://www.linkedin.com/in/kshitiz-kamal/",
  },
  {
    platform: "github",
    label: "GitHub",
    handle: "KKshitiz",
    url: "https://github.com/KKshitiz",
  },
  {
    platform: "x",
    label: "X",
    handle: "@thekshitizkamal",
    url: "https://x.com/thekshitizkamal",
  },
];

const autoFollowers = stats.followers as Partial<
  Record<SocialPlatform, number>
>;

const autoDetails = ((stats as { details?: unknown }).details ?? {}) as Partial<
  Record<SocialPlatform, SocialDetail[]>
>;

const autoTop = ((stats as { top?: unknown }).top ?? {}) as Partial<
  Record<SocialPlatform, TopPost[]>
>;

export const SOCIALS: Social[] = CURATED.map((curated) => {
  const social: Social = {
    ...curated,
    details: autoDetails[curated.platform] ?? [],
    top: autoTop[curated.platform] ?? [],
  };
  const auto = autoFollowers[social.platform];
  if (auto !== undefined) {
    return { ...social, followers: auto, followersSource: "auto" };
  }
  if (social.followers !== undefined) {
    return { ...social, followersSource: "manual" };
  }
  return social;
});

/** When the daily stats job last changed a number (ISO), or null. */
export const STATS_UPDATED_AT = stats.updatedAt as string | null;

export type RecentActivity = {
  posts: number;
  views?: number;
  likes: number;
  comments: number;
  metricsUpdatedAt: string | null;
};

/** Last-30-day totals across Instagram, Threads and X (via Buffer). */
export const RECENT_ACTIVITY = stats.last30Days as RecentActivity | null;

/** Followers across every platform with a count. */
export const TOTAL_FOLLOWERS = SOCIALS.reduce(
  (total, social) => total + (social.followers ?? 0),
  0
);

/** 12400 -> "12.4K" */
export function formatFollowers(count: number): string {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count);
}
