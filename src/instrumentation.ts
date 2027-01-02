import type { Instrumentation } from "next";

export async function register() {
  // The log exporter needs the Node.js runtime.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { emitLog, flushLogs } = await import("@/lib/posthog-logs");
  emitLog("info", "server started");
  // Not awaited, so a slow PostHog never delays boot.
  void flushLogs();
}

// Next.js catches server errors itself, so report them from its error hook.
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  // posthog-node needs the Node.js runtime.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { emitLog, flushLogs } = await import("@/lib/posthog-logs");
  emitLog("error", "server request failed", {
    route_path: context.routePath,
    route_type: context.routeType,
  });

  const { getPostHogClient } = await import("@/lib/posthog-server");
  await Promise.all([
    getPostHogClient()
      ?.captureExceptionImmediate(error, {
        properties: { route_path: context.routePath, route_type: context.routeType },
      })
      .catch(() => {}),
    flushLogs(),
  ]);
};
