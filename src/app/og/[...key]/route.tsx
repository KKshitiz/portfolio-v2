import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import {
  getAllBlogPosts,
  getAllMicroPosts,
  getBlogPost,
  getMicroPost,
  getReadingTime,
} from "@/lib/content";
import { formatDate } from "@/lib/format";
import { NAV_LINKS } from "@/lib/nav";
import { plainText, SITE, truncate } from "@/lib/seo";

/**
 * Open Graph cards, rendered once at build time:
 *   /og/blogs/<slug>   essay title + date + reading time
 *   /og/micro/<slug>   the note's opening text
 *   /og/page/<name>    section pages (writing, micro, projects, about, health)
 *
 * A route handler rather than opengraph-image.tsx files because file-based
 * metadata always wins over generateMetadata, and a blog post's own cover
 * image (frontmatter `image`) should take precedence over the generated card.
 */

export const dynamic = "force-static";
export const dynamicParams = false;

const SIZE = { width: 1200, height: 630 };

const COLORS = {
  background: "#080808",
  foreground: "#efe8dc",
  muted: "#a69e90",
  subtle: "#7d766b",
  border: "#242424",
  highlight: "#f2825a",
};

const PAGE_SUBTITLES: Record<string, string> = {
  blogs: "Essays on software, design and the craft of building things.",
  micro: "Short notes, thoughts and quick updates.",
  projects: "Things I've designed, built and shipped.",
  health: "Sleep, recovery, training and biomarkers, updated automatically.",
  socials: "Homelabs, smart home, DIY and Raspberry Pi, across every platform.",
  about: "Full-stack developer, working across mobile and web.",
};

// Section number and name come from the nav, so the cards follow it.
const PAGES: Record<string, { kicker: string; title: string; subtitle: string }> = Object.fromEntries(
  NAV_LINKS.filter((item) => PAGE_SUBTITLES[item.link.slice(1)]).map((item) => [
    item.link.slice(1),
    { kicker: `${item.index} · ${item.name}`, title: item.name, subtitle: PAGE_SUBTITLES[item.link.slice(1)] },
  ])
);

export function generateStaticParams() {
  return [
    ...Object.keys(PAGES).map((name) => ({ key: ["page", name] })),
    ...getAllBlogPosts().map((p) => ({ key: ["blogs", p.slug] })),
    ...getAllMicroPosts().map((p) => ({ key: ["micro", p.slug] })),
  ];
}

interface Card {
  kicker: string;
  title: string;
  subtitle?: string;
  /** Long note text reads better smaller and upright than as a headline. */
  body?: boolean;
}

function resolveCard(section: string, slug: string): Card | null {
  if (section === "page") return PAGES[slug] ?? null;

  if (section === "blogs") {
    const post = getBlogPost(slug);
    if (!post) return null;
    const { title, date, description } = post.frontmatter;
    return {
      kicker: `Essay · ${formatDate(date, { year: "numeric", month: "long", day: "numeric" })} · ${getReadingTime(post.content)} min read`,
      title,
      subtitle: truncate(description ?? "", 140),
    };
  }

  if (section === "micro") {
    const post = getMicroPost(slug);
    if (!post) return null;
    return {
      kicker: `Note · ${formatDate(post.frontmatter.date, { year: "numeric", month: "long", day: "numeric" })}`,
      title: truncate(plainText(post.content), 180),
      body: true,
    };
  }

  return null;
}

/**
 * Newsreader (the site's serif) as static TTFs. Satori can't read woff2 or
 * variable fonts, so ask Google Fonts' CSS API for static TrueType files.
 * Falls back to the built-in sans if the fetch fails, so a network blip never
 * breaks the build.
 */
async function loadNewsreader(): Promise<{ name: string; data: ArrayBuffer; style: "normal" | "italic"; weight: 400 | 500 }[]> {
  try {
    const css = await fetch(
      "https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@0,400;0,500;1,400",
      // A non-browser UA gets one unsubsetted TrueType file per face.
      { headers: { "User-Agent": "node" } }
    ).then((r) => r.text());

    const faces = [...css.matchAll(/font-style: (normal|italic);[\s\S]*?font-weight: (\d+);[\s\S]*?src: url\(([^)]+)\) format\('truetype'\)/g)];
    const loaded = await Promise.all(
      faces.map(async ([, style, weight, url]) => ({
        name: "Newsreader",
        style: style as "normal" | "italic",
        weight: Number(weight) as 400 | 500,
        data: await fetch(url).then((r) => r.arrayBuffer()),
      }))
    );
    // Satori uses the first face for text with no explicit style, so keep an
    // upright one first or every unstyled label renders italic.
    return loaded.sort((a, b) => Number(a.style === "italic") - Number(b.style === "italic"));
  } catch {
    return [];
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const { key } = await params;
  const [section, slug] = key;
  const card = key.length === 2 ? resolveCard(section, slug) : null;
  if (!card) notFound();

  const fonts = await loadNewsreader();
  const serif = fonts.length ? "Newsreader" : "sans-serif";
  const titleSize = card.body ? 52 : card.title.length > 60 ? 68 : 84;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: COLORS.background,
          color: COLORS.foreground,
          borderTop: `8px solid ${COLORS.highlight}`,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 24,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: COLORS.subtle,
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              background: COLORS.highlight,
              marginRight: 18,
              alignSelf: "center",
            }}
          />
          {card.kicker}
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontFamily: serif,
              fontWeight: 500,
              fontStyle: card.body ? "italic" : "normal",
              fontSize: titleSize,
              lineHeight: card.body ? 1.25 : 1.05,
              letterSpacing: card.body ? -0.5 : -2,
              display: "flex",
            }}
          >
            {card.title}
          </div>
          {card.subtitle && (
            <div
              style={{
                fontFamily: serif,
                fontStyle: "italic",
                fontWeight: 400,
                fontSize: 34,
                lineHeight: 1.3,
                color: COLORS.muted,
                marginTop: 28,
                display: "flex",
              }}
            >
              {card.subtitle}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `1px solid ${COLORS.border}`,
            paddingTop: 28,
            fontSize: 26,
          }}
        >
          <span style={{ fontFamily: serif, fontSize: 34, letterSpacing: -0.5 }}>
            {SITE.name}
            <span style={{ color: COLORS.highlight }}>.</span>
          </span>
          <span style={{ color: COLORS.subtle, letterSpacing: 2 }}>kshitizkamal.in</span>
        </div>
      </div>
    ),
    { ...SIZE, fonts }
  );
}
