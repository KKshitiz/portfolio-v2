import { getAllBlogPosts, getAllMicroPosts } from "@/lib/content";
import { absoluteUrl, noteTitle, plainText, SITE } from "@/lib/seo";

// RSS 2.0 feed of essays and micro notes, newest first. Rebuilt on deploy,
// which is when new content lands (Keystatic commits trigger a build).
export const dynamic = "force-static";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

interface FeedItem {
  title: string;
  url: string;
  date: string;
  description: string;
  categories: string[];
}

export function GET() {
  const items: FeedItem[] = [
    ...getAllBlogPosts().map((post) => ({
      title: post.frontmatter.title,
      url: absoluteUrl(`/blogs/${post.slug}`),
      date: post.frontmatter.date,
      description: post.frontmatter.description ?? "",
      categories: post.frontmatter.tags ?? [],
    })),
    ...getAllMicroPosts().map((post) => {
      const text = plainText(post.content);
      return {
        title: noteTitle(text, 80),
        url: absoluteUrl(`/micro/${post.slug}`),
        date: post.frontmatter.date,
        description: text,
        categories: post.frontmatter.tags ?? [],
      };
    }),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const feedUrl = absoluteUrl("/feed.xml");
  const lastBuild = items[0] ? new Date(items[0].date) : new Date();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE.name)}</title>
    <link>${SITE.url}</link>
    <description>${escapeXml(SITE.description)}</description>
    <language>en</language>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml" />
${items
  .map(
    (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${item.url}</link>
      <guid isPermaLink="true">${item.url}</guid>
      <pubDate>${new Date(item.date).toUTCString()}</pubDate>
      <description>${escapeXml(item.description)}</description>
${item.categories.map((c) => `      <category>${escapeXml(c)}</category>`).join("\n")}
    </item>`
  )
  .join("\n")}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
