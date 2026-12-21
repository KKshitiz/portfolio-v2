/**
 * Single source of truth for social profiles. Used by the home page
 * and the site footer. Order here is the order shown on the site.
 *
 * `followers` is optional and curated by hand (no APIs, no cost):
 * update the number whenever you like, or leave it out to hide it.
 */
export type SocialPlatform = "instagram" | "youtube" | "threads" | "linkedin" | "github" | "x";

export type Social = {
  platform: SocialPlatform;
  label: string;
  handle: string;
  url: string;
  followers?: number;
};

export const SOCIALS: Social[] = [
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

/** 12400 -> "12.4K" */
export function formatFollowers(count: number): string {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count);
}
