import { SeverityNumber } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

// PostHog Logs. Only lines sent through emitLog() are exported; console output
// stays where it is. Server only, Node.js runtime.

let loggerProvider: LoggerProvider | null = null;
let hasWarned = false;

function getLoggerProvider(): LoggerProvider | null {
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

  loggerProvider ??= new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "portfolio" }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host.replace(/\/$/, "")}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeoutMillis: 2000,
        }),
      }),
    ],
  });

  return loggerProvider;
}

/** Queue one log line. Never pass request data or anything user-entered. */
export function emitLog(
  level: "info" | "error",
  body: string,
  attributes: Record<string, string | number> = {},
): void {
  getLoggerProvider()
    ?.getLogger("portfolio")
    .emit({
      body,
      severityNumber: level === "error" ? SeverityNumber.ERROR : SeverityNumber.INFO,
      severityText: level.toUpperCase(),
      attributes,
    });
}

/** Send queued lines before a serverless function freezes. Never rejects. */
export async function flushLogs(): Promise<void> {
  await loggerProvider?.forceFlush().catch(() => {});
}
