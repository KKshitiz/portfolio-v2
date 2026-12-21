import type { MetadataRoute } from "next";
import { getAllBlogPosts, getAllMicroPosts } from "@/lib/content";
import { absoluteUrl, latestDate } from "@/lib/seo";

// /health is left out while it is noindexed (see its page metadata).
export default function sitemap(): MetadataRoute.Sitemap {
  const blogPosts = getAllBlogPosts();
  const microPosts = getAllMicroPosts();

  const lastBlog = latestDate(
    blogPosts.map((p) => p.frontmatter.updated ?? p.frontmatter.date)
  );
  const lastMicro = latestDate(microPosts.map((p) => p.frontmatter.date));
  const lastAny = latestDate([lastBlog?.toISOString(), lastMicro?.toISOString()]);

  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: lastAny, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/blogs"), lastModified: lastBlog, changeFrequency: "weekly", priority: 0.9 },
    { url: absoluteUrl("/micro"), lastModified: lastMicro, changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/projects"), changeFrequency: "monthly", priority: 0.8 },
    { url: absoluteUrl("/socials"), changeFrequency: "daily", priority: 0.5 },
    { url: absoluteUrl("/about"), changeFrequency: "yearly", priority: 0.7 },
  ];

  const blog: MetadataRoute.Sitemap = blogPosts.map((post) => ({
    url: absoluteUrl(`/blogs/${post.slug}`),
    lastModified: new Date(post.frontmatter.updated ?? post.frontmatter.date),
    changeFrequency: "monthly",
    priority: 0.8,
    ...(post.frontmatter.image ? { images: [absoluteUrl(post.frontmatter.image)] } : {}),
  }));

  const micro: MetadataRoute.Sitemap = microPosts.map((post) => ({
    url: absoluteUrl(`/micro/${post.slug}`),
    lastModified: new Date(post.frontmatter.date),
    changeFrequency: "yearly",
    priority: 0.4,
  }));

  return [...pages, ...blog, ...micro];
}
