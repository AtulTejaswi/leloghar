import type { Instrumentation } from "next";
import { logError } from "./lib/monitoring";

/** Captures server errors that Next.js sees after a request starts. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const meta = {
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
  };
  // logError writes the JSON line and sends the deduplicated alert.
  await logError(err, "next request error", meta);
};
