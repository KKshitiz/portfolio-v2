import type { NextRequest } from "next/server";

/**
 * Same-origin PostHog proxy, so ad blockers don't drop analytics.
 *
 * It calls PostHog itself instead of using a rewrite, to control exactly what
 * is sent: the visitor's address, and only the headers below. The Keystatic
 * editor keeps its GitHub tokens in cookies on this domain, and they must never
 * reach PostHog.
 */
const FORWARDED_HEADERS = [
  "accept",
  "accept-language",
  "content-encoding",
  "content-type",
  "if-none-match",
  "origin",
  "referer",
  "user-agent",
];

// PostHog's own keys. Any other Authorization value is not ours to send.
const POSTHOG_AUTH = /^Bearer ph[csx]_/;

function upstreamHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  request.headers.forEach((value, name) => {
    if (FORWARDED_HEADERS.includes(name) || name.startsWith("posthog-")) headers.set(name, value);
  });

  const auth = request.headers.get("authorization");
  if (auth && POSTHOG_AUTH.test(auth)) headers.set("authorization", auth);

  // PostHog works out the visitor's country from this address. The domain goes
  // through Cloudflare before Vercel, so Vercel's x-forwarded-for holds
  // Cloudflare's address and only cf-connecting-ip has the visitor's. Preview
  // URLs skip Cloudflare and use the fallback.
  const visitor =
    request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (visitor) headers.set("x-forwarded-for", visitor);

  return headers;
}

export async function proxy(request: NextRequest): Promise<Response> {
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/$/, "");
  if (!host) return new Response(null, { status: 404 });

  // request.url keeps the trailing slash PostHog's endpoints use.
  const { pathname, search } = new URL(request.url);
  const path = pathname.slice("/ingest".length);
  const isAsset = path.startsWith("/static/") || path.startsWith("/array/");
  const target = new URL(
    path + search,
    isAsset ? host.replace(".i.posthog.com", "-assets.i.posthog.com") : host,
  );

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers: upstreamHeaders(request),
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      cache: "no-store",
    });

    // fetch has already decompressed the body, so these no longer describe it.
    const headers = new Headers(upstream.headers);
    headers.delete("content-encoding");
    headers.delete("content-length");
    headers.delete("transfer-encoding");
    headers.delete("set-cookie");
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    // PostHog is unreachable. The browser SDK retries on its own.
    return new Response(null, { status: 502 });
  }
}

export const config = { matcher: "/ingest/:path+" };
