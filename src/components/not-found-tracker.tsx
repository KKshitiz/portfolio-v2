"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

/** Captures `page_not_found`, to surface broken links and where they come from. */
export function NotFoundTracker() {
  useEffect(() => {
    let referrer = "";
    try {
      const url = new URL(document.referrer);
      referrer = url.origin + url.pathname;
    } catch {
      // No referrer: a typed address or a bookmark.
    }
    posthog.capture("page_not_found", { path: window.location.pathname, referrer });
  }, []);

  return null;
}
