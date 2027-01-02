import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProjectStats, ProjectThumbnail } from "@/components/project-preview";
import { HealthTile } from "@/components/home/health-tile";
import {
  getAllBlogPosts,
  getAllMicroPosts,
  getAllProjects,
  getReadingTime,
} from "@/lib/content";
import { formatDate } from "@/lib/format";
import { RECENT_ACTIVITY, SOCIALS, formatFollowers } from "@/lib/socials";
import { SocialIcon } from "@/components/social-icon";
import { JsonLd } from "@/components/json-ld";
import { TrackedLink } from "@/components/tracked-link";
import { buildMetadata, graph, personSchema, SITE, websiteSchema } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  description: SITE.description,
  path: "/",
});

// The health tile reads live data; match the hourly window /health uses.
export const revalidate = 3600;

export default function Home() {
  const posts = getAllBlogPosts();
  const [latestPost, ...olderPosts] = posts;
  const latestNote = getAllMicroPosts()[0];
  const featuredProjects = getAllProjects()
    .filter((project) => project.frontmatter.featured)
    .slice(0, 3);
  // Fill the six-column row whether one, two or three projects are featured.
  const projectSpan =
    { 1: "md:col-span-6", 2: "md:col-span-3" }[featuredProjects.length] ?? "md:col-span-2";
  // Tile numbers after the projects, which take 02 onwards.
  const noteNumber = featuredProjects.length + 2;
  const linksNumber = noteNumber + (latestNote ? 1 : 0);

  return (
    <div data-wide className="flex flex-col gap-14 sm:gap-20">
      <JsonLd data={graph(personSchema(), websiteSchema())} />
      <section className="pt-6 sm:pt-12">
        <p className="kicker rise mb-6">
          <b>●</b>&nbsp; Full-stack developer · Mobile &amp; web
        </p>
        <h1
          className="rise font-serif text-[clamp(2.9rem,9vw,6.5rem)] leading-[0.95] tracking-[-0.035em]"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          Hi, I&apos;m Kshitiz.
          <br />
          <span className="italic text-muted">
            I build useful software
            <span className="text-highlight">.</span>
          </span>
        </h1>
        <p
          className="rise mt-8 max-w-xl text-lg leading-relaxed text-muted"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          I work across mobile and web, and write about the craft of making
          things.
        </p>
      </section>

      <section aria-labelledby="socials-heading" className="rise" style={{ "--i": 3 } as React.CSSProperties}>
        <div className="mb-5 flex items-baseline justify-between">
          <h2 id="socials-heading" className="kicker">
            Find me on
          </h2>
          <Link href="/socials" className="text-xs text-subtle transition-colors hover:text-highlight">
            All stats →
          </Link>
        </div>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {SOCIALS.map((social) => (
            <li key={social.platform}>
              <TrackedLink
                event="social_profile_clicked"
                properties={{ platform: social.label, location: "home" }}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full items-center gap-3 rounded-lg border border-border px-4 py-3 transition-colors hover:border-muted hover:bg-card"
              >
                <SocialIcon
                  platform={social.platform}
                  size={18}
                  className="shrink-0 text-muted transition-colors group-hover:text-foreground"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm text-foreground">{social.label}</span>
                  <span className="truncate text-xs text-subtle">{social.handle}</span>
                  {social.details.length > 0 && (
                    <span className="mt-1 truncate text-xs tabular-nums text-muted">
                      {social.details
                        .slice(0, 2)
                        .map((d) => {
                          const label = d.label.toLowerCase();
                          // "1 posts" -> "1 post"
                          return `${formatFollowers(d.value)} ${d.value === 1 ? label.replace(/s$/, "") : label}`;
                        })
                        .join(" · ")}
                      {social.details.every((d) => d.period === "30d") && (
                        <span className="text-subtle"> · 30d</span>
                      )}
                    </span>
                  )}
                </span>
                <span className="ml-auto flex items-center gap-2 text-xs text-subtle">
                  {social.followers !== undefined && (
                    <span className="tabular-nums">{formatFollowers(social.followers)}</span>
                  )}
                  <ArrowUpRight size={13} className="transition-colors group-hover:text-foreground" />
                </span>
              </TrackedLink>
            </li>
          ))}
        </ul>
        {RECENT_ACTIVITY && RECENT_ACTIVITY.posts > 0 && (
          <p className="mt-4 text-xs text-subtle">
            Last 30 days across Instagram, Threads and X:{" "}
            <span className="tabular-nums text-muted">
              {RECENT_ACTIVITY.posts} posts · {formatFollowers(RECENT_ACTIVITY.likes)} likes ·{" "}
              {formatFollowers(RECENT_ACTIVITY.comments)} comments
            </span>
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-6 md:gap-4">
        {latestPost ? (
          <Link
            href={`/blogs/${latestPost.slug}`}
            className="tile group rise min-h-[22rem] md:col-span-4 md:p-8"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            <TileHeader index="01" label="Latest writing" />
            <div className="mt-auto pt-12">
              <h2 className="font-serif text-3xl leading-[1.1] tracking-tight transition-colors group-hover:text-highlight sm:text-[2.6rem]">
                {latestPost.frontmatter.title}
              </h2>
              <p className="mt-4 max-w-lg leading-relaxed text-muted">
                {latestPost.frontmatter.description}
              </p>
              <Meta
                items={[
                  formatDate(latestPost.frontmatter.date),
                  `${getReadingTime(latestPost.content)} min read`,
                  ...latestPost.frontmatter.tags.slice(0, 2).map((t) => `#${t}`),
                ]}
              />
            </div>
          </Link>
        ) : (
          <div className="tile md:col-span-4" />
        )}

        <HealthTile className="rise md:col-span-2" style={{ "--i": 4 } as React.CSSProperties} />

        {featuredProjects.map((project, i) => {
          const { name, description, hostedUrl, repo, tags } = project.frontmatter;
          const href = hostedUrl ?? (repo ? `https://github.com/${repo}` : "/projects");
          const external = href.startsWith("http");
          return (
            <TrackedLink
              key={project.slug}
              // No event for the in-site fallback to /projects.
              event={external ? "project_link_clicked" : undefined}
              properties={{ project: name, link_type: hostedUrl ? "live" : "code", location: "home" }}
              href={href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={`tile group rise min-h-[15rem] ${projectSpan}`}
              style={{ "--i": 5 + i } as React.CSSProperties}
            >
              <div className="flex items-start justify-between">
                <TileHeader index={`0${i + 2}`} label="Project" />
                <ArrowUpRight
                  size={18}
                  className="text-subtle transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-highlight"
                />
              </div>
              <ProjectThumbnail project={project.frontmatter} />
              <div className={project.frontmatter.image ? "pt-6" : "mt-auto pt-10"}>
                <h3 className="font-serif text-2xl tracking-tight transition-colors group-hover:text-highlight">
                  {name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
                <ProjectStats project={project.frontmatter} />
                {tags && tags.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-1.5">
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
              </div>
            </TrackedLink>
          );
        })}

        {latestNote && (
          <Link
            href="/micro"
            className="tile group rise md:col-span-3"
            style={{ "--i": 8 } as React.CSSProperties}
          >
            <TileHeader index={`0${noteNumber}`} label="From the notebook" />
            <blockquote className="mt-8 font-serif text-2xl italic leading-snug tracking-tight">
              <span className="text-highlight">“</span>
              {latestNote.content.trim()}
              <span className="text-highlight">”</span>
            </blockquote>
            <div className="mt-auto pt-4">
              <Meta items={[formatDate(latestNote.frontmatter.date), "All notes →"]} />
            </div>
          </Link>
        )}

        <div
          className={`tile rise ${latestNote ? "md:col-span-3" : "md:col-span-6"}`}
          style={{ "--i": 9 } as React.CSSProperties}
        >
          <TileHeader index={`0${linksNumber}`} label={olderPosts.length > 0 ? "More writing" : "Elsewhere"} />
          <ul className="mt-6 flex flex-col">
            {olderPosts.slice(0, 3).map((post) => (
              <RowLink
                key={post.slug}
                href={`/blogs/${post.slug}`}
                title={post.frontmatter.title}
                note={formatDate(post.frontmatter.date, { month: "short", day: "numeric" })}
              />
            ))}
            {olderPosts.length === 0 && (
              <>
                <RowLink href="/about" title="About me" note="Background" />
                <RowLink href="/blogs" title="All writing" note={`${posts.length} post${posts.length === 1 ? "" : "s"}`} />
                <RowLink
                  href="https://github.com/KKshitiz"
                  title="GitHub"
                  note="Code"
                  external
                  event="social_profile_clicked"
                  properties={{ platform: "GitHub", location: "home" }}
                />
                <RowLink
                  href="https://resume.kshitizkamal.in"
                  title="Résumé"
                  note="PDF"
                  external
                  event="resume_opened"
                  properties={{ location: "home" }}
                />
              </>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

function TileHeader({ index, label }: { index: string; label: string }) {
  return (
    <p className="kicker">
      <b>{index}</b>&nbsp;&nbsp;{label}
    </p>
  );
}

function Meta({ items }: { items: string[] }) {
  return (
    <p className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[0.7rem] uppercase tracking-wider text-subtle">
      {items.map((item, i) => (
        <span key={item} className="flex items-center gap-2.5">
          {i > 0 && <span aria-hidden="true" className="text-border-strong">/</span>}
          {item}
        </span>
      ))}
    </p>
  );
}

function RowLink({
  href,
  title,
  note,
  external = false,
  event,
  properties,
}: {
  href: string;
  title: string;
  note: string;
  external?: boolean;
  event?: string;
  properties?: Record<string, string>;
}) {
  const className =
    "group flex items-baseline justify-between gap-4 border-t border-border py-3 transition-colors hover:text-highlight";
  const content = (
    <>
      <span className="font-serif text-lg tracking-tight">{title}</span>
      <span className="flex items-center gap-1 font-mono text-[0.7rem] uppercase tracking-wider text-subtle group-hover:text-highlight">
        {note}
        {external && <ArrowUpRight size={12} />}
      </span>
    </>
  );
  return (
    <li className="first:[&>*]:border-t-0">
      {external ? (
        <TrackedLink
          event={event}
          properties={properties}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={className}
        >
          {content}
        </TrackedLink>
      ) : (
        <Link href={href} className={className}>
          {content}
        </Link>
      )}
    </li>
  );
}
