"use client";

import posthog from "posthog-js";

type TrackedLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** PostHog event to capture on click; without one this is a plain link. */
  event?: string;
  properties?: Record<string, string>;
};

/** An <a> that server components can use to capture a click. */
export function TrackedLink({ event, properties, onClick, ...props }: TrackedLinkProps) {
  return (
    <a
      {...props}
      onClick={(e) => {
        if (event) posthog.capture(event, properties);
        onClick?.(e);
      }}
    />
  );
}
