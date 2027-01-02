import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import {
  absoluteUrl,
  breadcrumbSchema,
  buildMetadata,
  graph,
  ogImagePath,
  PERSON_ID,
  WEBSITE_ID,
} from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleTracker } from "@/components/article-tracker";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { rise } from "@/components/page-header";
import { countWords, getAllBlogPosts, getBlogPost, getReadingTime } from "@/lib/content";
import { formatDate } from "@/lib/format";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllBlogPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return { title: "Post not found" };

  const { title, description, image, date, updated, tags } = post.frontmatter;

  return buildMetadata({
    title,
    description,
    path: `/blogs/${slug}`,
    image: image || ogImagePath("blogs", slug),
    type: "article",
    publishedTime: date,
    modifiedTime: updated ?? undefined,
    tags,
  });
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getBlogPost(slug);

  if (!post) {
    notFound();
  }

  const { title, date, updated, tags, description, image } = post.frontmatter;
  const url = absoluteUrl(`/blogs/${slug}`);

  return (
    <article>
      <JsonLd
        data={graph(
          {
            "@type": "BlogPosting",
            "@id": `${url}#article`,
            headline: title,
            description,
            url,
            mainEntityOfPage: url,
            datePublished: date,
            dateModified: updated || date,
            image: absoluteUrl(image || ogImagePath("blogs", slug)),
            keywords: tags,
            wordCount: countWords(post.content),
            inLanguage: "en",
            author: { "@id": PERSON_ID },
            publisher: { "@id": PERSON_ID },
            isPartOf: { "@id": WEBSITE_ID },
          },
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Writing", path: "/blogs" },
            { name: title, path: `/blogs/${slug}` },
          ])
        )}
      />
      <Link
        href="/blogs"
        className="rise mb-12 inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 font-mono text-[0.7rem] uppercase tracking-wider text-subtle transition-colors hover:border-[var(--border-strong)] hover:text-foreground"
      >
        <ArrowLeft size={13} />
        Writing
      </Link>

      <header className="mb-12 border-b border-border pb-10">
        <p className="kicker rise" style={rise(1)}>
          <b>Essay</b>&nbsp;&nbsp;
          {formatDate(date, { year: "numeric", month: "long", day: "numeric" })}
          &nbsp;·&nbsp;{getReadingTime(post.content)} min read
        </p>
        <h1
          className="rise mt-5 font-serif text-[clamp(2.4rem,6vw,3.75rem)] leading-[1.02] tracking-[-0.03em]"
          style={rise(2)}
        >
          {title}
        </h1>
        {description && (
          <p className="rise mt-5 font-serif text-xl italic leading-snug text-muted sm:text-2xl" style={rise(3)}>
            {description}
          </p>
        )}
        {/* Guarded: Keystatic omits `tags` entirely when the list is empty. */}
        {tags && tags.length > 0 && (
          <ul className="rise mt-6 flex flex-wrap gap-1.5" style={rise(4)}>
            {tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[0.68rem] text-subtle"
              >
                {tag}
              </li>
            ))}
          </ul>
        )}
      </header>

      <div className="rise" style={rise(5)}>
        <ArticleTracker type="blog" slug={slug} words={countWords(post.content)}>
          <MarkdownRenderer content={post.content} />
        </ArticleTracker>
      </div>

      <footer className="mt-16">
        <Link href="/blogs" className="tile tile-link group">
          <p className="kicker">
            <b>01</b>&nbsp;&nbsp;Keep reading
          </p>
          <p className="mt-3 font-serif text-2xl tracking-tight transition-colors group-hover:text-highlight">
            All writing →
          </p>
        </Link>
      </footer>
    </article>
  );
}
