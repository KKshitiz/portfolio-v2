import Image from "next/image";
import type { ProjectFrontmatter } from "@/lib/content";
import { getUsageStats, MIN_USAGE_TO_SHOW } from "@/lib/posthog";
import { formatFollowers as formatCount } from "@/lib/socials";

/** 16:9 screenshot of the live site. Sits inside a tile marked `group`. */
export function ProjectThumbnail({
  project,
  priority = false,
}: {
  project: ProjectFrontmatter;
  priority?: boolean;
}) {
  if (!project.image) return null;
  return (
    <div className="relative mt-5 aspect-video overflow-hidden rounded-xl border border-border bg-background">
      <Image
        src={project.image}
        alt={`Screenshot of ${project.name}`}
        fill
        priority={priority}
        sizes="(min-width: 1024px) 460px, (min-width: 768px) 45vw, 90vw"
        className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
      />
    </div>
  );
}

/**
 * Headline numbers for a project: the ones set by hand in its content file,
 * then daily usage from PostHog for a project with `liveUsage` on.
 */
export async function ProjectStats({ project }: { project: ProjectFrontmatter }) {
  const usage = project.liveUsage ? await getUsageStats() : null;
  const live = usage
    ? [
        { count: usage.visitors, label: "Visitors" },
        { count: usage.labsPoweredOn, label: "Labs run" },
      ]
        .filter(({ count }) => count >= MIN_USAGE_TO_SHOW)
        .map(({ count, label }) => ({ value: formatCount(count), label }))
    : [];
  const stats = [...(project.stats ?? []), ...live];
  if (stats.length === 0) return null;
  return (
    <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
      {stats.map(({ value, label }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="kicker">{label}</dt>
          <dd className="font-serif text-2xl tracking-tight">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
