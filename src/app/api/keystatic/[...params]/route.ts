import { makeRouteHandler } from "@keystatic/next/route-handler";
import { after } from "next/server";
import { emitLog, flushLogs } from "@/lib/posthog-logs";
import config from "../../../../../keystatic.config";

const handlers = makeRouteHandler({ config });

// Logs the method and status only: these URLs and bodies carry sign-in data.
function withLog(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    const response = await handler(request);
    emitLog(response.status >= 500 ? "error" : "info", "keystatic api request handled", {
      method: request.method,
      status: response.status,
    });
    after(flushLogs);
    return response;
  };
}

export const GET = withLog(handlers.GET);
export const POST = withLog(handlers.POST);
