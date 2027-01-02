"use client";

import posthog from "posthog-js";
import { useEffect, useRef } from "react";

const WORDS_PER_SECOND = 200 / 60;
/** Share of the estimated reading time that separates reading from scrolling past. */
const MIN_READ_SHARE = 0.3;
const MIN_READ_SECONDS = 3;

interface ArticleTrackerProps {
  type: "blog" | "micro";
  slug: string;
  words: number;
  children: React.ReactNode;
}

/**
 * Captures `article_read` once per visit, when the end has been on screen and
 * the tab was visible for a plausible time, and `article_link_clicked` for
 * links that leave the site.
 */
export function ArticleTracker({ type, slug, words, children }: ArticleTrackerProps) {
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!end.current) return;
    const needed = Math.max(MIN_READ_SECONDS, Math.round((words / WORDS_PER_SECOND) * MIN_READ_SHARE));
    let seconds = 0;
    let reachedEnd = false;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) reachedEnd = true;
    });
    observer.observe(end.current);

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") seconds += 1;
      if (!reachedEnd || seconds < needed) return;
      posthog.capture("article_read", { type, slug, words, seconds_to_read: seconds });
      stop();
    }, 1000);

    const stop = () => {
      clearInterval(timer);
      observer.disconnect();
    };
    return stop;
  }, [type, slug, words]);

  const onClick = (e: React.MouseEvent) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || !link.protocol.startsWith("http") || link.origin === window.location.origin) return;
    posthog.capture("article_link_clicked", { type, slug, link_domain: link.hostname });
  };

  return (
    <div onClick={onClick}>
      {children}
      <div ref={end} aria-hidden="true" />
    </div>
  );
}
