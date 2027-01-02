"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import type { MicroFrontmatter, Post } from "@/lib/content";
import { formatDate } from "@/lib/format";

interface MicroListProps {
  posts: Post<MicroFrontmatter>[];
  tags: { name: string; count: number }[];
}

/**
 * Filtering is driven by the `?tag=` query param rather than local state so a
 * filtered view is linkable and shareable. Reading it through useSearchParams
 * (instead of the page's searchParams prop) keeps /micro statically rendered.
 */
export function MicroList({ posts, tags }: MicroListProps) {
  const activeTag = useSearchParams().get("tag");

  const visiblePosts = activeTag
    ? posts.filter((post) => post.frontmatter.tags?.includes(activeTag))
    : posts;

  return (
    <>
      {tags.length > 0 && (
        <nav aria-label="Filter by tag" className="mb-10 flex flex-wrap gap-2">
          <TagLink label="All" count={posts.length} href="/micro" isActive={!activeTag} />
          {tags.map((tag) => (
            <TagLink
              key={tag.name}
              label={tag.name}
              count={tag.count}
              href={`/micro?tag=${encodeURIComponent(tag.name)}`}
              isActive={activeTag === tag.name}
              onClick={() => trackTag(tag.name, "filter_bar")}
            />
          ))}
        </nav>
      )}

      {visiblePosts.length === 0 ? (
        <p className="text-muted">
          Nothing tagged{" "}
          <span className="text-foreground">{activeTag}</span>.{" "}
          <Link href="/micro" className="text-link hover:underline underline-offset-4">
            Show all
          </Link>
        </p>
      ) : (
        <ul className="columns-1 gap-4 md:columns-2 lg:columns-3">
          {visiblePosts.map((post, i) => (
            <li
              key={post.slug}
              className="tile tile-link rise mb-4 break-inside-avoid"
              style={{ "--i": 3 + i } as React.CSSProperties}
            >
              <Link href={`/micro/${post.slug}`} className="group block">
                <time dateTime={post.frontmatter.date} className="kicker">
                  {formatDate(post.frontmatter.date)}
                </time>
                <p className="mt-4 font-serif text-xl leading-snug tracking-tight transition-colors group-hover:text-highlight">
                  {post.content.trim()}
                </p>
              </Link>
              {/* Outside the post link: nesting an <a> inside an <a> is invalid. */}
              {post.frontmatter.tags && post.frontmatter.tags.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {post.frontmatter.tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/micro?tag=${encodeURIComponent(tag)}`}
                      onClick={() => trackTag(tag, "post_card")}
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[0.68rem] transition-colors ${
                        activeTag === tag
                          ? "border-highlight text-highlight"
                          : "border-border text-subtle hover:border-border-strong hover:text-foreground"
                      }`}
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function trackTag(tag: string, location: "filter_bar" | "post_card") {
  posthog.capture("tag_filter_applied", { tag, location });
}

function TagLink({
  label,
  count,
  href,
  isActive,
  onClick,
}: {
  label: string;
  count?: number;
  href: string;
  isActive: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={isActive ? "page" : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
        isActive
          ? "border-[var(--border-strong)] bg-[var(--border-strong)] text-foreground"
          : "border-border text-muted hover:border-[var(--border-strong)] hover:text-foreground"
      }`}
    >
      {label}
      {count !== undefined && (
        <span className={`font-mono text-[0.68rem] ${isActive ? "text-highlight" : "text-subtle"}`}>{count}</span>
      )}
    </Link>
  );
}
