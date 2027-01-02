import type { NextConfig } from "next";

// PostHog reverse proxy, following the region in NEXT_PUBLIC_POSTHOG_HOST.
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();
const posthogAssetsHost = posthogHost?.replace(".i.posthog.com", "-assets.i.posthog.com");

const nextConfig: NextConfig = {
  // Dev only: Keystatic's GitHub mode moves the editor from localhost to
  // 127.0.0.1, which Next blocks by default, leaving a blank page.
  allowedDevOrigins: ["127.0.0.1"],
  // PostHog API requests use trailing slashes, which must not be redirected.
  skipTrailingSlashRedirect: true,
  // /health is ISR: on revalidation it re-reads the hand-entered body scans,
  // lab reports and profile from content/health at runtime.
  outputFileTracingIncludes: {
    "/health": ["./content/health/**/*"],
  },
  // Sample data is for `pnpm dev` only; keep it out of the deployed function.
  outputFileTracingExcludes: {
    "/health": ["./fixtures/**/*"],
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          has: [{ type: "host", value: "resume.kshitizkamal.in" }],
          destination: "/resume.pdf",
        },
      ],
      afterFiles: posthogHost
        ? [
            { source: "/ingest/static/:path*", destination: `${posthogAssetsHost}/static/:path*` },
            { source: "/ingest/array/:path*", destination: `${posthogAssetsHost}/array/:path*` },
            { source: "/ingest/:path*", destination: `${posthogHost}/:path*` },
          ]
        : [],
      fallback: [],
    };
  },
};

export default nextConfig;
