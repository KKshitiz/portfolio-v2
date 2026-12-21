import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { getAllBlogPosts, getAllProjects, getReadingTime } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { RECENT_ACTIVITY, SOCIALS, formatFollowers } from "@/lib/socials";
import { SocialIcon } from "@/components/social-icon";

export default function Home() {
  const recentPosts = getAllBlogPosts().slice(0, 3);
  const featuredProjects = getAllProjects().filter(
    (project) => project.frontmatter.featured
  );

  return (
    <div className="flex flex-col gap-16">
      <section className="pt-4">
        <h1 className="font-serif text-4xl sm:text-5xl tracking-tight leading-[1.15] mb-5">
          Hi, I&apos;m Kshitiz.
        </h1>
        <p className="text-lg text-muted leading-relaxed max-w-xl">
          Full-stack developer working across mobile and web. I build useful
          software and write about the craft of making things.
        </p>
      </section>

      <section aria-labelledby="socials-heading">
        <div className="flex items-baseline justify-between mb-5">
          <h2
            id="socials-heading"
            className="text-xs uppercase tracking-[0.14em] text-subtle"
          >
            Find me on
          </h2>
          <Link
            href="/socials"
            className="text-xs text-subtle hover:text-foreground transition-colors"
          >
            All stats →
          </Link>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SOCIALS.map((social) => (
            <li key={social.platform}>
              <a
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3 rounded-lg border border-border px-4 py-3 hover:border-muted hover:bg-card transition-colors"
              >
                <SocialIcon
                  platform={social.platform}
                  size={18}
                  className="shrink-0 text-muted group-hover:text-foreground transition-colors"
                />
                <span className="flex flex-col min-w-0">
                  <span className="text-sm text-foreground">
                    {social.label}
                  </span>
                  <span className="text-xs text-subtle truncate">
                    {social.handle}
                  </span>
                </span>
                <span className="ml-auto flex items-center gap-2 text-xs text-subtle">
                  {social.followers !== undefined && (
                    <span className="tabular-nums">
                      {formatFollowers(social.followers)}
                    </span>
                  )}
                  <ArrowUpRight
                    size={13}
                    className="group-hover:text-foreground transition-colors"
                  />
                </span>
              </a>
            </li>
          ))}
        </ul>
        {RECENT_ACTIVITY && RECENT_ACTIVITY.posts > 0 && (
          <p className="mt-4 text-xs text-subtle">
            Last 30 days across Instagram, Threads and X:{" "}
            <span className="text-muted tabular-nums">
              {RECENT_ACTIVITY.posts} posts ·{" "}
              {formatFollowers(RECENT_ACTIVITY.likes)} likes ·{" "}
              {formatFollowers(RECENT_ACTIVITY.comments)} comments
            </span>
          </p>
        )}
      </section>

      {recentPosts.length > 0 && (
        <Section title="Writing" href="/blogs" linkLabel="All writing">
          <ul className="flex flex-col">
            {recentPosts.map((post) => (
              <li
                key={post.slug}
                className="border-t border-border first:border-t-0 first:pt-0 py-5"
              >
                <Link href={`/blogs/${post.slug}`} className="group block">
                  <h3 className="font-serif text-lg tracking-tight mb-1 group-hover:text-link transition-colors">
                    {post.frontmatter.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-subtle">
                    <time dateTime={post.frontmatter.date}>
                      {formatDate(post.frontmatter.date)}
                    </time>
                    <span aria-hidden="true">·</span>
                    <span>{getReadingTime(post.content)} min read</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {featuredProjects.length > 0 && (
        <Section title="Projects" href="/projects" linkLabel="All projects">
          <ul className="flex flex-col">
            {featuredProjects.map((project) => {
              const { name, description, hostedUrl } = project.frontmatter;
              return (
                <li
                  key={project.slug}
                  className="border-t border-border first:border-t-0 first:pt-0 py-5"
                >
                  <a
                    href={hostedUrl ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block"
                  >
                    <h3 className="font-serif text-lg tracking-tight mb-1 inline-flex items-baseline gap-1.5 group-hover:text-link transition-colors">
                      {name}
                      <ArrowUpRight
                        size={13}
                        className="text-subtle group-hover:text-link transition-colors shrink-0"
                      />
                    </h3>
                    <p className="text-sm text-muted leading-relaxed">
                      {description}
                    </p>
                  </a>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  href,
  linkLabel,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between mb-5">
        <h2 className="text-xs uppercase tracking-[0.14em] text-subtle">
          {title}
        </h2>
        <Link
          href={href}
          className="text-xs text-subtle hover:text-foreground transition-colors"
        >
          {linkLabel} →
        </Link>
      </div>
      {children}
    </section>
  );
}
