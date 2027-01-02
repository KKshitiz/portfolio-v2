import { PostHog } from "posthog-node";

let posthogClient: PostHog | null = null;
let hasWarned = false;

/**
 * Server-side capture client, or null when PostHog is not configured.
 * Await `flush().catch(() => {})` after capturing in a request handler.
 * (src/lib/posthog.ts is unrelated: it reads stats through the query API.)
 */
export function getPostHogClient(): PostHog | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

  if (!token || !host) {
    if (!hasWarned && process.env.NODE_ENV !== "production") {
      hasWarned = true;
      const missing = token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return null;
  }

  posthogClient ??= new PostHog(token, {
    host,
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 2000,
    fetchRetryCount: 0,
    enableExceptionAutocapture: true,
  });

  return posthogClient;
}
