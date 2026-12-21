import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { rise } from "@/components/page-header";
import { getAllBlogPosts, getBlogPost, getReadingTime } from "@/lib/content";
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

  const { title, description, image, date } = post.frontmatter;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      publishedTime: date,
      images: image ? [image] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getBlogPost(slug);

  if (!post) {
    notFound();
  }

  const { title, date, tags, description } = post.frontmatter;

  return (
    <article>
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
        <MarkdownRenderer content={post.content} />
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
