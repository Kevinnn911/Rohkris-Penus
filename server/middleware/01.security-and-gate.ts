// File: server/middleware/01.security-and-gate.ts

import {
  createError,
  defineEventHandler,
  getRequestURL,
  removeResponseHeader,
  sendRedirect,
  setResponseHeader,
} from "h3";

import {
  SECURITY_HEADERS,
  getPublicOrigin,
  shouldBlockAdminPageRequest,
} from "~~/server/utils/auth/csrf";
import { hasAdminGateAccess } from "~~/server/utils/auth/gate";
import { getAdminContext } from "~~/server/utils/auth/guard";

function isNoStorePath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/") ||
    pathname === "/api/auth" ||
    pathname.startsWith("/api/auth/")
  );
}

export default defineEventHandler(async (event) => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    setResponseHeader(event, name, value);
  }
  removeResponseHeader(event, "x-powered-by");

  const url = getRequestURL(event);
  const pathname = url.pathname.replace(/\/+/g, "/");
  const errorTargetPath =
    pathname === "/__nuxt_error"
      ? (url.searchParams.get("url") ?? "").split("?")[0]?.replace(/\/+/g, "/") ?? ""
      : "";

  if (isNoStorePath(pathname) || (errorTargetPath && isNoStorePath(errorTargetPath))) {
    setResponseHeader(event, "Cache-Control", "private, no-store, max-age=0");
  }

  const isAdminPath =
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    pathname !== "/admin/gate" &&
    !pathname.startsWith("/admin/gate/");

  if (!isAdminPath) {
    return;
  }

  const keyParam = url.searchParams.get("key")?.trim() ?? "";
  if (keyParam) {
    const origin = getPublicOrigin(event);
    return sendRedirect(
      event,
      `${origin}/admin/gate/${encodeURIComponent(keyParam)}`,
      302,
    );
  }

  const hasGate = hasAdminGateAccess(event);
  const hasSession = hasGate ? false : Boolean(await getAdminContext(event));
  const decision = shouldBlockAdminPageRequest({
    pathname,
    hasSession,
    hasGate,
    hasValidKeyQuery: false,
  });

  if (decision === "not_found") {
    throw createError({
      statusCode: 404,
      statusMessage: "Not Found",
    });
  }
});
