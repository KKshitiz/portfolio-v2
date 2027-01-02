import { ArrowUpRight, GitFork, Github, Star } from "lucide-react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { TrackedLink } from "@/components/tracked-link";
import {
  absoluteUrl,
  breadcrumbSchema,
  buildMetadata,
  graph,
  ogImagePath,
  PERSON_ID,
} from "@/lib/seo";
import { PageHeader, rise } from "@/components/page-header";
import { ProjectStats, ProjectThumbnail } from "@/components/project-preview";
import { getAllProjects, type ProjectFrontmatter, type Post } from "@/lib/content";
import { getManyRepoStats, type RepoStats } from "@/lib/github";

export const metadata: Metadata = buildMetadata({
  title: "Projects",
  description:
    "Apps and open-source projects designed, built and shipped by Kshitiz Kamal, from Flutter mobile apps to Next.js web apps.",
  path: "/projects",
  image: ogImagePath("page", "projects"),
});

// Matches the revalidate window on the GitHub fetches in src/lib/github.ts.
export const revalidate = 3600;

export default async function ProjectsPage() {
  const projects = getAllProjects();
  const stats = await getManyRepoStats(
    projects
      .map((project) => project.frontmatter.repo)
      .filter((repo): repo is string => Boolean(repo))
  );

  return (
    <section data-wide>
      <JsonLd
        data={graph(
          {
            "@type": "ItemList",
            name: "Projects by Kshitiz Kamal",
            url: absoluteUrl("/projects"),
            itemListElement: projects.map((project, i) => {
              const { name, description, hostedUrl, repo, tags } = project.frontmatter;
              return {
                "@type": "ListItem",
                position: i + 1,
                item: {
                  "@type": repo ? "SoftwareSourceCode" : "CreativeWork",
                  name,
                  description,
                  ...(hostedUrl ? { url: hostedUrl } : {}),
                  ...(repo ? { codeRepository: `https://github.com/${repo}` } : {}),
                  ...(tags?.length ? { keywords: tags } : {}),
                  author: { "@id": PERSON_ID },
                },
              };
            }),
          },
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Projects", path: "/projects" },
          ])
        )}
      />
      <PageHeader
        section="/projects"
        label={`Projects · ${projects.length} shipped`}
        title="Projects"
        intro="Things I've designed, built, and shipped."
      />

      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
        {projects.map((project, i) => (
          <ProjectRow
            key={project.slug}
            index={i}
            wide={i === 0 && projects.length % 2 === 1}
            project={project}
            stats={
              project.frontmatter.repo
                ? stats.get(project.frontmatter.repo) ?? null
                : null
            }
          />
        ))}
      </ul>
    </section>
  );
}

function ProjectRow({
  project,
  stats,
  index,
  wide,
}: {
  project: Post<ProjectFrontmatter>;
  stats: RepoStats | null;
  index: number;
  wide: boolean;
}) {
  const { name, description, hostedUrl, repo, tags } = project.frontmatter;

  // Drop curated tags the live GitHub language already covers, so a
  // TypeScript repo tagged "TypeScript" doesn't render it twice.
  const extraTags = (tags ?? []).filter(
    (tag) => tag.toLowerCase() !== stats?.language?.toLowerCase()
  );
  const chips = [...(stats?.language ? [stats.language] : []), ...extraTags];

  return (
    <li
      className={`tile tile-link rise group min-h-[18rem] ${wide ? "md:col-span-2 md:min-h-[20rem] md:p-8" : ""}`}
      style={rise(3 + index)}
    >
      <div className="flex items-start justify-between gap-4">
        <p className="kicker">
          <b>{String(index + 1).padStart(2, "0")}</b>&nbsp;&nbsp;
          {project.frontmatter.featured ? "Featured" : "Project"}
        </p>
        {/* Live from the GitHub API; absent when the repo is private or the
            API is unavailable, in which case the curated tags still render. */}
        {stats && (
          <div className="flex items-center gap-3 font-mono text-[0.7rem] text-subtle">
            <span className="inline-flex items-center gap-1">
              <Star size={12} />
              {stats.stars}
            </span>
            {stats.forks > 0 && (
              <span className="inline-flex items-center gap-1">
                <GitFork size={12} />
                {stats.forks}
              </span>
            )}
          </div>
        )}
      </div>

      <ProjectThumbnail project={project.frontmatter} priority={index < 2} />

      <div className={`flex flex-1 flex-col ${project.frontmatter.image ? "pt-6" : "mt-auto pt-10"}`}>
        <h2 className={`font-serif tracking-tight ${wide ? "text-4xl sm:text-5xl" : "text-3xl"}`}>
          {hostedUrl ? (
            <TrackedLink
              event="project_link_clicked"
              properties={{ project: name, link_type: "live", location: "projects" }}
              href={hostedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-highlight"
            >
              {name}
            </TrackedLink>
          ) : (
            name
          )}
        </h2>
        <p className={`mt-3 leading-relaxed text-muted ${wide ? "max-w-xl text-lg" : ""}`}>{description}</p>

        <ProjectStats project={project.frontmatter} />

        {chips.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <li
                key={chip}
                className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[0.68rem] text-subtle"
              >
                {chip}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-6">
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
            {hostedUrl && (
              <TrackedLink
                event="project_link_clicked"
                properties={{ project: name, link_type: "live", location: "projects" }}
                href={hostedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-highlight px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-wider text-background transition-opacity hover:opacity-85"
              >
                Visit
                <ArrowUpRight size={13} />
              </TrackedLink>
            )}
            {repo && (
              <TrackedLink
                event="project_link_clicked"
                properties={{ project: name, link_type: "code", location: "projects" }}
                href={stats?.url ?? `https://github.com/${repo}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${name} on GitHub`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-wider text-muted transition-colors hover:border-[var(--border-strong)] hover:text-foreground"
              >
                <Github size={13} />
                Code
              </TrackedLink>
            )}
            {stats && (
              <span className="ml-auto font-mono text-[0.68rem] uppercase tracking-wider text-subtle">
                Updated{" "}
                {new Date(stats.pushedAt).toLocaleDateString("en-US", {
                  month: "short",
                  year: "numeric",
                })}
              </span>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
