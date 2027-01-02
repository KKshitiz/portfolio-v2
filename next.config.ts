import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only: Keystatic's GitHub mode moves the editor from localhost to
  // 127.0.0.1, which Next blocks by default, leaving a blank page.
  allowedDevOrigins: ["127.0.0.1"],
  // PostHog API requests (proxied in src/proxy.ts) use trailing slashes, which
  // must not be redirected.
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
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
