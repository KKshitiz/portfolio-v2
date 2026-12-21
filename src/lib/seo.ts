import type { Metadata } from "next";
import { SOCIAL_LINKS } from "@/lib/nav";
import { SOCIALS } from "@/lib/socials";

/** Single source of truth for everything search engines and link previews read. */
export const SITE = {
  url: "https://kshitizkamal.in",
  name: "Kshitiz Kamal",
  author: "Kshitiz Kamal",
  jobTitle: "Full-stack developer",
  locale: "en_US",
  twitterHandle: SOCIALS.find((s) => s.platform === "x")?.handle ?? "@thekshitizkamal",
  description:
    "Kshitiz Kamal is a full-stack developer building mobile and web apps with Flutter, Next.js and TypeScript. Essays, notes and projects on software, design and the craft of building things.",
  keywords: [
    "Kshitiz Kamal",
    "full-stack developer",
    "Flutter developer",
    "Next.js",
    "TypeScript",
    "mobile app development",
    "web development",
  ],
  sameAs: SOCIAL_LINKS.map((s) => s.link),
} as const;

/** Stable @id of the site's Person entity, referenced from every JSON-LD block. */
export const PERSON_ID = `${SITE.url}/#person`;
export const WEBSITE_ID = `${SITE.url}/#website`;

export function absoluteUrl(path = "/"): string {
  return new URL(path, SITE.url).toString();
}

/**
 * Generated Open Graph card for a page. Served by src/app/og/[...key]/route.tsx,
 * e.g. ogImagePath("blogs", "my-post") -> /og/blogs/my-post.
 */
export function ogImagePath(section: string, slug: string): string {
  return `/og/${section}/${slug}`;
}

export const FEED_ALTERNATE = {
  "application/rss+xml": [{ url: "/feed.xml", title: `${SITE.name} — Writing & notes` }],
};

/** A short title for an untitled note: its first sentence if that fits, else a word-boundary cut. */
export function noteTitle(text: string, max = 60): string {
  const firstSentence = text.match(/^.+?[.!?](?=\s|$)/)?.[0];
  return firstSentence && firstSentence.length <= max ? firstSentence : truncate(text, max);
}

interface BuildMetadataInput {
  /** Page title without the site suffix. Omit for the home page. */
  title?: string;
  description: string;
  /** Route path, used for the canonical URL and og:url. */
  path: string;
  /** Share image path or URL. Defaults to the static site card. */
  image?: string;
  type?: "website" | "article" | "profile";
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
  noindex?: boolean;
}

/**
 * Per-page metadata with a canonical URL and complete Open Graph / Twitter
 * tags. Next merges metadata shallowly, so a page that sets `openGraph` at all
 * replaces the root layout's whole object; building it here every time keeps
 * the image, site name and locale from silently dropping out.
 */
export function buildMetadata({
  title,
  description,
  path,
  image = "/og-image.jpg",
  type = "website",
  publishedTime,
  modifiedTime,
  tags,
  noindex,
}: BuildMetadataInput): Metadata {
  const fullTitle = title ? `${title} — ${SITE.name}` : SITE.name;
  const images = [{ url: image, width: 1200, height: 630, alt: title ?? SITE.name }];

  return {
    title: title ?? { absolute: SITE.name },
    description,
    // Re-declare the feed: a page's `alternates` replaces the root layout's.
    alternates: { canonical: path, types: FEED_ALTERNATE },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: SITE.name,
      locale: SITE.locale,
      images,
      ...(type === "article"
        ? {
            type: "article",
            publishedTime,
            modifiedTime: modifiedTime ?? publishedTime,
            authors: [SITE.url],
            tags,
          }
        : { type }),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      creator: SITE.twitterHandle,
      images: [image],
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Markdown to a single line of plain text, for descriptions and feeds. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/(\*\*|__|\*|_|~~)(.+?)\1/g, "$2")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cut at a word boundary so the result, ellipsis included, fits in `max`. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:!?-]+$/, "")}…`;
}

/** Latest of a set of ISO dates, for sitemap lastModified on list pages. */
export function latestDate(dates: (string | undefined)[]): Date | undefined {
  const times = dates
    .filter((d): d is string => Boolean(d))
    .map((d) => new Date(d).getTime())
    .filter((t) => !Number.isNaN(t));
  return times.length ? new Date(Math.max(...times)) : undefined;
}

// --- Structured data (schema.org JSON-LD) ------------------------------------

export function personSchema() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: SITE.author,
    url: SITE.url,
    jobTitle: SITE.jobTitle,
    sameAs: [...SITE.sameAs],
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE.url,
    name: SITE.name,
    description: SITE.description,
    inLanguage: "en",
    author: { "@id": PERSON_ID },
    publisher: { "@id": PERSON_ID },
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Wrap one or more entities in a single JSON-LD document. */
export function graph(...nodes: Record<string, unknown>[]) {
  return { "@context": "https://schema.org", "@graph": nodes };
}
