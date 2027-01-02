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
  noteTitle,
  plainText,
  truncate,
  WEBSITE_ID,
} from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleTracker } from "@/components/article-tracker";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { rise } from "@/components/page-header";
import { countWords, getAllMicroPosts, getMicroPost } from "@/lib/content";
import { formatDate } from "@/lib/format";

interface MicroPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllMicroPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: MicroPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getMicroPost(slug);
  if (!post) return { title: "Post not found" };

  const text = plainText(post.content);
  return buildMetadata({
    title: noteTitle(text),
    description: truncate(text, 155),
    path: `/micro/${slug}`,
    image: ogImagePath("micro", slug),
    type: "article",
    publishedTime: post.frontmatter.date,
    tags: post.frontmatter.tags,
  });
}

export default async function MicroPostPage({ params }: MicroPostPageProps) {
  const { slug } = await params;
  const post = getMicroPost(slug);

  if (!post) {
    notFound();
  }

  const { date, tags } = post.frontmatter;
  const url = absoluteUrl(`/micro/${slug}`);
  const text = plainText(post.content);

  return (
    <article>
      <JsonLd
        data={graph(
          {
            "@type": "SocialMediaPosting",
            "@id": `${url}#post`,
            headline: truncate(text, 110),
            articleBody: text,
            url,
            mainEntityOfPage: url,
            datePublished: date,
            keywords: tags,
            inLanguage: "en",
            author: { "@id": PERSON_ID },
            isPartOf: { "@id": WEBSITE_ID },
          },
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Micro", path: "/micro" },
            { name: noteTitle(text), path: `/micro/${slug}` },
          ])
        )}
      />
      <Link
        href="/micro"
        className="rise mb-12 inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 font-mono text-[0.7rem] uppercase tracking-wider text-subtle transition-colors hover:border-[var(--border-strong)] hover:text-foreground"
      >
        <ArrowLeft size={13} />
        Micro
      </Link>

      {/* Notes have no title of their own; give the page a heading for search and screen readers. */}
      <h1 className="sr-only">{noteTitle(text)}</h1>
      <div className="tile rise micro-note p-7 sm:p-10" style={rise(1)}>
        <p className="kicker">
          <b>Note</b>&nbsp;&nbsp;
          <time dateTime={date}>
            {formatDate(date, { year: "numeric", month: "long", day: "numeric" })}
          </time>
        </p>
        <div className="mt-6">
          <ArticleTracker type="micro" slug={slug} words={countWords(post.content)}>
            <MarkdownRenderer content={post.content} />
          </ArticleTracker>
        </div>
        {tags && tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-1.5 border-t border-border pt-5">
            {tags.map((tag) => (
              <Link
                key={tag}
                href={`/micro?tag=${encodeURIComponent(tag)}`}
                className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[0.68rem] text-subtle transition-colors hover:border-[var(--border-strong)] hover:text-foreground"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
