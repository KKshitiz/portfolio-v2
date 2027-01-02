"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

const DWELL_MS = 1000;

/**
 * Captures `event` once per visit for each `[data-section]` on the page that
 * stays in the middle of the screen for a second.
 */
export function SectionViewTracker({ event }: { event: string }) {
  useEffect(() => {
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          clearTimeout(timers.get(target));
          if (!isIntersecting) continue;
          timers.set(
            target,
            setTimeout(() => {
              posthog.capture(event, { section: (target as HTMLElement).dataset.section });
              observer.unobserve(target);
            }, DWELL_MS),
          );
        }
      },
      // Only the middle fifth counts, so tiles at the edges aren't "viewed".
      { rootMargin: "-40% 0px -40% 0px" },
    );
    document.querySelectorAll("[data-section]").forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, [event]);

  return null;
}
