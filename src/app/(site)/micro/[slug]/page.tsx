import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { rise } from "@/components/page-header";
import { getAllMicroPosts, getMicroPost } from "@/lib/content";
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

  const preview = post.content.trim().slice(0, 100);
  return { title: preview, description: preview };
}

export default async function MicroPostPage({ params }: MicroPostPageProps) {
  const { slug } = await params;
  const post = getMicroPost(slug);

  if (!post) {
    notFound();
  }

  const { date, tags } = post.frontmatter;

  return (
    <article>
      <Link
        href="/micro"
        className="rise mb-12 inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 font-mono text-[0.7rem] uppercase tracking-wider text-subtle transition-colors hover:border-[var(--border-strong)] hover:text-foreground"
      >
        <ArrowLeft size={13} />
        Micro
      </Link>

      <div className="tile rise micro-note p-7 sm:p-10" style={rise(1)}>
        <p className="kicker">
          <b>Note</b>&nbsp;&nbsp;
          <time dateTime={date}>
            {formatDate(date, { year: "numeric", month: "long", day: "numeric" })}
          </time>
        </p>
        <div className="mt-6">
          <MarkdownRenderer content={post.content} />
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
