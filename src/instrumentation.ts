import type { Instrumentation } from "next";
import { logError, reportError } from "./lib/monitoring";

/** Captures server errors that Next.js sees after a request starts. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const meta = {
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
  };
  logError(err, "next request error", meta);
  await reportError(err, "next request error", meta);
};
