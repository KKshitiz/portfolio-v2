import { PageHeader } from "@/components/page-header";
import type { Metadata } from "next";
import { buildMetadata, ogImagePath } from "@/lib/seo";
import { ArrowUpRight } from "lucide-react";
import { SocialIcon } from "@/components/social-icon";
import {
  RECENT_ACTIVITY,
  SOCIALS,
  STATS_UPDATED_AT,
  TOTAL_FOLLOWERS,
  formatFollowers,
  type Social,
} from "@/lib/socials";

export const metadata: Metadata = buildMetadata({
  title: "Socials",
  description:
    "Where Kshitiz Kamal posts about homelabs, smart home, DIY and Raspberry Pi, with follower counts and recent post stats.",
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
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SOCIALS.map((social) => (
            <li key={social.platform}>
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
  const { followers, followersSource, details } = social;
  return (
    <a
      href={social.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex h-full flex-col gap-4 rounded-lg border border-border px-4 py-4 hover:border-muted hover:bg-card transition-colors"
    >
      <span className="flex items-center gap-3">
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
      </span>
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
    </a>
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
