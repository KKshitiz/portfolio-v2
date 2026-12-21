import { PageHeader } from "@/components/page-header";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { SocialIcon } from "@/components/social-icon";
import {
  RECENT_ACTIVITY,
  SOCIALS,
  STATS_UPDATED_AT,
  formatFollowers,
  type Social,
} from "@/lib/socials";

export const metadata: Metadata = {
  title: "Socials",
  description:
    "Where Kshitiz Kamal posts about homelabs, smart home, DIY and Raspberry Pi, with follower counts and recent post stats.",
};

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

      <section aria-labelledby="followers-heading">
        <SectionHeading id="followers-heading" title="Followers">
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

      <section aria-labelledby="activity-heading">
        <SectionHeading id="activity-heading" title="Last 30 days">
          Instagram, Threads and X
        </SectionHeading>
        {RECENT_ACTIVITY ? (
          <>
            <dl className="grid grid-cols-3 gap-2.5">
              <StatTile label="Posts" value={RECENT_ACTIVITY.posts} />
              <StatTile label="Likes" value={RECENT_ACTIVITY.likes} />
              <StatTile label="Comments" value={RECENT_ACTIVITY.comments} />
            </dl>
            {RECENT_ACTIVITY.metricsUpdatedAt && (
              <p className="mt-3 text-xs text-subtle">
                Post metrics as of{" "}
                {formatTimestamp(RECENT_ACTIVITY.metricsUpdatedAt)}, via
                Buffer.
              </p>
            )}
          </>
        ) : (
          <EmptyState>
            No post stats yet. They&apos;ll show up after the next daily
            update.
          </EmptyState>
        )}
      </section>

      <p className="text-xs text-subtle border-t border-border pt-6">
        {STATS_UPDATED_AT ? (
          <>Last updated {formatTimestamp(STATS_UPDATED_AT)}.</>
        ) : (
          <>Not updated yet.</>
        )}{" "}
        Counts marked &ldquo;updated daily&rdquo; come straight from each
        platform&apos;s API. Last-30-day numbers for Instagram, Threads and X
        come from Buffer and cover posts published in that window.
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
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border px-4 py-4">
      <dt className="text-xs text-subtle mb-2">{label}</dt>
      <dd
        className="font-serif text-2xl sm:text-3xl tracking-tight tabular-nums"
        title={exact.format(value)}
      >
        {formatFollowers(value)}
      </dd>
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
