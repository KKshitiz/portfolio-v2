import { PageHeader } from "@/components/page-header";
import type { Metadata } from "next";
import { buildMetadata, ogImagePath } from "@/lib/seo";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { SocialIcon } from "@/components/social-icon";
import { TrackedLink } from "@/components/tracked-link";
import {
  RECENT_ACTIVITY,
  SOCIALS,
  STATS_UPDATED_AT,
  TOTAL_FOLLOWERS,
  formatFollowers,
  type Social,
  type TopPost,
} from "@/lib/socials";

export const metadata: Metadata = buildMetadata({
  title: "Socials",
  description:
    "Where Kshitiz Kamal posts about homelabs, smart home, DIY and Raspberry Pi, with follower counts, recent post stats and top posts.",
  path: "/socials",
  image: ogImagePath("page", "socials"),
});

/** Shown in IST: the page is rendered on the server, so there's no hydration mismatch. */
function formatTimestamp(iso: string): string {
  return (
    new Date(iso).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
}

const exact = new Intl.NumberFormat("en-US");
const listFormat = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

export default function SocialsPage() {
  const tracked = SOCIALS.filter((s) => s.followers !== undefined).length;

  return (
    <div className="flex flex-col gap-14">
      <PageHeader
        section="/socials"
        label={`Socials · ${SOCIALS.length} profiles`}
        title="Socials"
        intro="Where I post about homelabs, smart home, DIY and Raspberry Pi, and how it's going."
      />

      <section aria-labelledby="totals-heading">
        <SectionHeading id="totals-heading" title="Totals">
          All platforms
        </SectionHeading>
        <TotalsCard tracked={tracked} />
      </section>

      <section aria-labelledby="followers-heading">
        <SectionHeading id="followers-heading" title="By platform">
          {tracked} of {SOCIALS.length} tracked
        </SectionHeading>
        <ul className="grid grid-cols-1 sm:grid-cols-2 sm:grid-flow-row-dense gap-2.5">
          {SOCIALS.map((social) => (
            <li
              key={social.platform}
              className={social.top.length > 0 ? "sm:col-span-2" : undefined}
            >
              <FollowerTile social={social} />
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-subtle border-t border-border pt-6">
        {STATS_UPDATED_AT ? (
          <>Last updated {formatTimestamp(STATS_UPDATED_AT)}.</>
        ) : (
          <>Not updated yet.</>
        )}{" "}
        Follower counts come straight from each platform&apos;s API. Last-30-day
        numbers cover posts published in that window: they come from the
        platform&apos;s own API where it allows, and from Buffer otherwise.
      </p>
    </div>
  );
}

function SectionHeading({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 mb-5">
      <h2 id={id} className="text-xs uppercase tracking-[0.14em] text-subtle">
        {title}
      </h2>
      {children && <span className="text-xs text-subtle">{children}</span>}
    </div>
  );
}

function FollowerTile({ social }: { social: Social }) {
  const { followers, followersSource, details, top } = social;
  const header = (
    <>
      <SocialIcon
        platform={social.platform}
        size={18}
        className="shrink-0 text-muted group-hover:text-foreground transition-colors"
      />
      <span className="flex flex-col min-w-0">
        <span className="text-sm text-foreground">{social.label}</span>
        <span className="text-xs text-subtle truncate">{social.handle}</span>
      </span>
      <ArrowUpRight
        size={13}
        className="ml-auto text-subtle group-hover:text-foreground transition-colors"
      />
    </>
  );
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        {followers !== undefined ? (
          <span
            className="font-serif text-3xl tracking-tight tabular-nums"
            title={`${exact.format(followers)} followers`}
          >
            {formatFollowers(followers)}
          </span>
        ) : (
          <span className="font-serif text-3xl tracking-tight text-subtle">
            &mdash;
          </span>
        )}
        <span className="text-xs text-subtle">
          {followersSource === "auto"
            ? "followers, updated daily"
            : followersSource === "manual"
              ? "followers, updated by hand"
              : "followers not tracked yet"}
        </span>
      </span>
      {details.length > 0 && <DetailGrid details={details} />}
    </>
  );

  // No previews: the whole card links to the profile.
  if (top.length === 0) {
    return (
      <TrackedLink
        event="social_profile_clicked"
        properties={{ platform: social.label, location: "socials" }}
        href={social.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex h-full flex-col gap-4 rounded-lg border border-border px-4 py-4 hover:border-muted hover:bg-card transition-colors"
      >
        <span className="flex items-center gap-3">{header}</span>
        {body}
      </TrackedLink>
    );
  }

  // With previews: only the header links to the profile; each preview links
  // to its own post.
  return (
    <div className="flex h-full flex-col gap-4 rounded-lg border border-border px-4 py-4">
      <TrackedLink
        event="social_profile_clicked"
        properties={{ platform: social.label, location: "socials" }}
        href={social.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group -mx-2 -my-1.5 flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-card transition-colors"
      >
        {header}
      </TrackedLink>
      {body}
      <TopPosts social={social} />
    </div>
  );
}

const TOP_HEADING: Partial<Record<Social["platform"], string>> = {
  youtube: "Most-watched videos",
  instagram: "Top posts",
  threads: "Top posts",
  github: "Most-starred repos",
};

/** The 3 best-performing posts, videos or repos, all time. */
function TopPosts({ social }: { social: Social }) {
  return (
    <div className="border-t border-border pt-3">
      <p className="text-[0.68rem] uppercase tracking-[0.12em] text-subtle mb-3">
        {TOP_HEADING[social.platform] ?? "Top posts"}
      </p>
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
        {social.top.map((post) => (
          <li key={post.id} className="w-[62%] shrink-0 snap-start sm:w-auto">
            <TopPostCard post={post} platform={social.platform} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function TopPostCard({ post, platform }: { post: TopPost; platform: Social["platform"] }) {
  // YouTube thumbnails are 16:9; reels and Threads videos are cropped to 3:4.
  const shape = platform === "youtube" ? "aspect-video" : "aspect-[3/4]";
  const stats = post.stats
    .map((s) => `${formatFollowers(s.value)} ${s.label.toLowerCase()}`)
    .join(" · ");

  return (
    <TrackedLink
      event="social_post_clicked"
      properties={{ platform, post_id: String(post.id) }}
      href={post.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex h-full flex-col gap-2"
    >
      {post.image ? (
        <span
          className={`relative block ${shape} overflow-hidden rounded-md border border-border bg-card`}
        >
          <Image
            src={post.image}
            alt={post.text || `${platform} post`}
            fill
            sizes="(min-width: 640px) 220px, 62vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </span>
      ) : platform === "github" ? (
        <span className="flex min-h-[6.5rem] flex-col gap-1.5 rounded-md border border-border bg-card px-3 py-3 group-hover:border-muted transition-colors">
          <span className="font-mono text-xs text-foreground truncate">{post.note}</span>
          <span className="text-xs leading-relaxed text-muted line-clamp-3">{post.text}</span>
        </span>
      ) : (
        <span
          className={`flex ${shape} overflow-hidden rounded-md border border-border bg-card px-3 py-3 group-hover:border-muted transition-colors`}
        >
          <span className="font-serif text-sm italic leading-snug text-foreground line-clamp-[9]">
            &ldquo;{post.text}&rdquo;
          </span>
        </span>
      )}
      {post.image && post.text && (
        <span className="text-xs leading-snug text-muted line-clamp-2 group-hover:text-foreground transition-colors">
          {post.text}
        </span>
      )}
      <span className="mt-auto text-xs text-subtle tabular-nums">{stats}</span>
    </TrackedLink>
  );
}

/** The extra numbers under a platform's follower count. */
function DetailGrid({ details }: { details: Social["details"] }) {
  const recent = details.every((d) => d.period === "30d");
  return (
    <div className="border-t border-border pt-3">
      <p className="text-[0.68rem] uppercase tracking-[0.12em] text-subtle mb-2">
        {recent ? "Last 30 days" : "All time"}
      </p>
      <dl className="grid grid-cols-3 gap-3">
        {details.slice(0, 3).map((detail) => (
          <div key={detail.label} className="flex flex-col gap-0.5 min-w-0">
            <dd
              className="font-serif text-lg tracking-tight tabular-nums text-foreground"
              title={exact.format(detail.value)}
            >
              {formatFollowers(detail.value)}
            </dd>
            <dt className="order-first text-xs text-subtle truncate">
              {detail.label}
              {!recent && detail.period === "30d" && " (30d)"}
            </dt>
          </div>
        ))}
      </dl>
      <SourceNote details={details.slice(0, 3)} />
    </div>
  );
}

/** Says which numbers came from Buffer rather than the platform's own API. */
function SourceNote({ details }: { details: Social["details"] }) {
  const fromBuffer = details.filter((d) => d.source === "buffer");
  if (fromBuffer.length === 0) return null;
  const text =
    fromBuffer.length === details.length
      ? "via Buffer"
      : `${listFormat.format(fromBuffer.map((d) => d.label.toLowerCase()))} via Buffer`;
  return <p className="mt-2 text-[0.68rem] text-subtle">{text}</p>;
}

function TotalsCard({ tracked }: { tracked: number }) {
  const recent = RECENT_ACTIVITY;
  return (
    <div className="rounded-lg border border-border px-5 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-xs text-subtle mb-1">Followers</p>
          {TOTAL_FOLLOWERS > 0 ? (
            <p
              className="font-serif text-5xl sm:text-6xl tracking-tight tabular-nums"
              title={`${exact.format(TOTAL_FOLLOWERS)} followers`}
            >
              {formatFollowers(TOTAL_FOLLOWERS)}
            </p>
          ) : (
            <p className="font-serif text-5xl tracking-tight text-subtle">&mdash;</p>
          )}
        </div>
        <p className="text-xs text-subtle pb-2">
          across {tracked} of {SOCIALS.length} profiles
        </p>
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-[0.68rem] uppercase tracking-[0.12em] text-subtle mb-3">
          Last 30 days · Instagram, Threads and X
        </p>
        {recent ? (
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4">
            <TotalStat label="Posts" value={recent.posts} />
            {recent.views !== undefined && <TotalStat label="Views" value={recent.views} />}
            <TotalStat label="Likes" value={recent.likes} />
            <TotalStat label="Comments" value={recent.comments} />
          </dl>
        ) : (
          <EmptyState>
            No post stats yet. They&apos;ll show up after the next daily update.
          </EmptyState>
        )}
      </div>
    </div>
  );
}

function TotalStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dd
        className="font-serif text-2xl sm:text-3xl tracking-tight tabular-nums"
        title={exact.format(value)}
      >
        {formatFollowers(value)}
      </dd>
      <dt className="order-first text-xs text-subtle">{label}</dt>
    </div>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-subtle text-center">
      {children}
    </p>
  );
}
