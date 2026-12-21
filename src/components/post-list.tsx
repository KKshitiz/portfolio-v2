import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { BlogFrontmatter, Post } from "@/lib/content";
import { getReadingTime } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { rise } from "@/components/page-header";

/** Numbered editorial index of posts: number, headline and standfirst, date. */
export function PostList({ posts }: { posts: Post<BlogFrontmatter>[] }) {
  return (
    <ol className="border-t border-border">
      {posts.map((post, i) => (
        <li key={post.slug} className="rise border-b border-border" style={rise(3 + i)}>
          <Link
            href={`/blogs/${post.slug}`}
            className="group -mx-3 grid grid-cols-[2.5rem_1fr] gap-x-4 gap-y-3 rounded-2xl px-3 py-8 transition-colors hover:bg-card sm:-mx-5 sm:grid-cols-[3.5rem_1fr_auto] sm:px-5 sm:py-10"
          >
            <span className="pt-2 font-mono text-xs text-highlight">
              {String(posts.length - i).padStart(2, "0")}
            </span>
            <div>
              <h2 className="font-serif text-3xl leading-[1.1] tracking-tight transition-colors group-hover:text-highlight sm:text-4xl">
                {post.frontmatter.title}
              </h2>
              <p className="mt-3 max-w-2xl leading-relaxed text-muted">
                {post.frontmatter.description}
              </p>
              {post.frontmatter.tags && post.frontmatter.tags.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {post.frontmatter.tags.map((tag) => (
                    <li
                      key={tag}
                      className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[0.68rem] text-subtle"
                    >
                      {tag}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="col-start-2 flex items-center gap-3 font-mono text-[0.7rem] uppercase tracking-wider text-subtle sm:col-start-3 sm:flex-col sm:items-end sm:pt-2">
              <time dateTime={post.frontmatter.date}>{formatDate(post.frontmatter.date)}</time>
              <span>{getReadingTime(post.content)} min read</span>
              <ArrowUpRight
                size={18}
                className="hidden text-subtle transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-highlight sm:mt-auto sm:block"
              />
            </div>
          </Link>
        </li>
      ))}
    </ol>
  );
}
