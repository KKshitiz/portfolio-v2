import { NextResponse, type NextRequest } from "next/server";

/**
 * Same-origin PostHog proxy, so ad blockers don't drop analytics.
 *
 * This is not a next.config rewrite because those forward every header. The
 * Keystatic editor keeps its GitHub tokens in cookies on this domain, and they
 * must never reach PostHog.
 */
export function proxy(request: NextRequest) {
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/$/, "");
  if (!host) return new NextResponse(null, { status: 404 });

  // request.url keeps the trailing slash PostHog's endpoints use.
  const { pathname, search } = new URL(request.url);
  const path = pathname.slice("/ingest".length);
  const isAsset = path.startsWith("/static/") || path.startsWith("/array/");
  const target = new URL(
    path + search,
    isAsset ? host.replace(".i.posthog.com", "-assets.i.posthog.com") : host,
  );

  const headers = new Headers(request.headers);
  headers.delete("cookie");
  headers.delete("authorization");
  headers.set("host", target.host);

  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: "/ingest/:path+" };
